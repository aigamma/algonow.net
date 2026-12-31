// The lesson animation must replay the real selections: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as within, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, ranked, topK, topKShipped, topKClose, W, H, PANEL_X, PANEL_Y, BAR_X, UNIT, ROW, BAR_H } from '../scenarios/relevance-floor-for-retrieved-chunks/visuals/relevanceFloorModel.js';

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

// ---------------------------------------------------------------- the motion
// Every bar grows from a score of 0 to its score; the amber outline is drawn along each chunk that shipped, down
// the ranking; red and green spread along a bar from its start; the floor is raised from a score of 0 to its place
// before the chunks below it turn red; and in the practice step a line moves from the best score down to that
// score times the ratio, and the chunks the floor kept that stop short of it are marked.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const END = scene(timeline.duration);
const BAR_COLOR = '#2a3550', AMBER = '#f0b94b', RED = '#e2606c', GREEN = '#62d98a', FAR = '#d98ec2', INK = '#e9edf6';
const startOf = (place, rank) => [PANEL_X[place % 2] + BAR_X, PANEL_Y[Math.floor(place / 2)] + 24 + rank * ROW];
const barAt = (x, y) => END.panels.flatMap((panel, place) => panel.bars.map((bar, rank) => ({ panel, bar, rank, place, start: startOf(place, rank) })))
  .find(({ start }) => within(x, start[0]) && within(y, start[1]));

test('every bar grows from a score of 0 to its score, the most similar chunk of a panel first', () => {
  let growing = 0;
  for (const t of momentsOf(timeline, 'intro')) {
    const drawn = drawnAt(t);
    const now = scene(t);
    for (const rect of drawn.rects.filter((item) => item.color === BAR_COLOR && item.y < 390)) {
      const hit = barAt(rect.x, rect.y);
      assert.ok(hit, `a bar starts at its row (${t})`);
      const full = Math.max(2, hit.bar.value * UNIT);
      assert.ok(rect.w >= 2 - 1e-9 && rect.w <= full + 1e-9, `${hit.panel.id} ${hit.bar.chunk} keeps within its score (${t})`);
      if (rect.w > 2 && rect.w < full - 1e-6) growing += 1;
    }
    for (const panel of now.panels) for (let rank = 1; rank < panel.bars.length; rank += 1) assert.ok(panel.bars[rank - 1].grown >= panel.bars[rank].grown, `the most similar first (${t})`);
  }
  assert.ok(growing > 20, 'the bars are seen growing');
  const done = drawnAt(beatOf('shipped').start);
  END.panels.forEach((panel, place) => panel.bars.forEach((bar, rank) => {
    const [x, y] = startOf(place, rank);
    assert.equal(micro(done.rects.find((rect) => rect.color === BAR_COLOR && rect.x === x && rect.y === y).w), micro(Math.max(2, bar.value * UNIT)), `${panel.id} ${bar.chunk}`);
  }));
});

test('the amber outline is drawn along each chunk that shipped from its start, down the ranking', () => {
  let growing = 0;
  for (const t of momentsOf(timeline, 'shipped')) {
    for (const stroke of drawnAt(t).strokes.filter((item) => item.color === AMBER && item.y < 390)) {
      const hit = barAt(stroke.x + 3, stroke.y + 2);
      assert.ok(hit && hit.panel.shipped.includes(hit.bar.chunk), `an outline starts at a chunk that shipped (${t})`);
      const full = Math.max(2, hit.bar.value * UNIT) + 6;
      assert.ok(stroke.w > 0 && stroke.w <= full + 1e-9 && stroke.h === BAR_H + 4);
      if (stroke.w < full - 1e-6) growing += 1;
    }
    for (const panel of scene(t).panels) {
      const picks = panel.bars.filter((bar) => panel.shipped.includes(bar.chunk)).map((bar) => bar.pick);
      for (let rank = 1; rank < picks.length; rank += 1) assert.ok(picks[rank - 1] >= picks[rank], `down the ranking (${t})`);
    }
  }
  assert.ok(growing > 10, 'the outlines are seen being drawn');
});

test('red and green spread along a bar from its start, and only on the bars the functions judge', () => {
  const below = (panel, bar) => panel.shipped.includes(bar.chunk) && bar.value < Number(trace.floor);
  for (const [kind, color, judged] of [['uncovered', RED, below], ['floor', RED, below], ['kept', GREEN, (panel, bar) => panel.kept.includes(bar.chunk)]]) {
    let spreading = 0;
    for (const t of momentsOf(timeline, kind)) {
      for (const rect of drawnAt(t).rects.filter((item) => item.color === color && item.y < 390)) {
        const hit = barAt(rect.x, rect.y);
        assert.ok(hit && judged(hit.panel, hit.bar), `${kind}: on a bar it judges (${t})`);
        const full = Math.max(2, hit.bar.value * UNIT);
        assert.ok(rect.w <= full + 1e-9 && rect.h === BAR_H, `${kind}: within the bar`);
        if (rect.w < full - 1e-6) spreading += 1;
      }
    }
    assert.ok(spreading > 3, `${kind}: the color is seen spreading`);
  }
});

test('the floor is raised from a score of 0 to its place before the chunks below it turn red', () => {
  const floor = Number(trace.floor);
  let rising = 0;
  for (const t of momentsOf(timeline, 'floor')) {
    const offsets = drawnAt(t).rects.filter((rect) => rect.color === INK && rect.w === 1 && rect.h === 3 && rect.y < 390)
      .map((rect) => rect.x - ((rect.x < PANEL_X[1] ? PANEL_X[0] : PANEL_X[1]) + BAR_X));
    if (!offsets.length) continue;
    assert.ok(offsets.every((value) => within(value, offsets[0], 1e-9)), `one floor in every panel (${t})`);
    assert.ok(offsets[0] >= -1e-9 && offsets[0] <= floor * UNIT + 1e-9, `between a score of 0 and the floor (${t})`);
    if (offsets[0] < floor * UNIT - 1e-6) {
      rising += 1;
      assert.ok(scene(t).panels.filter((panel) => panel.kept.length).every((panel) => panel.bars.every((bar) => bar.bad === 0)), `no chunk is judged by a floor still rising (${t})`);
    }
  }
  assert.ok(rising > 5, 'the floor is seen rising');
});

test('practice: a line moves from the best score down to that score times the ratio, and the kept chunks that stop short of it are marked', () => {
  const ratio = Number(trace.ratio);
  const lineOf = (drawn, place) => {
    const [x0, y0] = startOf(place, 0);
    return drawn.paths.find((path) => path.kind === 'stroke' && path.color === FAR && within(path.box[1], y0 - 4) && path.box[0] >= x0 && path.box[0] <= x0 + UNIT + 1);
  };
  let moving = 0;
  let marking = 0;
  for (const t of momentsOf(timeline, 'practice')) {
    const drawn = drawnAt(t);
    const now = scene(t);
    END.panels.forEach((panel, place) => {
      const line = lineOf(drawn, place);
      if (!panel.kept.length) { assert.equal(line, undefined, `${panel.id}: no line where nothing reaches the floor`); return; }
      if (!line) return;
      const share = (line.box[0] - 0.5 - startOf(place, 0)[0]) / (UNIT * panel.bars[0].value);
      assert.ok(share <= 1 + 1e-9 && share >= ratio - 1e-9, `${panel.id}: between the best score and the ratio of it (${t})`);
      if (share > ratio + 1e-6) {
        moving += 1;
        assert.ok(now.panels[place].bars.every((bar) => bar.far === 0), `${panel.id}: a chunk is marked only once the line is in place (${t})`);
      }
    });
    for (const rect of drawn.rects.filter((item) => item.color === FAR && item.y < 390)) {
      const hit = END.panels.flatMap((panel, place) => panel.bars.map((bar, rank) => ({ bar, start: startOf(place, rank) })))
        .find(({ bar, start }) => within(rect.x, start[0] + Math.max(2, bar.value * UNIT) + 8) && within(rect.y + rect.h / 2, start[1] + BAR_H / 2));
      assert.ok(hit && rect.h <= BAR_H + 1e-9, `a mark grows out of the middle of the height of its bar (${t})`);
      if (rect.h < BAR_H - 1e-6) marking += 1;
    }
  }
  assert.ok(moving > 5, 'the line is seen moving');
  assert.ok(marking > 3, 'the marks are seen growing');
  const end = drawnAt(timeline.duration);
  END.panels.forEach((panel, place) => {
    if (!panel.kept.length) return;
    const line = lineOf(end, place);
    const [x0] = startOf(place, 0);
    assert.ok(within(line.box[0] - 0.5, x0 + UNIT * panel.bars[0].value * ratio, 1e-6), `${panel.id}: the line ends at ${trace.ratio} of the best score`);
    panel.bars.forEach((bar, rank) => {
      const [x, y] = startOf(place, rank);
      const mark = end.rects.find((rect) => rect.color === FAR && within(rect.x, x + Math.max(2, bar.value * UNIT) + 8) && within(rect.y, y));
      assert.equal(Boolean(mark), panel.kept.includes(bar.chunk) && x + bar.value * UNIT < line.box[0] - 0.5, `${panel.id} ${bar.chunk}: marked exactly when the floor kept it and it stops short of the line`);
    });
  });
});
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further inputs (alternate-inputs.json): an HR help center's three questions
// over five of its pages, with at most three chunks and a floor of 0.40, where the question about a dog in the office
// goes to a person; then a developer site's four questions over six sections of its docs, with at most four chunks and
// a floor of 0.30, where the question about an SDK for COBOL goes to a person. Their traces (alternate-traces.json)
// are what the Python suite derives from the real functions. The tests below hold each to what the lesson's own
// questions are held to, against what is worked out here apart from the model: each selection as reaching writes it,
// filtering first and sorting afterwards, and the captions and the texts of the figure written from those.
import { createHash } from 'node:crypto';
import { lerp } from '../src/viz/lessonMotion.js';
import { PREFIX, LEFT, LEAST_K, MOST_CHUNKS, MOST_QUESTIONS, MOST_NAME, MOST_TITLE, MOST_LINE, PACE }
  from '../scenarios/relevance-floor-for-retrieved-chunks/visuals/relevanceFloorModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's questions");
const FURTHER_LABELS = ["the HR help center's questions", "the developer site's questions"];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119';
const TITLE = 'the most similar chunks, and the chunks that are similar enough';
const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const EVERY = Infinity;
const rankedBy = (scores) => reaching(scores, EVERY, -EVERY);         // every chunk, the most similar first
const panelAt = (place) => [PANEL_X[place % 2], PANEL_Y[Math.floor(place / 2)]];
const barStart = (place, rank) => [panelAt(place)[0] + BAR_X, panelAt(place)[1] + 24 + rank * ROW];

// The selections of an input, worked out here question by question with reaching, which filters first and sorts
// afterwards: every chunk in order, the k most similar, what reaches the floor, and what also reaches the ratio of the
// best score; then the chunks handed over, those below the floor, and the questions that get none.
const worked = (input) => {
  const { k, floor, ratio } = input;
  const questions = input.questions.map((question) => {
    const all = rankedBy(question.scores);
    return { id: question.id, text: question.text, ranked: all.map(([chunk, score]) => [chunk, score.toFixed(2)]), shipped: names(all.slice(0, k)),
      kept: names(reaching(question.scores, k, floor)), close: names(reaching(question.scores, k, floor, ratio)) };
  });
  const handed = input.questions.flatMap((question) => rankedBy(question.scores).slice(0, k));
  return { k, floor: floor.toFixed(2), ratio: ratio.toFixed(1), questions,
    handed: { shipped: handed.length, floor: questions.reduce((sum, question) => sum + question.kept.length, 0) },
    below: handed.filter(([, score]) => score < floor).length, toPerson: questions.filter((question) => !question.kept.length).map((question) => question.id) };
};
const traceHolds = (built, input, label) => assert.deepEqual(built, worked(input), `${label}: the trace is each selection, worked out question by question`);
const scoresOf = (input, id) => input.questions.find((question) => question.id === id).scores;
// The first question that keeps a chunk at exactly the floor, judged on the numbers of the input.
const atFloorOf = (input) => input.questions.find((question) => reaching(question.scores, input.k, input.floor).some(([, score]) => score === input.floor));
// What the captions claim of an input, held to the selections as reaching writes them.
const claimsHold = (input, label) => {
  const w = worked(input);
  const { k, floor, ratio } = input;
  // "3 questions, and for each the similarity of 5 chunks": one number of chunks for every question.
  assert.equal(new Set(input.questions.map((question) => Object.keys(question.scores).length)).size, 1, `${label}: one number of chunks`);
  // "As shipped, the 3 most similar chunks go to the model, however similar they are": every question hands over k.
  for (const question of w.questions) assert.equal(question.shipped.length, k, `${label}: ${question.id} hands over k chunks as shipped`);
  // "h2 asks: Can I bring my dog to the office? No chunk is about that. The best one scores 0.33, and it is handed
  // over all the same, with 2 more": exactly one question has no chunk at the floor, and its best scores that.
  const none = input.questions.filter((question) => Math.max(...Object.values(question.scores)) < floor);
  assert.deepEqual(none.map((question) => question.id), w.toPerson, label);
  assert.equal(none.length, 1, `${label}: one question goes to a person`);
  assert.equal(rankedBy(none[0].scores)[0][1].toFixed(2), w.questions.find((question) => question.id === none[0].id).ranked[0][1], label);
  // "4 of the 9 chunks that were handed over are below it".
  const handed = input.questions.flatMap((question) => rankedBy(question.scores).slice(0, k));
  assert.deepEqual([w.handed.shipped, w.below], [k * input.questions.length, handed.filter(([, score]) => score < floor).length], label);
  // "With the floor, h1 keeps 2 chunks. In h1 one of them scores exactly 0.40": the first question that keeps a chunk
  // at exactly the floor keeps two or more and fewer than k, and one of them only at the floor.
  const atFloor = atFloorOf(input);
  const keptThere = reaching(atFloor.scores, k, floor);
  assert.ok(keptThere.length >= 2 && keptThere.length < k && keptThere.filter(([, score]) => score === floor).length === 1, `${label}: ${atFloor.id} keeps fewer than k, one at the floor`);
  // "h3 still gets 3: the floor cuts nothing there": a question keeps all k chunks it handed over as shipped.
  assert.ok(w.questions.some((question) => question.kept.length === k && question.kept.join(' ') === question.shipped.join(' ')), `${label}: a question keeps all it shipped`);
  // "Then h1 keeps p4 and h3 keeps p1 and p3": the practice cuts what the floor kept from the first chunk that stops
  // short of the ratio of the best score.
  const cut = w.questions.filter((question) => question.close.length < question.kept.length);
  assert.ok(cut.length >= 1, `${label}: the practice cuts a chunk`);
  for (const question of cut) {
    const scores = scoresOf(input, question.id);
    const best = scores[question.kept[0]];
    assert.ok(scores[question.kept[question.close.length]] < ratio * best && question.close.every((chunk) => scores[chunk] >= ratio * best), `${label}: ${question.id} stops where the ratio does`);
  }
};
// The eight captions, written here from what is worked out.
const captionsFor = (input) => {
  const w = worked(input);
  const none = w.questions.find((question) => question.id === w.toPerson[0]);
  const answered = w.questions.filter((question) => question.kept.length);
  const short = answered.filter((question) => question.kept.length < w.k);
  const full = answered.find((question) => question.kept.length === w.k);
  const cut = w.questions.filter((question) => question.close.length < question.kept.length);
  return [
    `${w.questions.length} questions, and for each the similarity of ${w.questions[0].ranked.length} chunks, the most similar first.`,
    `As shipped, the ${w.k} most similar chunks go to the model, however similar they are.`,
    `${none.id} asks: ${none.text} No chunk is about that. The best one scores ${none.ranked[0][1]}, and it is handed over all the same, with ${w.k - 1} more.`,
    `A floor of ${w.floor}: a chunk below it is not context. ${w.below} of the ${w.handed.shipped} chunks that were handed over are below it.`,
    `With the floor, ${and(short.map((question) => `${question.id} keeps ${plural(question.kept.length, 'chunk')}`))}. In ${atFloorOf(input).id} one of them scores exactly ${w.floor}, and that is enough.`,
    `${none.id} has no chunk at the floor or above it. Nothing goes to the model, and the question goes to a person.`,
    `${w.handed.shipped} chunks went to the model as shipped, and ${w.handed.floor} go with the floor. ${full.id} still gets ${w.k}: the floor cuts nothing there.`,
    `Practice variation: a chunk also has to reach ${w.ratio} of the best score. Then ${and(cut.map((question) => `${question.id} keeps ${and(question.close)}`))}.`,
  ];
};
const keptText = (kept) => (kept.length ? `with a floor: ${kept.join(' ')}` : 'with a floor: no chunk, and the question goes to a person');
const belowText = (w) => `as shipped, ${w.below} of the ${w.handed.shipped} chunks that went to the model are below the floor of ${w.floor}`;
const totalsText = (w) => `with the floor, ${w.handed.floor} chunks go to the model, and ${w.toPerson.join(' ')} goes to a person`;
const practiceText = (w) => `practice: within ${w.ratio} of the best score, ${w.questions.filter((question) => question.close.length < question.kept.length)
  .map((question) => `${question.id} keeps ${question.close.join(' ')}`).join(', ')}`;
const keyTexts = (floor) => [['handed over as shipped', LEFT + 36, 461, DIM_COLOR], ['below the floor', 246, 461, DIM_COLOR], ['kept with the floor', 404, 461, DIM_COLOR],
  [`the floor, ${floor}`, 562, 461, DIM_COLOR], ['far from the best (practice)', 684, 461, DIM_COLOR]];
// Every text of the finished picture, written here from what is worked out: what it says, where it stands, its colour.
const finishedTextsFor = (input) => {
  const w = worked(input);
  const out = [[TITLE, LEFT, 30, INK]];
  w.questions.forEach((question, place) => {
    const [x, y] = panelAt(place);
    out.push([`${question.id}  ${question.text}`, x, y + 12, INK]);
    question.ranked.forEach(([chunk, score], rank) => out.push([`${chunk} ${score}`, x, y + 24 + rank * ROW + 11, DIM_COLOR]));
    out.push([`as shipped: ${question.shipped.join(' ')}`, x, y + 144, AMBER], [keptText(question.kept), x, y + 158, GREEN]);
  });
  out.push([belowText(w), LEFT, 400, RED], [totalsText(w), LEFT, 416, GREEN], [practiceText(w), LEFT, 432, AMBER], ...keyTexts(w.floor));
  return out;
};
// Every text of a moment, from its scene, in the order it is drawn: what it says, where, its colour and how solid.
const textsAt = (now) => {
  const out = [];
  const say = (alpha, text, x, y, color) => { if (alpha > 0) out.push([text, x, y, color, alpha]); };
  say(1, TITLE, LEFT, 30, INK);
  now.panels.forEach((panel, place) => {
    const [x, y] = panelAt(place);
    say(panel.titled, `${panel.id}  ${panel.text}`, x, y + 12, INK);
    panel.bars.forEach((bar, rank) => say(bar.shown, `${bar.chunk} ${bar.score}`, x, y + 24 + rank * ROW + 11, DIM_COLOR));
    say(panel.shippedLine, `as shipped: ${panel.shipped.join(' ')}`, x, y + 144, AMBER);
    say(panel.keptLine, keptText(panel.kept), x, y + 158, GREEN);
  });
  const w = { below: now.below, handed: now.handed, floor: now.floor, ratio: now.ratio, toPerson: now.toPerson, questions: now.panels };
  say(now.belowLine, belowText(w), LEFT, 400, RED);
  say(now.totals, totalsText(w), LEFT, 416, GREEN);
  say(now.practiceLine, practiceText(w), LEFT, 432, AMBER);
  for (const [text, x, y, color] of keyTexts(now.floor)) say(1, text, x, y, color);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byText);
  const want = wanted.map((item) => [...item, 1]).sort(byText);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colours, how solid`);
  got.forEach(([text, x, y], index) => assert.ok(within(x, want[index][1], 0.01) && within(y, want[index][2], 0.01), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const textBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, left, right: left + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// The marks of a frame as boxes: every bar and mark, every outline with the width of its line, and every line drawn,
// but the background.
const marksOf = (drawn) => [
  ...drawn.rects.filter((rect) => !(rect.color === BG_COLOR && rect.w === W && rect.h === H)).map((rect) => ({ what: `a mark at ${rect.x}, ${rect.y}`, left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h })),
  ...drawn.strokes.map((stroke) => ({ what: `an outline at ${stroke.x}, ${stroke.y}`, left: stroke.x - 1, right: stroke.x + stroke.w + 1, top: stroke.y - 1, bottom: stroke.y + stroke.h + 1 })),
  ...drawn.paths.map((path) => ({ what: `a line at ${path.box[0]}`, left: path.box[0] - 0.5, right: path.box[2] + 0.5, top: path.box[1], bottom: path.box[3] })),
];
// At the moments given, every text and every mark keeps on the canvas, no two texts touch, and no text touches a mark.
const keepsApart = (replay, what, moments) => {
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.map(textBox);
    const marks = marksOf(drawn);
    for (const box of [...boxes, ...marks]) assert.ok(onCanvas(box), `${what} at ${moment.toFixed(2)}: ${box.text ?? box.what} on the canvas`);
    boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" do not touch`)));
    for (const box of boxes) for (const mark of marks) assert.ok(clear(box, mark), `${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of ${mark.what}`);
  }
};
const everyTenth = (replay) => Array.from({ length: Math.floor(replay.timeline.duration * 10) + 1 }, (_, step) => Math.min(step / 10, replay.timeline.duration));
const stepEnds = (replay) => replay.timeline.beats.map((beat) => beat.start + beat.duration - 1e-6);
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
// The order of the steps at every sampled moment, as the lesson's own questions are held to it above: shipped, below
// the floor, kept; the question that no chunk is about has a step to itself, before the floor is drawn.
const orderHolds = (replay) => {
  const { label, timeline: laid, trace: built } = replay;
  const floor = Number(built.floor);
  for (let t = 0; t <= laid.duration; t += 0.05) {
    const now = replay.at(t);
    const where = `${label} at ${t.toFixed(2)}`;
    const bars = now.panels.flatMap((panel) => panel.bars);
    for (const panel of now.panels) {
      for (let rank = 1; rank < panel.bars.length; rank += 1) assert.ok(panel.bars[rank - 1].shown >= panel.bars[rank].shown, `the bars of a panel appear from the best one down, ${where}`);
      for (const bar of panel.bars) {
        if (bar.pick > 0) assert.equal(bar.shown, 1, `a chunk is on show before it is marked, ${where}`);
        if (bar.bad > 0 || bar.keep > 0) assert.ok(bar.pick === 1 || !panel.shipped.includes(bar.chunk), where);
        if (bar.far > 0) assert.equal(bar.keep, 1, `the practice cuts chunks that the floor kept, ${where}`);
        assert.ok(!(bar.bad > 0 && bar.keep > 0), `a chunk is never both below the floor and kept, ${where}`);
      }
      if (panel.keptLine > 0) assert.equal(panel.shippedLine, 1, where);
    }
    if (bars.some((bar) => bar.pick > 0)) assert.ok(bars.every((bar) => bar.shown === 1), `every chunk is on show before anything is picked, ${where}`);
    if (bars.some((bar) => bar.keep > 0)) assert.ok(now.floorLine === 1 && now.belowLine === 1, `the floor is drawn before a chunk is kept, ${where}`);
    if (now.belowLine > 0) assert.ok(bars.filter((bar) => bar.value < floor && bar.pick === 1).every((bar) => bar.bad === 1), `the chunks below the floor are red before they are counted, ${where}`);
    if (now.totals > 0) assert.ok(now.panels.every((panel) => panel.keptLine === 1), `the totals wait for every question, ${where}`);
    if (now.practiceLine > 0 || bars.some((bar) => bar.far > 0)) assert.equal(now.totals, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ratioLine, 1, `the practice line is written once its marker is in place, ${where}`);
  }
  const person = built.questions.findIndex((question) => question.id === built.toPerson[0]);
  const uncovered = replay.at(beatIn(replay, 'uncovered').start + 2.5);
  assert.deepEqual([uncovered.panels[person].bars.filter((bar) => bar.bad === 1).length, uncovered.floorLine,
    uncovered.panels.filter((panel, place) => place !== person).flatMap((panel) => panel.bars).filter((bar) => bar.bad > 0).length], [built.k, 0, 0], `${label}: the question no chunk is about, alone`);
  const none = beatIn(replay, 'none');
  assert.deepEqual([replay.at(none.start - 1e-6).panels[person].keptLine, replay.at(none.start + none.duration - 1e-6).panels[person].keptLine], [0, 1], `${label}: the question no chunk is about gets its line in a step of its own`);
};
// The motion, as the lesson's own figure is held to it above: every bar grows from a score of 0 to its score, the most
// similar first; the amber outline is drawn along each chunk that shipped, down the ranking; red and green spread
// along a bar from its start, on the bars the functions judge; the floor is raised from 0 to its place before the
// chunks below it turn red; and in the practice step a line moves from the best score down to that score times the
// ratio, and the chunks the floor kept that stop short of it are marked.
const motionHolds = (replay) => {
  const { label, timeline: laid, trace: built } = replay;
  const end = replay.at(laid.duration);
  const floor = Number(built.floor);
  const ratio = Number(built.ratio);
  const hitAt = (x, y) => end.panels.flatMap((panel, place) => panel.bars.map((bar, rank) => ({ panel, bar, start: barStart(place, rank) })))
    .find(({ start }) => within(x, start[0]) && within(y, start[1]));
  let growing = 0;
  for (const t of momentsOf(laid, 'intro')) {
    for (const rect of drawnFor(replay, t).rects.filter((item) => item.color === BAR_COLOR && item.y < 390)) {
      const hit = hitAt(rect.x, rect.y);
      assert.ok(hit, `${label}: a bar starts at its row (${t})`);
      const full = Math.max(2, hit.bar.value * UNIT);
      assert.ok(rect.w >= 2 - 1e-9 && rect.w <= full + 1e-9, `${label}: ${hit.panel.id} ${hit.bar.chunk} keeps within its score (${t})`);
      if (rect.w > 2 && rect.w < full - 1e-6) growing += 1;
    }
    for (const panel of replay.at(t).panels) for (let rank = 1; rank < panel.bars.length; rank += 1) assert.ok(panel.bars[rank - 1].grown >= panel.bars[rank].grown, `${label}: the most similar first (${t})`);
  }
  assert.ok(growing > 20, `${label}: the bars are seen growing`);
  let oneAfterAnother = 0;
  for (const t of momentsOf(laid, 'intro')) for (const panel of replay.at(t).panels) if (panel.bars.some((bar, rank) => rank && panel.bars[rank - 1].shown > bar.shown + 1e-9)) oneAfterAnother += 1;
  assert.ok(oneAfterAnother > 10, `${label}: the bars of a panel appear one after another`);
  const done = drawnFor(replay, beatIn(replay, 'shipped').start);
  end.panels.forEach((panel, place) => panel.bars.forEach((bar, rank) => {
    const [x, y] = barStart(place, rank);
    assert.equal(micro(done.rects.find((rect) => rect.color === BAR_COLOR && rect.x === x && rect.y === y).w), micro(Math.max(2, bar.value * UNIT)), `${label}: ${panel.id} ${bar.chunk}`);
  }));
  let outlining = 0;
  for (const t of momentsOf(laid, 'shipped')) {
    for (const stroke of drawnFor(replay, t).strokes.filter((item) => item.color === AMBER && item.y < 390)) {
      const hit = hitAt(stroke.x + 3, stroke.y + 2);
      assert.ok(hit && hit.panel.shipped.includes(hit.bar.chunk), `${label}: an outline starts at a chunk that shipped (${t})`);
      const full = Math.max(2, hit.bar.value * UNIT) + 6;
      assert.ok(stroke.w > 0 && stroke.w <= full + 1e-9 && stroke.h === BAR_H + 4, label);
      if (stroke.w < full - 1e-6) outlining += 1;
    }
    for (const panel of replay.at(t).panels) {
      const picks = panel.bars.filter((bar) => panel.shipped.includes(bar.chunk)).map((bar) => bar.pick);
      for (let rank = 1; rank < picks.length; rank += 1) assert.ok(picks[rank - 1] >= picks[rank], `${label}: down the ranking (${t})`);
    }
  }
  assert.ok(outlining > 10, `${label}: the outlines are seen being drawn`);
  let downTheRanking = 0;
  for (const t of momentsOf(laid, 'shipped')) for (const panel of replay.at(t).panels) {
    const picks = panel.bars.filter((bar) => panel.shipped.includes(bar.chunk)).map((bar) => bar.pick);
    if (picks.some((pick, rank) => rank && picks[rank - 1] > pick + 1e-9)) downTheRanking += 1;
  }
  assert.ok(downTheRanking > 5, `${label}: the outlines are drawn one after another`);
  const below = (panel, bar) => panel.shipped.includes(bar.chunk) && bar.value < floor;
  for (const [kind, color, judged] of [['uncovered', RED, below], ['floor', RED, below], ['kept', GREEN, (panel, bar) => panel.kept.includes(bar.chunk)]]) {
    let spreading = 0;
    for (const t of momentsOf(laid, kind)) {
      for (const rect of drawnFor(replay, t).rects.filter((item) => item.color === color && item.y < 390)) {
        const hit = hitAt(rect.x, rect.y);
        assert.ok(hit && judged(hit.panel, hit.bar), `${label}, ${kind}: on a bar it judges (${t})`);
        const full = Math.max(2, hit.bar.value * UNIT);
        assert.ok(rect.w <= full + 1e-9 && rect.h === BAR_H, `${label}, ${kind}: within the bar`);
        if (rect.w < full - 1e-6) spreading += 1;
      }
    }
    assert.ok(spreading > 3, `${label}, ${kind}: the color is seen spreading`);
  }
  let rising = 0;
  for (const t of momentsOf(laid, 'floor')) {
    const offsets = drawnFor(replay, t).rects.filter((rect) => rect.color === INK && rect.w === 1 && rect.h === 3 && rect.y < 390)
      .map((rect) => rect.x - ((rect.x < PANEL_X[1] ? PANEL_X[0] : PANEL_X[1]) + BAR_X));
    if (!offsets.length) continue;
    assert.ok(offsets.every((value) => within(value, offsets[0])), `${label}: one floor in every panel (${t})`);
    assert.ok(offsets[0] >= -1e-9 && offsets[0] <= floor * UNIT + 1e-9, `${label}: between a score of 0 and the floor (${t})`);
    if (offsets[0] < floor * UNIT - 1e-6) {
      rising += 1;
      assert.ok(replay.at(t).panels.filter((panel) => panel.kept.length).every((panel) => panel.bars.every((bar) => bar.bad === 0)), `${label}: no chunk is judged by a floor still rising (${t})`);
    }
  }
  assert.ok(rising > 5, `${label}: the floor is seen rising`);
  const lineOf = (drawn, place) => {
    const [x0, y0] = barStart(place, 0);
    return drawn.paths.find((path) => path.kind === 'stroke' && path.color === FAR && within(path.box[1], y0 - 4) && path.box[0] >= x0 && path.box[0] <= x0 + UNIT + 1);
  };
  let moving = 0;
  let marking = 0;
  for (const t of momentsOf(laid, 'practice')) {
    const drawn = drawnFor(replay, t);
    const now = replay.at(t);
    end.panels.forEach((panel, place) => {
      const line = lineOf(drawn, place);
      if (!panel.kept.length) { assert.equal(line, undefined, `${label}: ${panel.id} has no line, as nothing reaches the floor`); return; }
      if (!line) return;
      const share = (line.box[0] - 0.5 - barStart(place, 0)[0]) / (UNIT * panel.bars[0].value);
      assert.ok(share <= 1 + 1e-9 && share >= ratio - 1e-9, `${label}: ${panel.id} between the best score and the ratio of it (${t})`);
      if (share > ratio + 1e-6) {
        moving += 1;
        assert.ok(now.panels[place].bars.every((bar) => bar.far === 0), `${label}: ${panel.id}: a chunk is marked only once the line is in place (${t})`);
      }
    });
    for (const rect of drawn.rects.filter((item) => item.color === FAR && item.y < 390)) {
      const hit = end.panels.flatMap((panel, place) => panel.bars.map((bar, rank) => ({ bar, start: barStart(place, rank) })))
        .find(({ bar, start }) => within(rect.x, start[0] + Math.max(2, bar.value * UNIT) + 8) && within(rect.y + rect.h / 2, start[1] + BAR_H / 2));
      assert.ok(hit && rect.h <= BAR_H + 1e-9, `${label}: a mark grows out of the middle of the height of its bar (${t})`);
      if (rect.h < BAR_H - 1e-6) marking += 1;
    }
  }
  assert.ok(moving > 5 && marking > 3, `${label}: the line is seen moving and the marks growing`);
  const last = drawnFor(replay, laid.duration);
  end.panels.forEach((panel, place) => {
    if (!panel.kept.length) return;
    const line = lineOf(last, place);
    const [x0] = barStart(place, 0);
    assert.ok(within(line.box[0] - 0.5, x0 + UNIT * panel.bars[0].value * lerp(1, ratio, 1), 1e-6), `${label}: ${panel.id}: the line ends at ${built.ratio} of the best score`);
    panel.bars.forEach((bar, rank) => {
      const [x, y] = barStart(place, rank);
      const mark = last.rects.find((rect) => rect.color === FAR && within(rect.x, x + Math.max(2, bar.value * UNIT) + 8) && within(rect.y, y));
      assert.equal(Boolean(mark), panel.kept.includes(bar.chunk) && !panel.close.includes(bar.chunk), `${label}: ${panel.id} ${bar.chunk}: marked exactly when the practice cuts it`);
      assert.equal(Boolean(mark), panel.kept.includes(bar.chunk) && bar.value < ratio * panel.bars[0].value, `${label}: ${panel.id} ${bar.chunk}: marked exactly when the floor kept it and it stops short of the line`);
    });
  });
};

const PUBLISHED = [
  "4 questions, and for each the similarity of 6 chunks, the most similar first.",
  "As shipped, the 3 most similar chunks go to the model, however similar they are.",
  "q2 asks: Can I pay in bitcoin? No chunk is about that. The best one scores 0.31, and it is handed over all the same, with 2 more.",
  "A floor of 0.35: a chunk below it is not context. 5 of the 12 chunks that were handed over are below it.",
  "With the floor, q1 keeps 2 chunks and q3 keeps 2 chunks. In q3 one of them scores exactly 0.35, and that is enough.",
  "q2 has no chunk at the floor or above it. Nothing goes to the model, and the question goes to a person.",
  "12 chunks went to the model as shipped, and 7 go with the floor. q4 still gets 3: the floor cuts nothing there.",
  "Practice variation: a chunk also has to reach 0.8 of the best score. Then q1 keeps c1, q3 keeps c3 and q4 keeps c5 and c6.",
];
const PUBLISHED_TEXTS = [
  ["the most similar chunks, and the chunks that are similar enough",28,30,"#e9edf6"],
  ["q1  How do I reset my password?",28,64,"#e9edf6"],
  ["c1 0.82",28,87,"#9aa5bd"],
  ["c2 0.58",28,105,"#9aa5bd"],
  ["c5 0.21",28,123,"#9aa5bd"],
  ["c6 0.15",28,141,"#9aa5bd"],
  ["c3 0.12",28,159,"#9aa5bd"],
  ["c4 0.09",28,177,"#9aa5bd"],
  ["as shipped: c1 c2 c5",28,196,"#f0b94b"],
  ["with a floor: c1 c2",28,210,"#62d98a"],
  ["q2  Can I pay in bitcoin?",470,64,"#e9edf6"],
  ["c4 0.31",470,87,"#9aa5bd"],
  ["c3 0.24",470,105,"#9aa5bd"],
  ["c5 0.19",470,123,"#9aa5bd"],
  ["c2 0.11",470,141,"#9aa5bd"],
  ["c1 0.08",470,159,"#9aa5bd"],
  ["c6 0.07",470,177,"#9aa5bd"],
  ["as shipped: c4 c3 c5",470,196,"#f0b94b"],
  ["with a floor: no chunk, and the question goes to a person",470,210,"#62d98a"],
  ["q3  When will my refund arrive?",28,232,"#e9edf6"],
  ["c3 0.77",28,255,"#9aa5bd"],
  ["c4 0.35",28,273,"#9aa5bd"],
  ["c5 0.33",28,291,"#9aa5bd"],
  ["c6 0.14",28,309,"#9aa5bd"],
  ["c1 0.10",28,327,"#9aa5bd"],
  ["c2 0.06",28,345,"#9aa5bd"],
  ["as shipped: c3 c4 c5",28,364,"#f0b94b"],
  ["with a floor: c3 c4",28,378,"#62d98a"],
  ["q4  How do I change my plan and keep my data?",470,232,"#e9edf6"],
  ["c5 0.71",470,255,"#9aa5bd"],
  ["c6 0.68",470,273,"#9aa5bd"],
  ["c1 0.44",470,291,"#9aa5bd"],
  ["c2 0.40",470,309,"#9aa5bd"],
  ["c4 0.16",470,327,"#9aa5bd"],
  ["c3 0.13",470,345,"#9aa5bd"],
  ["as shipped: c5 c6 c1",470,364,"#f0b94b"],
  ["with a floor: c5 c6 c1",470,378,"#62d98a"],
  ["as shipped, 5 of the 12 chunks that went to the model are below the floor of 0.35",28,400,"#e2606c"],
  ["with the floor, 7 chunks go to the model, and q2 goes to a person",28,416,"#62d98a"],
  ["practice: within 0.8 of the best score, q1 keeps c1, q3 keeps c3, q4 keeps c5 c6",28,432,"#f0b94b"],
  ["handed over as shipped",64,461,"#9aa5bd"],
  ["below the floor",246,461,"#9aa5bd"],
  ["kept with the floor",404,461,"#9aa5bd"],
  ["the floor, 0.35",562,461,"#9aa5bd"],
  ["far from the best (practice)",684,461,"#9aa5bd"],
];
const PUBLISHED_DIGEST = 'ead03a87ce7b332e62b311cfce89ea06f4e38e35751c56504151f7598c1cb5de';
const FURTHER_CAPTIONS = [
  [
    "3 questions, and for each the similarity of 5 chunks, the most similar first.",
    "As shipped, the 3 most similar chunks go to the model, however similar they are.",
    "h2 asks: Can I bring my dog to the office? No chunk is about that. The best one scores 0.33, and it is handed over all the same, with 2 more.",
    "A floor of 0.40: a chunk below it is not context. 4 of the 9 chunks that were handed over are below it.",
    "With the floor, h1 keeps 2 chunks. In h1 one of them scores exactly 0.40, and that is enough.",
    "h2 has no chunk at the floor or above it. Nothing goes to the model, and the question goes to a person.",
    "9 chunks went to the model as shipped, and 5 go with the floor. h3 still gets 3: the floor cuts nothing there.",
    "Practice variation: a chunk also has to reach 0.7 of the best score. Then h1 keeps p4 and h3 keeps p1 and p3.",
  ],
  [
    "4 questions, and for each the similarity of 6 chunks, the most similar first.",
    "As shipped, the 4 most similar chunks go to the model, however similar they are.",
    "d2 asks: Is there an SDK for COBOL? No chunk is about that. The best one scores 0.27, and it is handed over all the same, with 3 more.",
    "A floor of 0.30: a chunk below it is not context. 7 of the 16 chunks that were handed over are below it.",
    "With the floor, d1 keeps 3 chunks and d4 keeps 2 chunks. In d1 one of them scores exactly 0.30, and that is enough.",
    "d2 has no chunk at the floor or above it. Nothing goes to the model, and the question goes to a person.",
    "16 chunks went to the model as shipped, and 9 go with the floor. d3 still gets 4: the floor cuts nothing there.",
    "Practice variation: a chunk also has to reach 0.9 of the best score. Then d1 keeps s2 and d3 keeps s4 and s1.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again question by question apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    traceHolds(replay.trace, replay.data, replay.label);
    const { k, floor, ratio, questions } = replay.data;
    assert.deepEqual(Object.keys(replay.data).sort(), ['floor', 'k', 'questions', 'ratio'], replay.label);
    for (const { scores } of questions) {
      assert.deepEqual(ranked(scores), rankedBy(scores), replay.label);
      assert.deepEqual(topKShipped(scores, k), rankedBy(scores).slice(0, k), replay.label);
      assert.deepEqual(topK(scores, k, floor), reaching(scores, k, floor), replay.label);
      assert.deepEqual(topKClose(scores, k, floor, ratio), reaching(scores, k, floor, ratio), replay.label);
    }
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is other questions than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ data: input, trace: built }) => [input.floor, input.ratio, built.questions.map((question) => question.id).join(' '), built.questions.map((question) => question.text).join(' '),
    built.questions.map((question) => question.ranked.map(([chunk]) => chunk).join(' ')).join(' '), JSON.stringify(built.handed), built.below, built.toPerson.join(' ')];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The HR help center has three questions over five pages and k of 3; the developer site four over six sections and
  // k of 4. In each, the question the caption names for its chunk at the floor keeps the floor's chunk last.
  assert.deepEqual(replays.map(({ trace: built }) => [built.k, built.floor, built.ratio, built.questions.map((question) => `${question.id}: ${question.ranked.map(([chunk, score]) => `${chunk} ${score}`).join(', ')}`),
    built.questions.map((question) => [question.shipped.join(' '), question.kept.join(' '), question.close.join(' ')]), built.handed, built.below, built.toPerson]), [
    [3, '0.35', '0.8', ['q1: c1 0.82, c2 0.58, c5 0.21, c6 0.15, c3 0.12, c4 0.09', 'q2: c4 0.31, c3 0.24, c5 0.19, c2 0.11, c1 0.08, c6 0.07',
      'q3: c3 0.77, c4 0.35, c5 0.33, c6 0.14, c1 0.10, c2 0.06', 'q4: c5 0.71, c6 0.68, c1 0.44, c2 0.40, c4 0.16, c3 0.13'],
    [['c1 c2 c5', 'c1 c2', 'c1'], ['c4 c3 c5', '', ''], ['c3 c4 c5', 'c3 c4', 'c3'], ['c5 c6 c1', 'c5 c6 c1', 'c5 c6']], { shipped: 12, floor: 7 }, 5, ['q2']],
    [3, '0.40', '0.7', ['h1: p4 0.81, p5 0.40, p3 0.38, p1 0.15, p2 0.11', 'h2: p3 0.33, p5 0.26, p2 0.14, p1 0.09, p4 0.07', 'h3: p1 0.66, p3 0.61, p2 0.44, p4 0.28, p5 0.12'],
      [['p4 p5 p3', 'p4 p5', 'p4'], ['p3 p5 p2', '', ''], ['p1 p3 p2', 'p1 p3 p2', 'p1 p3']], { shipped: 9, floor: 5 }, 4, ['h2']],
    [4, '0.30', '0.9', ['d1: s2 0.74, s4 0.33, s1 0.30, s6 0.22, s3 0.18, s5 0.09', 'd2: s3 0.27, s5 0.24, s4 0.19, s1 0.12, s6 0.11, s2 0.08',
      'd3: s4 0.70, s1 0.66, s3 0.41, s2 0.35, s6 0.31, s5 0.12', 'd4: s5 0.58, s6 0.55, s3 0.29, s1 0.22, s2 0.17, s4 0.14'],
    [['s2 s4 s1 s6', 's2 s4 s1', 's2'], ['s3 s5 s4 s1', '', ''], ['s4 s1 s3 s2', 's4 s1 s3 s2', 's4 s1'], ['s5 s6 s3 s1', 's5 s6', 's5 s6']], { shipped: 16, floor: 9 }, 7, ['d2']],
  ]);
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], `${replay.label}: the captions, pinned`);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions, written from what is worked out`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= PACE, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}: no dashes`);
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), `${replay.label}: the published steps`);
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers], replay.label);
  });
});

test('each further input: the chunks are judged in the order of the steps, and the question that no chunk is about has a step to itself', () => {
  for (const replay of further()) orderHolds(replay);
});

test('each further input: every bar grows to its score, the outlines run down the ranking, the colors spread, the floor rises before it judges, and the practice line moves to the ratio of the best score', () => {
  for (const replay of further()) motionHolds(replay);
});

test('each further input: the bars are as long as the scores, and the colors are the results of the functions', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const { k, floor, ratio } = input;
    const end = replay.at(replay.timeline.duration);
    end.panels.forEach((panel, place) => {
      const scores = input.questions[place].scores;
      assert.deepEqual(panel.bars.map((bar) => [bar.chunk, bar.value]), rankedBy(scores), label);
      assert.deepEqual(panel.bars.filter((bar) => bar.pick === 1).map((bar) => bar.chunk), names(rankedBy(scores).slice(0, k)), label);
      assert.deepEqual(panel.bars.filter((bar) => bar.keep === 1).map((bar) => bar.chunk), names(reaching(scores, k, floor)), label);
      assert.deepEqual(panel.bars.filter((bar) => bar.bad === 1).map((bar) => bar.chunk), names(rankedBy(scores).slice(0, k)).filter((chunk) => scores[chunk] < floor), label);
      assert.deepEqual(panel.bars.filter((bar) => bar.keep === 1 && bar.far === 0).map((bar) => bar.chunk), names(reaching(scores, k, floor, ratio)), label);
    });
    const drawn = drawnFor(replay, replay.timeline.duration);
    const inPanels = (rect) => rect.y < 390;
    assert.deepEqual(drawn.rects.filter((rect) => rect.color === BAR_COLOR && inPanels(rect)).map((rect) => micro(rect.w)),
      input.questions.flatMap((question) => rankedBy(question.scores).map(([, score]) => micro(Math.max(2, score * UNIT)))), `${label}: ${UNIT} px for a score of 1`);
    const w = worked(input);
    assert.equal(drawn.rects.filter((rect) => rect.color === RED && inPanels(rect)).length, w.below, `${label}: the chunks that shipped below the floor`);
    assert.equal(drawn.rects.filter((rect) => rect.color === GREEN && inPanels(rect)).length, w.handed.floor, `${label}: the chunks kept with the floor`);
    assert.equal(drawn.strokes.filter((stroke) => stroke.color === AMBER && inPanels(stroke)).length, w.handed.shipped, `${label}: the chunks that shipped`);
    assert.deepEqual(drawn.strokes.filter((stroke) => stroke.color === AMBER && inPanels(stroke)).map((stroke) => micro(stroke.w)),
      input.questions.flatMap((question) => rankedBy(question.scores).slice(0, k).map(([, score]) => micro(Math.max(2, score * UNIT) + 6))), `${label}: each outline runs along its bar`);
    assert.equal(drawn.rects.filter((rect) => rect.color === FAR && inPanels(rect)).length, w.questions.reduce((sum, question) => sum + question.kept.length - question.close.length, 0),
      `${label}: the chunks the practice cuts`);
  }
});

test('each further input: every sampled moment has a panel for each question with a bar for each chunk, values in range, and steps that only add', () => {
  for (const replay of further()) {
    const counts = replay.data.questions.map((question) => Object.keys(question.scores).length);
    let before = null;
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const now = replay.at(t);
      assert.deepEqual(now.panels.map((panel) => panel.bars.length), counts, replay.label);
      assert.ok(now.panels.length <= MOST_QUESTIONS && counts.every((count) => count <= MOST_CHUNKS), replay.label);
      const values = [now.floorLine, now.floorSlide, now.ratioLine, now.belowLine, now.totals, now.practiceLine,
        ...now.panels.flatMap((panel) => [panel.titled, panel.shippedLine, panel.keptLine, ...panel.bars.flatMap((bar) => [bar.shown, bar.grown, bar.pick, bar.bad, bar.keep, bar.far])])];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${replay.label} at ${t.toFixed(2)}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${replay.label}: nothing is taken back at ${t.toFixed(2)}`));
      before = values;
    }
    assert.ok(replay.at(0).panels.every((panel) => panel.bars.every((bar) => bar.shown === 0 && bar.pick === 0)), replay.label);
    const end = replay.at(replay.timeline.duration);
    assert.equal(end.finished, true);
    assert.deepEqual([end.floorLine, end.belowLine, end.totals, end.practiceLine], [1, 1, 1, 1], replay.label);
    assert.ok(end.panels.every((panel) => panel.titled === 1 && panel.shippedLine === 1 && panel.keptLine === 1 && panel.bars.every((bar) => bar.shown === 1)), replay.label);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part', () => {
  for (const replay of further()) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t).texts.map((item) => [item.text, micro(item.x), item.y, item.color, micro(item.alpha)]);
      const wanted = textsAt(replay.at(t)).map(([text, x, y, color, alpha]) => [text, micro(x), y, color, micro(alpha)]);
      assert.deepEqual(drawn, wanted, `${replay.label} at ${t.toFixed(2)}`);
    }
  }
});

test('each further input ends on the picture its questions give, text by text, and keeps every text and mark on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay.data), replay.label);
    keepsApart(replay, replay.label, [...everyTenth(replay), ...stepEnds(replay)]);
    assert.ok(drawnFor(replay, replay.timeline.duration).texts.every((item) => /^[\x20-\x7e]*$/.test(item.text)), `${replay.label}: plain letters and digits only`);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// questions, the HR help center's or the developer site's with changes, a path and a value each (GONE takes the name
// away), or a whole input. Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input with a further field", "base": "lesson", "changes": [[["note"], "help center"]], "key": "fields"},
  {"name": "an input without its ratio", "base": "lesson", "changes": [[["ratio"], "@gone@"]], "key": "fields"},
  {"name": "an input whose k is named top_k", "base": "lesson", "changes": [[["top_k"], 3], [["k"], "@gone@"]], "key": "fields"},
  {"name": "a list for an input", "base": null, "input": [3, 0.35, 0.8, [{"id": "q1", "text": "How do I reset my password?", "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}}, {"id": "q2", "text": "Can I pay in bitcoin?", "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}}, {"id": "q3", "text": "When will my refund arrive?", "scores": {"c1": 0.1, "c2": 0.06, "c3": 0.77, "c4": 0.35, "c5": 0.33, "c6": 0.14}}, {"id": "q4", "text": "How do I change my plan and keep my data?", "scores": {"c1": 0.44, "c2": 0.4, "c3": 0.13, "c4": 0.16, "c5": 0.71, "c6": 0.68}}]], "key": "fields"},
  {"name": "null for an input", "base": null, "input": null, "key": "fields"},
  {"name": "a text for an input", "base": null, "input": "questions.json", "key": "fields"},
  {"name": "k of 2", "base": "lesson", "changes": [[["k"], 2]], "key": "k"},
  {"name": "k of 0", "base": "lesson", "changes": [[["k"], 0]], "key": "k"},
  {"name": "k of 7", "base": "lesson", "changes": [[["k"], 7]], "key": "k"},
  {"name": "k of 3.5", "base": "lesson", "changes": [[["k"], 3.5]], "key": "k"},
  {"name": "k as the text 3", "base": "lesson", "changes": [[["k"], "3"]], "key": "k"},
  {"name": "k as true", "base": "lesson", "changes": [[["k"], true]], "key": "k"},
  {"name": "k as null", "base": "lesson", "changes": [[["k"], null]], "key": "k"},
  {"name": "k of 3.0, which JSON reads as 3", "base": "lesson", "changes": [[["k"], 3.0]], "key": null},
  {"name": "k of 6 with six chunks, where no question keeps six", "base": "docs", "changes": [[["k"], 6]], "key": "full"},
  {"name": "k of 2 and a floor of 0, k first", "base": "lesson", "changes": [[["k"], 2], [["floor"], 0]], "key": "k"},
  {"name": "a floor of 0", "base": "lesson", "changes": [[["floor"], 0]], "key": "floor"},
  {"name": "a floor below 0", "base": "lesson", "changes": [[["floor"], -0.35]], "key": "floor"},
  {"name": "a floor above 1", "base": "lesson", "changes": [[["floor"], 1.35]], "key": "floor"},
  {"name": "a floor of three decimals", "base": "lesson", "changes": [[["floor"], 0.355]], "key": "floor"},
  {"name": "a floor of 0.125, which JavaScript and Python would round apart", "base": "lesson", "changes": [[["floor"], 0.125]], "key": "floor"},
  {"name": "a floor as a text", "base": "lesson", "changes": [[["floor"], "0.35"]], "key": "floor"},
  {"name": "a floor as null", "base": "lesson", "changes": [[["floor"], null]], "key": "floor"},
  {"name": "a floor as true", "base": "lesson", "changes": [[["floor"], true]], "key": "floor"},
  {"name": "a floor of -0.0", "base": "lesson", "changes": [[["floor"], -0.0]], "key": "floor"},
  {"name": "a floor of 1, the top of the scale, where every chunk kept scores the floor", "base": "hr", "changes": [[["floor"], 1], [["questions", 0, "scores", "p4"], 1], [["questions", 0, "scores", "p3"], 1.0], [["questions", 2, "scores"], {"p1": 1, "p2": 1, "p3": 1, "p4": 0.5, "p5": 0.2}]], "key": "at floor"},
  {"name": "a ratio of 0", "base": "lesson", "changes": [[["ratio"], 0]], "key": "ratio"},
  {"name": "a ratio above 1", "base": "lesson", "changes": [[["ratio"], 1.2]], "key": "ratio"},
  {"name": "a ratio of two decimals", "base": "lesson", "changes": [[["ratio"], 0.85]], "key": "ratio"},
  {"name": "a ratio as a text", "base": "lesson", "changes": [[["ratio"], "0.8"]], "key": "ratio"},
  {"name": "a ratio as null", "base": "lesson", "changes": [[["ratio"], null]], "key": "ratio"},
  {"name": "a ratio of 1, which cuts every chunk below the best", "base": "lesson", "changes": [[["ratio"], 1]], "key": null},
  {"name": "a ratio of 0.1, which cuts nothing here", "base": "lesson", "changes": [[["ratio"], 0.1]], "key": "practice"},
  {"name": "two questions", "base": "lesson", "changes": [[["questions"], [{"id": "q1", "text": "How do I reset my password?", "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}}, {"id": "q2", "text": "Can I pay in bitcoin?", "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}}]]], "key": "questions"},
  {"name": "five questions", "base": "lesson", "changes": [[["questions"], [{"id": "q1", "text": "How do I reset my password?", "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}}, {"id": "q2", "text": "Can I pay in bitcoin?", "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}}, {"id": "q3", "text": "When will my refund arrive?", "scores": {"c1": 0.1, "c2": 0.06, "c3": 0.77, "c4": 0.35, "c5": 0.33, "c6": 0.14}}, {"id": "q4", "text": "How do I change my plan and keep my data?", "scores": {"c1": 0.44, "c2": 0.4, "c3": 0.13, "c4": 0.16, "c5": 0.71, "c6": 0.68}}, {"id": "q5", "text": "How do I reset my password?", "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}}]]], "key": "questions"},
  {"name": "the questions as an object", "base": "lesson", "changes": [[["questions"], {"q1": {"id": "q1", "text": "How do I reset my password?", "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}}, "q2": {"id": "q2", "text": "Can I pay in bitcoin?", "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}}, "q3": {"id": "q3", "text": "When will my refund arrive?", "scores": {"c1": 0.1, "c2": 0.06, "c3": 0.77, "c4": 0.35, "c5": 0.33, "c6": 0.14}}, "q4": {"id": "q4", "text": "How do I change my plan and keep my data?", "scores": {"c1": 0.44, "c2": 0.4, "c3": 0.13, "c4": 0.16, "c5": 0.71, "c6": 0.68}}}]], "key": "questions"},
  {"name": "the questions as null", "base": "lesson", "changes": [[["questions"], null]], "key": "questions"},
  {"name": "no questions", "base": "lesson", "changes": [[["questions"], []]], "key": "questions"},
  {"name": "three questions without the one about a refund, so none keeps a chunk at the floor", "base": "lesson", "changes": [[["questions"], [{"id": "q1", "text": "How do I reset my password?", "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}}, {"id": "q2", "text": "Can I pay in bitcoin?", "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}}, {"id": "q4", "text": "How do I change my plan and keep my data?", "scores": {"c1": 0.44, "c2": 0.4, "c3": 0.13, "c4": 0.16, "c5": 0.71, "c6": 0.68}}]]], "key": "at floor"},
  {"name": "three questions without the one about a password", "base": "lesson", "changes": [[["questions"], [{"id": "q2", "text": "Can I pay in bitcoin?", "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}}, {"id": "q3", "text": "When will my refund arrive?", "scores": {"c1": 0.1, "c2": 0.06, "c3": 0.77, "c4": 0.35, "c5": 0.33, "c6": 0.14}}, {"id": "q4", "text": "How do I change my plan and keep my data?", "scores": {"c1": 0.44, "c2": 0.4, "c3": 0.13, "c4": 0.16, "c5": 0.71, "c6": 0.68}}]]], "key": null},
  {"name": "a question as a list", "base": "lesson", "changes": [[["questions", 1], ["q2", "Can I pay in bitcoin?", {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}]]], "key": "question"},
  {"name": "a question with a further field", "base": "lesson", "changes": [[["questions", 1, "answer"], "no"]], "key": "question"},
  {"name": "a question without its text", "base": "lesson", "changes": [[["questions", 2, "text"], "@gone@"]], "key": "question"},
  {"name": "a question as null", "base": "lesson", "changes": [[["questions", 3], null]], "key": "question"},
  {"name": "an id of 1 letter", "base": "lesson", "changes": [[["questions", 0, "id"], "a"]], "key": null},
  {"name": "an id with capitals, which a caption names as it is", "base": "lesson", "changes": [[["questions", 3, "id"], "Plan4"]], "key": null},
  {"name": "an id that begins with a digit", "base": "lesson", "changes": [[["questions", 0, "id"], "1q"]], "key": "id"},
  {"name": "an id of digits alone", "base": "lesson", "changes": [[["questions", 0, "id"], "1"]], "key": "id"},
  {"name": "an id with a space", "base": "lesson", "changes": [[["questions", 0, "id"], "q 1"]], "key": "id"},
  {"name": "an id with a hyphen", "base": "lesson", "changes": [[["questions", 0, "id"], "q-1"]], "key": "id"},
  {"name": "an empty id", "base": "lesson", "changes": [[["questions", 0, "id"], ""]], "key": "id"},
  {"name": "an id with a newline at its end", "base": "lesson", "changes": [[["questions", 0, "id"], "q1\n"]], "key": "id"},
  {"name": "an id with an accented letter", "base": "lesson", "changes": [[["questions", 0, "id"], "qé"]], "key": "id"},
  {"name": "an id that is a number", "base": "lesson", "changes": [[["questions", 0, "id"], 1]], "key": "id"},
  {"name": "an id that is null", "base": "lesson", "changes": [[["questions", 0, "id"], null]], "key": "id"},
  {"name": "an id given twice", "base": "lesson", "changes": [[["questions", 2, "id"], "q1"]], "key": "id twice"},
  {"name": "an id given twice, the second in another case", "base": "lesson", "changes": [[["questions", 2, "id"], "Q1"]], "key": null},
  {"name": "a text that does not end with a question mark", "base": "lesson", "changes": [[["questions", 0, "text"], "Reset my password."]], "key": "text"},
  {"name": "a text that begins with a space", "base": "lesson", "changes": [[["questions", 0, "text"], " How do I reset my password?"]], "key": "text"},
  {"name": "a text with a newline at its end", "base": "lesson", "changes": [[["questions", 0, "text"], "How do I reset my password?\n"]], "key": "text"},
  {"name": "a text with an accented letter", "base": "lesson", "changes": [[["questions", 0, "text"], "Où est mon remboursement?"]], "key": "text"},
  {"name": "a text with a tab", "base": "lesson", "changes": [[["questions", 0, "text"], "How do I\treset my password?"]], "key": "text"},
  {"name": "an empty text", "base": "lesson", "changes": [[["questions", 0, "text"], ""]], "key": "text"},
  {"name": "a text of a question mark alone", "base": "lesson", "changes": [[["questions", 0, "text"], "?"]], "key": "text"},
  {"name": "a text of two question marks, the shortest there is", "base": "lesson", "changes": [[["questions", 0, "text"], "??"]], "key": null},
  {"name": "a text that is a number", "base": "lesson", "changes": [[["questions", 0, "text"], 7]], "key": "text"},
  {"name": "a text that is a list of one text", "base": "lesson", "changes": [[["questions", 0, "text"], ["How do I reset my password?"]]], "key": "text"},
  {"name": "an id and a text of 63 characters, the most there is", "base": "lesson", "changes": [[["questions", 3, "text"], "How do I change my plan and keep all of my data and history?"], [["questions", 3, "id"], "q"]], "key": null},
  {"name": "an id and a text of 64 characters", "base": "lesson", "changes": [[["questions", 3, "text"], "How do I change my plan and keep all of my data and history?"]], "key": "text"},
  {"name": "a long id with a short text, 63 characters", "base": "lesson", "changes": [[["questions", 1, "id"], "qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq"], [["questions", 1, "text"], "??"]], "key": null},
  {"name": "an id too long for its title, with a short text", "base": "lesson", "changes": [[["questions", 1, "id"], "qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq"], [["questions", 1, "text"], "??"]], "key": "text"},
  {"name": "the scores as a list", "base": "lesson", "changes": [[["questions", 0, "scores"], [0.82, 0.58, 0.12, 0.09, 0.21, 0.15]]], "key": "scores"},
  {"name": "the scores as null", "base": "lesson", "changes": [[["questions", 0, "scores"], null]], "key": "scores"},
  {"name": "the scores as a text", "base": "lesson", "changes": [[["questions", 0, "scores"], "c1=0.82"]], "key": "scores"},
  {"name": "a chunk name of 4 characters, the most there is", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1ab": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}]], "key": null},
  {"name": "a chunk name of 5 characters", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1abc": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}]], "key": "chunk"},
  {"name": "a chunk name of digits alone, which JavaScript puts first", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1": 0.82, "c2": 0.58, "c3": 0.12, "4": 0.09, "c5": 0.21, "c6": 0.15}]], "key": "chunk"},
  {"name": "a chunk name that begins with a digit", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1": 0.82, "c2": 0.58, "c3": 0.12, "4c": 0.09, "c5": 0.21, "c6": 0.15}]], "key": "chunk"},
  {"name": "a chunk name with an underscore", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c_4": 0.09, "c5": 0.21, "c6": 0.15}]], "key": "chunk"},
  {"name": "an empty chunk name", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1": 0.82, "c2": 0.58, "c3": 0.12, "": 0.09, "c5": 0.21, "c6": 0.15}]], "key": "chunk"},
  {"name": "a chunk name with a newline at its end", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4\n": 0.09, "c5": 0.21, "c6": 0.15}]], "key": "chunk"},
  {"name": "a chunk name with capitals", "base": "docs", "changes": [[["questions", 2, "scores"], {"s1": 0.66, "s2": 0.35, "s3": 0.41, "S4": 0.7, "s5": 0.12, "s6": 0.31}]], "key": null},
  {"name": "a chunk name that is no name after a score that is no score", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1": 0.82, "c2": "0.58", "c3": 0.12, "c4": 0.09, "5": 0.21, "c6": 0.15}]], "key": "chunk"},
  {"name": "a score above 1", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], 1.2]], "key": "score"},
  {"name": "a score below 0", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], -0.12]], "key": "score"},
  {"name": "a score of three decimals", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], 0.125]], "key": "score"},
  {"name": "a score of -0.0", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], -0.0]], "key": "score"},
  {"name": "a score as a text", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], "0.12"]], "key": "score"},
  {"name": "a score as null", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], null]], "key": "score"},
  {"name": "a score as true", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], true]], "key": "score"},
  {"name": "a score as a list", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], [0.12]]], "key": "score"},
  {"name": "scores of 0 and 1, written as whole numbers", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], 0], [["questions", 3, "scores", "c5"], 1]], "key": null},
  {"name": "a score of 0.0 for every chunk of the question no chunk is about", "base": "lesson", "changes": [[["questions", 1, "scores"], {"c1": 0.0, "c2": 0.0, "c3": 0.0, "c4": 0.0, "c5": 0.0, "c6": 0.0}]], "key": null},
  {"name": "a question with a chunk fewer than the others", "base": "lesson", "changes": [[["questions", 0, "scores", "c6"], "@gone@"]], "key": "chunks"},
  {"name": "a question with a chunk more than the others", "base": "hr", "changes": [[["questions", 1, "scores", "p6"], 0.05]], "key": "chunks"},
  {"name": "seven chunks for every question", "base": "lesson", "changes": [[["questions", 0, "scores", "c7"], 0.01], [["questions", 1, "scores", "c7"], 0.01], [["questions", 2, "scores", "c7"], 0.01], [["questions", 3, "scores", "c7"], 0.01]], "key": "chunks"},
  {"name": "as many chunks as k, three, where none keeps three", "base": "hr", "changes": [[["questions", 0, "scores", "p1"], "@gone@"], [["questions", 0, "scores", "p2"], "@gone@"], [["questions", 1, "scores", "p1"], "@gone@"], [["questions", 1, "scores", "p2"], "@gone@"], [["questions", 2, "scores", "p1"], "@gone@"], [["questions", 2, "scores", "p2"], "@gone@"]], "key": "full"},
  {"name": "as many chunks as k, four", "base": "docs", "changes": [[["questions", 0, "scores", "s2"], "@gone@"], [["questions", 0, "scores", "s5"], "@gone@"], [["questions", 1, "scores", "s2"], "@gone@"], [["questions", 1, "scores", "s5"], "@gone@"], [["questions", 2, "scores", "s2"], "@gone@"], [["questions", 2, "scores", "s5"], "@gone@"], [["questions", 3, "scores", "s2"], "@gone@"], [["questions", 3, "scores", "s5"], "@gone@"]], "key": null},
  {"name": "questions of no chunks", "base": "lesson", "changes": [[["questions", 0, "scores"], {}], [["questions", 1, "scores"], {}], [["questions", 2, "scores"], {}], [["questions", 3, "scores"], {}]], "key": "chunks"},
  {"name": "no question that goes to a person", "base": "lesson", "changes": [[["questions", 1, "scores", "c4"], 0.36]], "key": "to person"},
  {"name": "two questions that go to a person", "base": "lesson", "changes": [[["questions", 0, "scores"], {"c1": 0.1, "c2": 0.1, "c3": 0.1, "c4": 0.1, "c5": 0.1, "c6": 0.1}]], "key": "to person"},
  {"name": "the question that goes to a person, first", "base": "lesson", "changes": [[["questions"], [{"id": "q2", "text": "Can I pay in bitcoin?", "scores": {"c1": 0.08, "c2": 0.11, "c3": 0.24, "c4": 0.31, "c5": 0.19, "c6": 0.07}}, {"id": "q1", "text": "How do I reset my password?", "scores": {"c1": 0.82, "c2": 0.58, "c3": 0.12, "c4": 0.09, "c5": 0.21, "c6": 0.15}}, {"id": "q3", "text": "When will my refund arrive?", "scores": {"c1": 0.1, "c2": 0.06, "c3": 0.77, "c4": 0.35, "c5": 0.33, "c6": 0.14}}, {"id": "q4", "text": "How do I change my plan and keep my data?", "scores": {"c1": 0.44, "c2": 0.4, "c3": 0.13, "c4": 0.16, "c5": 0.71, "c6": 0.68}}]]], "key": null},
  {"name": "a best chunk just below the floor, 0.34", "base": "lesson", "changes": [[["questions", 1, "scores", "c4"], 0.34]], "key": null},
  {"name": "no chunk at exactly the floor", "base": "lesson", "changes": [[["questions", 2, "scores", "c4"], 0.36]], "key": "at floor"},
  {"name": "the chunk at the floor shipped but kept by a question that keeps k", "base": "lesson", "changes": [[["questions", 2, "scores", "c4"], 0.36], [["questions", 3, "scores", "c1"], 0.35]], "key": "at floor"},
  {"name": "two chunks at exactly the floor in the question with one", "base": "lesson", "changes": [[["questions", 2, "scores", "c5"], 0.35]], "key": "at floor"},
  {"name": "a question that keeps a chunk at the floor alone, after the one the caption names", "base": "lesson", "changes": [[["questions", 2, "scores", "c3"], 0.2], [["questions", 0, "scores", "c2"], 0.35]], "key": null},
  {"name": "the only chunk a question keeps at the floor", "base": "lesson", "changes": [[["questions", 2, "scores", "c3"], 0.2]], "key": "at floor"},
  {"name": "a chunk at the floor in q1 as well, so the caption names q1", "base": "lesson", "changes": [[["questions", 0, "scores", "c2"], 0.35]], "key": null},
  {"name": "a chunk at the floor that is not kept, as k chunks score more", "base": "lesson", "changes": [[["questions", 2, "scores", "c4"], 0.36], [["questions", 3, "scores", "c3"], 0.35]], "key": "at floor"},
  {"name": "a question at the floor that keeps k, with a chunk at the floor besides that it does not keep", "base": "docs", "changes": [[["questions", 0, "scores", "s6"], 0.31], [["questions", 0, "scores", "s3"], 0.3]], "key": "at floor"},
  {"name": "a chunk at the floor that a question keeping k leaves out, before the question the caption names", "base": "lesson", "changes": [[["questions", 0, "scores", "c5"], 0.4], [["questions", 0, "scores", "c6"], 0.35]], "key": null},
  {"name": "no question that keeps k", "base": "lesson", "changes": [[["questions", 3, "scores", "c1"], 0.34], [["questions", 3, "scores", "c2"], 0.3]], "key": "full"},
  {"name": "the only question with a chunk at the floor keeps k", "base": "docs", "changes": [[["questions", 0, "scores", "s1"], 0.29], [["questions", 3, "scores", "s3"], 0.31], [["questions", 3, "scores", "s1"], 0.3]], "key": "at floor"},
  {"name": "a question that keeps k with a chunk at the floor, after the one the caption names", "base": "docs", "changes": [[["questions", 3, "scores", "s3"], 0.31], [["questions", 3, "scores", "s1"], 0.3]], "key": null},
  {"name": "a practice that cuts nothing", "base": "hr", "changes": [[["ratio"], 0.1]], "key": "practice"},
  {"name": "a practice that cuts one chunk only", "base": "hr", "changes": [[["ratio"], 0.5]], "key": null},
  {"name": "a practice line of 133 characters, the most there is", "base": null, "input": {"k": 6, "floor": 0.3, "ratio": 1, "questions": [{"id": "aaaaaa", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.3, "defg": 0.1, "efgh": 0.1, "fghi": 0.1}}, {"id": "bbbbbb", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.9, "defg": 0.9, "efgh": 0.9, "fghi": 0.5}}, {"id": "cccc", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.9, "defg": 0.9, "efgh": 0.5, "fghi": 0.1}}, {"id": "dddd", "text": "??", "scores": {"abcd": 0.1, "bcde": 0.1, "cdef": 0.1, "defg": 0.1, "efgh": 0.1, "fghi": 0.1}}]}, "key": null},
  {"name": "a practice line of 134 characters", "base": null, "input": {"k": 6, "floor": 0.3, "ratio": 1, "questions": [{"id": "aaaaaa", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.3, "defg": 0.1, "efgh": 0.1, "fghi": 0.1}}, {"id": "bbbbbbb", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.9, "defg": 0.9, "efgh": 0.9, "fghi": 0.5}}, {"id": "cccc", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.9, "defg": 0.9, "efgh": 0.5, "fghi": 0.1}}, {"id": "dddd", "text": "??", "scores": {"abcd": 0.1, "bcde": 0.1, "cdef": 0.1, "defg": 0.1, "efgh": 0.1, "fghi": 0.1}}]}, "key": "lines"},
  {"name": "a practice line of 129 characters, with ids of 4 characters", "base": null, "input": {"k": 6, "floor": 0.3, "ratio": 1, "questions": [{"id": "aaaa", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.3, "defg": 0.1, "efgh": 0.1, "fghi": 0.1}}, {"id": "bbbb", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.9, "defg": 0.9, "efgh": 0.9, "fghi": 0.5}}, {"id": "cccc", "text": "??", "scores": {"abcd": 0.9, "bcde": 0.9, "cdef": 0.9, "defg": 0.9, "efgh": 0.5, "fghi": 0.1}}, {"id": "dddd", "text": "??", "scores": {"abcd": 0.1, "bcde": 0.1, "cdef": 0.1, "defg": 0.1, "efgh": 0.1, "fghi": 0.1}}]}, "key": null},
  {"name": "a step of what the floor keeps read at 60 characters a second, the most there is", "base": "lesson", "changes": [[["questions", 0, "id"], "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], [["questions", 0, "text"], "??"], [["questions", 2, "id"], "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"], [["questions", 2, "text"], "??"], [["questions", 2, "scores", "c3"], 0.4], [["ratio"], 0.7]], "key": null},
  {"name": "a step of what the floor keeps read at 60.5 characters a second", "base": "lesson", "changes": [[["questions", 0, "id"], "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], [["questions", 0, "text"], "??"], [["questions", 2, "id"], "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"], [["questions", 2, "text"], "??"], [["questions", 2, "scores", "c3"], 0.4], [["ratio"], 0.7]], "key": "captions pace"},
  {"name": "two questions with ids of 59 characters that keep fewer than k", "base": "lesson", "changes": [[["questions", 0, "id"], "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], [["questions", 0, "text"], "??"], [["questions", 2, "id"], "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"], [["questions", 2, "text"], "??"], [["questions", 2, "scores", "c3"], 0.4], [["ratio"], 0.7]], "key": "captions pace"},
  {"name": "a further field in a question after a k that is no k", "base": "lesson", "changes": [[["k"], 9], [["questions", 1, "answer"], "no"]], "key": "k"},
  {"name": "a chunk fewer than the others and a score above 1, the score first", "base": "lesson", "changes": [[["questions", 0, "scores", "c6"], "@gone@"], [["questions", 1, "scores", "c3"], 1.5]], "key": "score"},
  {"name": "a score that is no score in one question before a name that is no name in a later one", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], "0.12"], [["questions", 2, "scores"], {"c1": 0.1, "c2": 0.06, "c3": 0.77, "c4": 0.35, "5": 0.33, "c6": 0.14}]], "key": "score"},
  {"name": "a score of 0.30000000000000004, which is written 0.30 and is not 0.30", "base": "lesson", "changes": [[["questions", 0, "scores", "c3"], 0.30000000000000004]], "key": "score"},
  {"name": "a text that is no text before an id given twice in a later question", "base": "lesson", "changes": [[["questions", 1, "text"], "no question"], [["questions", 3, "id"], "q1"]], "key": "text"},
];
const BASES = { lesson: data, hr: ALTERNATES[0], docs: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)];
    else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "an input with a further field": "the input holds exactly k, floor, ratio and questions",
  "an input without its ratio": "the input holds exactly k, floor, ratio and questions",
  "an input whose k is named top_k": "the input holds exactly k, floor, ratio and questions",
  "a list for an input": "the input holds exactly k, floor, ratio and questions",
  "null for an input": "the input holds exactly k, floor, ratio and questions",
  "a text for an input": "the input holds exactly k, floor, ratio and questions",
  "k of 2": "k is 2: a whole number from 3 to 6, as a step names a question that keeps fewer than k chunks, two at least, and a panel has rows for 6 bars",
  "k of 0": "k is 0: a whole number from 3 to 6, as a step names a question that keeps fewer than k chunks, two at least, and a panel has rows for 6 bars",
  "k of 7": "k is 7: a whole number from 3 to 6, as a step names a question that keeps fewer than k chunks, two at least, and a panel has rows for 6 bars",
  "k of 3.5": "k is 3.5: a whole number from 3 to 6, as a step names a question that keeps fewer than k chunks, two at least, and a panel has rows for 6 bars",
  "k as the text 3": "k is \"3\": a whole number from 3 to 6, as a step names a question that keeps fewer than k chunks, two at least, and a panel has rows for 6 bars",
  "k as true": "k is true: a whole number from 3 to 6, as a step names a question that keeps fewer than k chunks, two at least, and a panel has rows for 6 bars",
  "k as null": "k is null: a whole number from 3 to 6, as a step names a question that keeps fewer than k chunks, two at least, and a panel has rows for 6 bars",
  "k of 6 with six chunks, where no question keeps six": "no question keeps k chunks, 6: one at least, as the totals say that a question still gets k and the floor cuts nothing there",
  "k of 2 and a floor of 0, k first": "k is 2: a whole number from 3 to 6, as a step names a question that keeps fewer than k chunks, two at least, and a panel has rows for 6 bars",
  "a floor of 0": "the floor is 0: a number above 0 and at most 1 with at most two decimals, as it is drawn on the scale of the scores and written with two decimals, and a step says that a chunk scores exactly the floor",
  "a floor below 0": "the floor is -0.35: a number above 0 and at most 1 with at most two decimals, as it is drawn on the scale of the scores and written with two decimals, and a step says that a chunk scores exactly the floor",
  "a floor above 1": "the floor is 1.35: a number above 0 and at most 1 with at most two decimals, as it is drawn on the scale of the scores and written with two decimals, and a step says that a chunk scores exactly the floor",
  "a floor of three decimals": "the floor is 0.355: a number above 0 and at most 1 with at most two decimals, as it is drawn on the scale of the scores and written with two decimals, and a step says that a chunk scores exactly the floor",
  "a floor of 0.125, which JavaScript and Python would round apart": "the floor is 0.125: a number above 0 and at most 1 with at most two decimals, as it is drawn on the scale of the scores and written with two decimals, and a step says that a chunk scores exactly the floor",
  "a floor as a text": "the floor is \"0.35\": a number above 0 and at most 1 with at most two decimals, as it is drawn on the scale of the scores and written with two decimals, and a step says that a chunk scores exactly the floor",
  "a floor as null": "the floor is null: a number above 0 and at most 1 with at most two decimals, as it is drawn on the scale of the scores and written with two decimals, and a step says that a chunk scores exactly the floor",
  "a floor as true": "the floor is true: a number above 0 and at most 1 with at most two decimals, as it is drawn on the scale of the scores and written with two decimals, and a step says that a chunk scores exactly the floor",
  "a floor of -0.0": "the floor is 0: a number above 0 and at most 1 with at most two decimals, as it is drawn on the scale of the scores and written with two decimals, and a step says that a chunk scores exactly the floor",
  "a floor of 1, the top of the scale, where every chunk kept scores the floor": "h1, the first question that keeps a chunk at exactly the floor, keeps 2 chunks, 2 of them at the floor: two chunks or more and fewer than k, 3, one of them at the floor, as the step of what the floor keeps names the questions that keep fewer than k chunks and says that in this one, one of them scores exactly the floor",
  "a ratio of 0": "the ratio is 0: a number above 0 and at most 1 with one decimal, as a line moves from the best score down to that share of it, and the share is written with one decimal",
  "a ratio above 1": "the ratio is 1.2: a number above 0 and at most 1 with one decimal, as a line moves from the best score down to that share of it, and the share is written with one decimal",
  "a ratio of two decimals": "the ratio is 0.85: a number above 0 and at most 1 with one decimal, as a line moves from the best score down to that share of it, and the share is written with one decimal",
  "a ratio as a text": "the ratio is \"0.8\": a number above 0 and at most 1 with one decimal, as a line moves from the best score down to that share of it, and the share is written with one decimal",
  "a ratio as null": "the ratio is null: a number above 0 and at most 1 with one decimal, as a line moves from the best score down to that share of it, and the share is written with one decimal",
  "a ratio of 0.1, which cuts nothing here": "the practice variation cuts no chunk: one at least, as its step names the questions it cuts and what they keep",
  "two questions": "the questions are 2 questions: a list of 3 or 4, as each has a panel, in two rows of two, and the steps tell of one that no chunk is about, one that keeps fewer than k chunks and one that keeps k",
  "five questions": "the questions are 5 questions: a list of 3 or 4, as each has a panel, in two rows of two, and the steps tell of one that no chunk is about, one that keeps fewer than k chunks and one that keeps k",
  "the questions as an object": "the questions are {\"q1\":{\"id\":\"q1\",\"text\":\"How do I reset my password?\",\"scores\":{\"c1\":0.82,\"c2\":0.58,\"c3\":0.12,\"c4\":0.09,\"c5\":0.21,\"c6\":0.15}},\"q2\":{\"id\":\"q2\",\"text\":\"Can I pay in bitcoin?\",\"scores\":{\"c1\":0.08,\"c2\":0.11,\"c3\":0.24,\"c4\":0.31,\"c5\":0.19,\"c6\":0.07}},\"q3\":{\"id\":\"q3\",\"text\":\"When will my refund arrive?\",\"scores\":{\"c1\":0.1,\"c2\":0.06,\"c3\":0.77,\"c4\":0.35,\"c5\":0.33,\"c6\":0.14}},\"q4\":{\"id\":\"q4\",\"text\":\"How do I change my plan and keep my data?\",\"scores\":{\"c1\":0.44,\"c2\":0.4,\"c3\":0.13,\"c4\":0.16,\"c5\":0.71,\"c6\":0.68}}}: a list of 3 or 4, as each has a panel, in two rows of two, and the steps tell of one that no chunk is about, one that keeps fewer than k chunks and one that keeps k",
  "the questions as null": "the questions are null: a list of 3 or 4, as each has a panel, in two rows of two, and the steps tell of one that no chunk is about, one that keeps fewer than k chunks and one that keeps k",
  "no questions": "the questions are 0 questions: a list of 3 or 4, as each has a panel, in two rows of two, and the steps tell of one that no chunk is about, one that keeps fewer than k chunks and one that keeps k",
  "three questions without the one about a refund, so none keeps a chunk at the floor": "no question keeps a chunk at exactly the floor, 0.35: two chunks or more and fewer than k, 3, one of them at the floor, as the step of what the floor keeps names the questions that keep fewer than k chunks and says that in this one, one of them scores exactly the floor",
  "a question as a list": "question 2 is [\"q2\",\"Can I pay in bitcoin?\",{\"c1\":0.08,\"c2\":0.11,\"c3\":0.24,\"c4\":0.31,\"c5\":0.19,\"c6\":0.07}]: exactly id, text and scores",
  "a question with a further field": "question 2 is {\"id\":\"q2\",\"text\":\"Can I pay in bitcoin?\",\"scores\":{\"c1\":0.08,\"c2\":0.11,\"c3\":0.24,\"c4\":0.31,\"c5\":0.19,\"c6\":0.07},\"answer\":\"no\"}: exactly id, text and scores",
  "a question without its text": "question 3 is {\"id\":\"q3\",\"scores\":{\"c1\":0.1,\"c2\":0.06,\"c3\":0.77,\"c4\":0.35,\"c5\":0.33,\"c6\":0.14}}: exactly id, text and scores",
  "a question as null": "question 4 is null: exactly id, text and scores",
  "an id that begins with a digit": "question 1 has the id \"1q\": letters and digits that begin with a letter, as the captions name the question by it, and an id that begins with a digit would read as a count",
  "an id of digits alone": "question 1 has the id \"1\": letters and digits that begin with a letter, as the captions name the question by it, and an id that begins with a digit would read as a count",
  "an id with a space": "question 1 has the id \"q 1\": letters and digits that begin with a letter, as the captions name the question by it, and an id that begins with a digit would read as a count",
  "an id with a hyphen": "question 1 has the id \"q-1\": letters and digits that begin with a letter, as the captions name the question by it, and an id that begins with a digit would read as a count",
  "an empty id": "question 1 has the id \"\": letters and digits that begin with a letter, as the captions name the question by it, and an id that begins with a digit would read as a count",
  "an id with a newline at its end": "question 1 has the id \"q1\\n\": letters and digits that begin with a letter, as the captions name the question by it, and an id that begins with a digit would read as a count",
  "an id with an accented letter": "question 1 has the id \"qé\": letters and digits that begin with a letter, as the captions name the question by it, and an id that begins with a digit would read as a count",
  "an id that is a number": "question 1 has the id 1: letters and digits that begin with a letter, as the captions name the question by it, and an id that begins with a digit would read as a count",
  "an id that is null": "question 1 has the id null: letters and digits that begin with a letter, as the captions name the question by it, and an id that begins with a digit would read as a count",
  "an id given twice": "the id q1 is given twice: once, as the captions name each question by its id",
  "a text that does not end with a question mark": "the text of q1 is \"Reset my password.\": printable ASCII that ends with a question mark, as a step says what the question asks, and with its id at most 63 characters, as both are written across the top of its panel",
  "a text that begins with a space": "the text of q1 is \" How do I reset my password?\": printable ASCII that ends with a question mark, as a step says what the question asks, and with its id at most 63 characters, as both are written across the top of its panel",
  "a text with a newline at its end": "the text of q1 is \"How do I reset my password?\\n\": printable ASCII that ends with a question mark, as a step says what the question asks, and with its id at most 63 characters, as both are written across the top of its panel",
  "a text with an accented letter": "the text of q1 is \"Où est mon remboursement?\": printable ASCII that ends with a question mark, as a step says what the question asks, and with its id at most 63 characters, as both are written across the top of its panel",
  "a text with a tab": "the text of q1 is \"How do I\\treset my password?\": printable ASCII that ends with a question mark, as a step says what the question asks, and with its id at most 63 characters, as both are written across the top of its panel",
  "an empty text": "the text of q1 is \"\": printable ASCII that ends with a question mark, as a step says what the question asks, and with its id at most 63 characters, as both are written across the top of its panel",
  "a text of a question mark alone": "the text of q1 is \"?\": printable ASCII that ends with a question mark, as a step says what the question asks, and with its id at most 63 characters, as both are written across the top of its panel",
  "a text that is a number": "the text of q1 is 7: printable ASCII that ends with a question mark, as a step says what the question asks, and with its id at most 63 characters, as both are written across the top of its panel",
  "a text that is a list of one text": "the text of q1 is [\"How do I reset my password?\"]: printable ASCII that ends with a question mark, as a step says what the question asks, and with its id at most 63 characters, as both are written across the top of its panel",
  "an id and a text of 64 characters": "the text of q4 is \"How do I change my plan and keep all of my data and history?\": printable ASCII that ends with a question mark, as a step says what the question asks, and with its id at most 63 characters, as both are written across the top of its panel",
  "an id too long for its title, with a short text": "the text of qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq is \"??\": printable ASCII that ends with a question mark, as a step says what the question asks, and with its id at most 63 characters, as both are written across the top of its panel",
  "the scores as a list": "the scores of q1 are [0.82,0.58,0.12,0.09,0.21,0.15]: the score of each chunk, by its name",
  "the scores as null": "the scores of q1 are null: the score of each chunk, by its name",
  "the scores as a text": "the scores of q1 are \"c1=0.82\": the score of each chunk, by its name",
  "a chunk name of 5 characters": "the scores of q1 name the chunk \"c1abc\": 1 to 4 letters and digits that begin with a letter, as the name and the score are written in the 59 px before the outline of the bar, and the captions name chunks, where a name that begins with a digit would read as a count",
  "a chunk name of digits alone, which JavaScript puts first": "the scores of q1 name the chunk \"4\": 1 to 4 letters and digits that begin with a letter, as the name and the score are written in the 59 px before the outline of the bar, and the captions name chunks, where a name that begins with a digit would read as a count",
  "a chunk name that begins with a digit": "the scores of q1 name the chunk \"4c\": 1 to 4 letters and digits that begin with a letter, as the name and the score are written in the 59 px before the outline of the bar, and the captions name chunks, where a name that begins with a digit would read as a count",
  "a chunk name with an underscore": "the scores of q1 name the chunk \"c_4\": 1 to 4 letters and digits that begin with a letter, as the name and the score are written in the 59 px before the outline of the bar, and the captions name chunks, where a name that begins with a digit would read as a count",
  "an empty chunk name": "the scores of q1 name the chunk \"\": 1 to 4 letters and digits that begin with a letter, as the name and the score are written in the 59 px before the outline of the bar, and the captions name chunks, where a name that begins with a digit would read as a count",
  "a chunk name with a newline at its end": "the scores of q1 name the chunk \"c4\\n\": 1 to 4 letters and digits that begin with a letter, as the name and the score are written in the 59 px before the outline of the bar, and the captions name chunks, where a name that begins with a digit would read as a count",
  "a chunk name that is no name after a score that is no score": "the scores of q1 name the chunk \"5\": 1 to 4 letters and digits that begin with a letter, as the name and the score are written in the 59 px before the outline of the bar, and the captions name chunks, where a name that begins with a digit would read as a count",
  "a score above 1": "q1 gives c3 the score 1.2: a number from 0 to 1 with at most two decimals, as its bar is drawn 300 px long for a score of 1 and the score is written with two decimals",
  "a score below 0": "q1 gives c3 the score -0.12: a number from 0 to 1 with at most two decimals, as its bar is drawn 300 px long for a score of 1 and the score is written with two decimals",
  "a score of three decimals": "q1 gives c3 the score 0.125: a number from 0 to 1 with at most two decimals, as its bar is drawn 300 px long for a score of 1 and the score is written with two decimals",
  "a score of -0.0": "q1 gives c3 the score 0: a number from 0 to 1 with at most two decimals, as its bar is drawn 300 px long for a score of 1 and the score is written with two decimals",
  "a score as a text": "q1 gives c3 the score \"0.12\": a number from 0 to 1 with at most two decimals, as its bar is drawn 300 px long for a score of 1 and the score is written with two decimals",
  "a score as null": "q1 gives c3 the score null: a number from 0 to 1 with at most two decimals, as its bar is drawn 300 px long for a score of 1 and the score is written with two decimals",
  "a score as true": "q1 gives c3 the score true: a number from 0 to 1 with at most two decimals, as its bar is drawn 300 px long for a score of 1 and the score is written with two decimals",
  "a score as a list": "q1 gives c3 the score [0.12]: a number from 0 to 1 with at most two decimals, as its bar is drawn 300 px long for a score of 1 and the score is written with two decimals",
  "a question with a chunk fewer than the others": "the questions have 5, 6, 6 and 6 chunks: each the same number, from k, 3, to 6, as the first step gives one number of chunks for every question, every question hands k of them over as shipped, and a panel has rows for 6 bars",
  "a question with a chunk more than the others": "the questions have 5, 6 and 5 chunks: each the same number, from k, 3, to 6, as the first step gives one number of chunks for every question, every question hands k of them over as shipped, and a panel has rows for 6 bars",
  "seven chunks for every question": "the questions have 7, 7, 7 and 7 chunks: each the same number, from k, 3, to 6, as the first step gives one number of chunks for every question, every question hands k of them over as shipped, and a panel has rows for 6 bars",
  "as many chunks as k, three, where none keeps three": "no question keeps k chunks, 3: one at least, as the totals say that a question still gets k and the floor cuts nothing there",
  "questions of no chunks": "the questions have 0, 0, 0 and 0 chunks: each the same number, from k, 3, to 6, as the first step gives one number of chunks for every question, every question hands k of them over as shipped, and a panel has rows for 6 bars",
  "no question that goes to a person": "every question has a chunk at the floor or above it: exactly one question has none, as a step tells of the question that no chunk is about, and says that it goes to a person",
  "two questions that go to a person": "q1 and q2 have no chunk at the floor: exactly one question has none, as a step tells of the question that no chunk is about, and says that it goes to a person",
  "no chunk at exactly the floor": "no question keeps a chunk at exactly the floor, 0.35: two chunks or more and fewer than k, 3, one of them at the floor, as the step of what the floor keeps names the questions that keep fewer than k chunks and says that in this one, one of them scores exactly the floor",
  "the chunk at the floor shipped but kept by a question that keeps k": "no question keeps a chunk at exactly the floor, 0.35: two chunks or more and fewer than k, 3, one of them at the floor, as the step of what the floor keeps names the questions that keep fewer than k chunks and says that in this one, one of them scores exactly the floor",
  "two chunks at exactly the floor in the question with one": "q3, the first question that keeps a chunk at exactly the floor, keeps 3 chunks, 2 of them at the floor: two chunks or more and fewer than k, 3, one of them at the floor, as the step of what the floor keeps names the questions that keep fewer than k chunks and says that in this one, one of them scores exactly the floor",
  "the only chunk a question keeps at the floor": "q3, the first question that keeps a chunk at exactly the floor, keeps 1 chunk, 1 of them at the floor: two chunks or more and fewer than k, 3, one of them at the floor, as the step of what the floor keeps names the questions that keep fewer than k chunks and says that in this one, one of them scores exactly the floor",
  "a chunk at the floor that is not kept, as k chunks score more": "no question keeps a chunk at exactly the floor, 0.35: two chunks or more and fewer than k, 3, one of them at the floor, as the step of what the floor keeps names the questions that keep fewer than k chunks and says that in this one, one of them scores exactly the floor",
  "a question at the floor that keeps k, with a chunk at the floor besides that it does not keep": "d1, the first question that keeps a chunk at exactly the floor, keeps 4 chunks, 1 of them at the floor: two chunks or more and fewer than k, 4, one of them at the floor, as the step of what the floor keeps names the questions that keep fewer than k chunks and says that in this one, one of them scores exactly the floor",
  "no question that keeps k": "no question keeps k chunks, 3: one at least, as the totals say that a question still gets k and the floor cuts nothing there",
  "the only question with a chunk at the floor keeps k": "d4, the first question that keeps a chunk at exactly the floor, keeps 4 chunks, 1 of them at the floor: two chunks or more and fewer than k, 4, one of them at the floor, as the step of what the floor keeps names the questions that keep fewer than k chunks and says that in this one, one of them scores exactly the floor",
  "a practice that cuts nothing": "the practice variation cuts no chunk: one at least, as its step names the questions it cuts and what they keep",
  "a practice line of 134 characters": "the line of the practice has 134 characters: at most 133, as it is written from 28 px and would end at 872.2 px, past 872",
  "a step of what the floor keeps read at 60.5 characters a second": "the caption of the step kept is read at 60.5 characters a second: at most 60",
  "two questions with ids of 59 characters that keep fewer than k": "the caption of the step kept is read at 65.0 characters a second: at most 60",
  "a further field in a question after a k that is no k": "k is 9: a whole number from 3 to 6, as a step names a question that keeps fewer than k chunks, two at least, and a panel has rows for 6 bars",
  "a chunk fewer than the others and a score above 1, the score first": "q2 gives c3 the score 1.5: a number from 0 to 1 with at most two decimals, as its bar is drawn 300 px long for a score of 1 and the score is written with two decimals",
  "a score that is no score in one question before a name that is no name in a later one": "q1 gives c3 the score \"0.12\": a number from 0 to 1 with at most two decimals, as its bar is drawn 300 px long for a score of 1 and the score is written with two decimals",
  "a score of 0.30000000000000004, which is written 0.30 and is not 0.30": "q1 gives c3 the score 0.30000000000000004: a number from 0 to 1 with at most two decimals, as its bar is drawn 300 px long for a score of 1 and the score is written with two decimals",
  "a text that is no text before an id given twice in a later question": "the text of q2 is \"no question\": printable ASCII that ends with a question mark, as a step says what the question asks, and with its id at most 63 characters, as both are written across the top of its panel",
};
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['k', /^k is /],
  ['floor', /^the floor is /],
  ['ratio', /^the ratio is /],
  ['questions', /^the questions are /],
  ['question', /^question \d+ is /],
  ['id', /^question \d+ has the id /],
  ['id twice', /^the id \S+ is given twice: /],
  ['text', /^the text of \S+ is /],
  ['scores', /^the scores of \S+ are /],
  ['chunk', /^the scores of \S+ name the chunk /],
  ['score', /^\S+ gives \S+ the score /],
  ['chunks', /^the questions have .+ chunks: each the same number/],
  ['to person', /^(.+ have no chunk at the floor|every question has a chunk at the floor or above it): exactly one question has none/],
  ['at floor', /^(\S+, the first question that keeps a chunk at exactly the floor, keeps|no question keeps a chunk at exactly the floor)/],
  ['full', /^no question keeps k chunks/],
  ['practice', /^the practice variation cuts no chunk: /],
  ['lines', /^the line of the practice has \d+ characters: /],
  ['captions pace', /^the caption of the step \S+ is read at /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these questions cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [128, 128]);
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
    // Questions drawn at an edge are traced as they are worked out here, their captions' claims hold and say what
    // those come to, they finish on the texts that gives, and they keep every text and mark on the canvas and apart.
    traceHolds(built, input, name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the questions come to`);
    assert.ok(replay.timeline.beats.every((beat) => beat.caption.length / beat.duration <= PACE), `${name}: at a reading pace`);
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(input), name);
    keepsApart(replay, name, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 24, 'Twenty-four inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  // A chunk's name and its score, 9 characters, end at 56.7 px into its panel, before the outline of its bar at 59, and
  // a name of 5 characters would end at 63. The id and the text of a question, 63 characters, end at 866.9 px in the
  // right-hand panel, within the canvas less its margin, 872, and at 424.9 in the left-hand one, before the right-hand
  // panel at 470; 64 would end at 873.2. A panel has rows for 6 bars: the sixth ends 127 px into it, and a seventh would
  // run from 132 to 145, over the line as shipped, whose text stands from 135.8 to 146.3. A line of 133 characters ends
  // at 865.9 px, and one of 134 at 872.2. There are four panels, in two rows of two. k is 3 at least, as a question
  // keeps fewer than k chunks, two at least.
  assert.ok(within((MOST_NAME + 5) * 6.3, 56.7) && BAR_X - 3 === 59 && within((MOST_NAME + 6) * 6.3, 63));
  assert.ok(within(PANEL_X[1] + MOST_TITLE * 6.3, 866.9) && W - LEFT === 872 && within(PANEL_X[0] + MOST_TITLE * 6.3, 424.9) && within(PANEL_X[1] + (MOST_TITLE + 1) * 6.3, 873.2));
  assert.ok(24 + (MOST_CHUNKS - 1) * ROW + BAR_H === 127 && 24 + MOST_CHUNKS * ROW === 132 && 24 + MOST_CHUNKS * ROW + BAR_H === 145 && within(144 - 0.78 * 10.5, 135.81) && within(144 + 0.22 * 10.5, 146.31));
  assert.ok(within(LEFT + MOST_LINE * 6.3, 865.9) && within(LEFT + (MOST_LINE + 1) * 6.3, 872.2));
  assert.ok(PANEL_X.length * PANEL_Y.length === MOST_QUESTIONS && LEAST_K === 3);
  // The lines no limit stands behind. A panel's line with a floor has 57 characters at the most, and ends at 387.1 px on
  // the left, before the right-hand panel at 470, and at 829.1 on the right; its line as shipped and its line with a
  // floor name 6 chunks of 4 characters at the most, in 41 and 43 characters. The totals name the question that goes to
  // a person, whose id has 59 characters at the most, as its text has 2 at least: 123 characters, which end at 802.9 px.
  // The count below the floor has 82 at the most, and ends at 544.6.
  const longest = ['with a floor: no chunk, and the question goes to a person', `as shipped: ${Array(MOST_CHUNKS).fill('abcd').join(' ')}`,
    `with a floor: ${Array(MOST_CHUNKS).fill('abcd').join(' ')}`, `with the floor, 24 chunks go to the model, and ${'a'.repeat(MOST_TITLE - 4)} goes to a person`,
    'as shipped, 24 of the 24 chunks that went to the model are below the floor of 0.30'];
  assert.deepEqual(longest.map((line) => line.length), [57, 41, 43, 123, 82]);
  assert.ok(within(PANEL_X[0] + 57 * 6.3, 387.1) && PANEL_X[0] + 57 * 6.3 < PANEL_X[1] && within(PANEL_X[1] + 57 * 6.3, 829.1) && within(LEFT + 123 * 6.3, 802.9) && within(LEFT + 82 * 6.3, 544.6));
  for (const name of ['k of 3.0, which JSON reads as 3', 'a ratio of 1, which cuts every chunk below the best', 'three questions without the one about a password', 'an id of 1 letter',
    'an id with capitals, which a caption names as it is', 'an id given twice, the second in another case', 'a text of two question marks, the shortest there is',
    'an id and a text of 63 characters, the most there is', 'a long id with a short text, 63 characters', 'a chunk name of 4 characters, the most there is', 'a chunk name with capitals',
    'scores of 0 and 1, written as whole numbers', 'a score of 0.0 for every chunk of the question no chunk is about', 'as many chunks as k, four', 'the question that goes to a person, first',
    'a best chunk just below the floor, 0.34', 'a question that keeps a chunk at the floor alone, after the one the caption names', 'a chunk at the floor in q1 as well, so the caption names q1',
    'a question that keeps k with a chunk at the floor, after the one the caption names', 'a practice that cuts one chunk only',
    'a chunk at the floor that a question keeping k leaves out, before the question the caption names', 'a practice line of 133 characters, the most there is',
    'a practice line of 129 characters, with ids of 4 characters', 'a step of what the floor keeps read at 60 characters a second, the most there is']) {
    assert.ok(drawn.includes(name), name);
  }
});
