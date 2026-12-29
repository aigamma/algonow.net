// The lesson animation must replay the real front: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, bestShipped, beats, beatsOnThree, beatenBy, front, cheapestReaching, xOf, yOf, NAME_AT, W, H } from '../scenarios/pareto-front-of-accuracy-and-cost/visuals/paretoFrontModel.js';
import { DROP, CLOSE_IN, TOP, PLOT_X, PLOT_RIGHT, PLOT_BOTTOM, COLOR } from '../scenarios/pareto-front-of-accuracy-and-cost/visuals/paretoFrontModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/pareto-front-of-accuracy-and-cost/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('configs.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { configs: CONFIGS, target: TARGET } = data;
const namesOf = (configs) => configs.map((config) => config.name);
const FRONT = ['small', 'small-rag', 'small-rag-8k', 'medium', 'medium-rag', 'large-rag'];
// The front found another way: walk the costs upward and keep the most accurate ones when they are above everything cheaper.
function anotherWay(configs) {
  const kept = [];
  let best = -Infinity;
  for (const cost of [...new Set(configs.map((config) => config.cost))].sort((one, other) => one - other)) {
    const here = configs.filter((config) => config.cost === cost);
    const top = Math.max(...here.map((config) => config.accuracy));
    if (top > best) { kept.push(...here.filter((config) => config.accuracy === top).map((config) => config.name).sort()); best = top; }
  }
  return kept;
}
// A context that writes down the text, the lines, and the circles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const circles = [];
  const state = {};
  let filling = null;
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle });
      if (name === 'arc') filling = { x: args[0], y: args[1], radius: args[2] };
      if (name === 'fill' && filling) { circles.push({ ...filling, color: state.fillStyle, kind: 'dot' }); filling = null; }
      if (name === 'stroke' && filling) { circles.push({ ...filling, color: state.strokeStyle, kind: 'ring' }); filling = null; }
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, circles };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(namesOf(front(CONFIGS)), FRONT);
  for (let count = 1; count <= CONFIGS.length; count += 1) assert.deepEqual(namesOf(front(CONFIGS.slice(0, count))), anotherWay(CONFIGS.slice(0, count)), `the front of the first ${count}`);
  assert.deepEqual(namesOf(front([...CONFIGS].reverse())), FRONT, 'the order of the list does not matter');
  const byName = Object.fromEntries(CONFIGS.map((config) => [config.name, config]));
  assert.deepEqual([beats(byName['medium-rag'], byName.large), beats(byName['large-rag'], byName['medium-rag']), beats(byName['medium-rag'], byName['large-rag']), beats(byName.small, byName.small)], [true, false, false, false]);
  assert.deepEqual(CONFIGS.map((config) => beatenBy(config, CONFIGS)?.name ?? null), [null, null, null, null, null, 'medium-rag', 'medium-rag', null]);
  const sameCost = [{ name: 'x', accuracy: 70, cost: 5 }, { name: 'a', accuracy: 75, cost: 3 }, { name: 'b', accuracy: 90, cost: 3 }];
  assert.equal(beatenBy(sameCost[0], sameCost).name, 'b', 'of two that cost the same, the more accurate one');
  const twins = [{ name: 'b', accuracy: 80, cost: 2 }, { name: 'a', accuracy: 80, cost: 2 }, { name: 'c', accuracy: 70, cost: 1 }];
  assert.deepEqual(namesOf(front(twins)), ['c', 'a', 'b'], 'twins both stay');
  assert.deepEqual([bestShipped(CONFIGS).name, cheapestReaching(CONFIGS, TARGET).name, cheapestReaching(CONFIGS, 86.1).name, cheapestReaching(CONFIGS, 86.5), cheapestReaching(CONFIGS, 84).name],
    ['large-rag', 'medium-rag', 'large-rag', null, 'medium-rag']);
  const three = data.practice.configs;
  assert.deepEqual(namesOf(front(three, beatsOnThree)), ['small', 'small-rag', 'small-rag-8k', 'medium', 'medium-rag', 'large', 'large-rag']);
  assert.deepEqual([beatenBy(three[6], three, beatsOnThree), beatenBy(three[5], three, beatsOnThree).name], [null, 'medium-rag']);
  assert.deepEqual([CONFIGS.length, three.length, namesOf(CONFIGS)[7]], [8, 8, 'large-rag'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'beaten', 'front', 'target', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['8 configurations of one assistant',
    'the first one was taken: large-rag, 86.4 at 6.10',
    'medium-rag-8k and large are beaten on both counts: medium-rag is more accurate than either, and costs less',
    'The other 6 are the front',
    'The assistant needs 85.0. The cheapest configuration on the front that reaches it is medium-rag, 86.0 at 1.90',
    'That is 0.4 points less than what shipped, for 4.20 less a thousand requests',
    'Then large is back on the front, and 7 of 8 are on it']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['medium-rag          86.0   1.90   yes', 'medium-rag-8k       85.5   2.60   no: medium-rag is better on both counts', 'large               84.0   5.20   no: medium-rag is better on both counts',
    'as shipped, the most accurate one: large-rag, 86.4 at 6.10', 'the cheapest one on the front with 85.0 or more: medium-rag, 86.0 at 1.90',
    'that is 0.4 points less, for 4.20 less a thousand requests']) assert.ok(output.includes(printed), printed);
  for (const printed of ['large               84.0   5.20      0.8   yes', '7 of 8 configurations are on the front with the seconds counted']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the points come first, then what shipped, the beaten ones, the front, and the choice on it', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    const byCost = [...now.points].sort((one, other) => one.cost - other.cost);
    for (let place = 1; place < byCost.length; place += 1) assert.ok(byCost[place - 1].shown >= byCost[place].shown, `the points appear from the cheapest to the dearest ${where}`);
    if (now.points.some((point) => point.shown > 0)) assert.equal(now.axes, 1, `the axes are there before a point ${where}`);
    if (now.shippedRing > 0) assert.ok(now.points.every((point) => point.shown === 1), `every point is on show before one is taken ${where}`);
    if (now.shippedLine > 0) assert.equal(now.shippedRing, 1, where);
    if (now.points.some((point) => point.beaten > 0)) assert.equal(now.shippedLine, 1, where);
    for (const point of now.points) if (point.link > 0) assert.equal(point.beaten, 1, `a point is marked before it is joined to what beats it ${where}`);
    if (now.beatenLine > 0) assert.ok(now.points.filter((point) => !point.onFront).every((point) => point.link === 1), where);
    if (now.stairs > 0) assert.equal(now.beatenLine, 1, `the front is drawn after the beaten ones are named ${where}`);
    if (now.targetLine > 0) assert.equal(now.stairs, 1, where);
    if (now.ruleRing > 0) assert.equal(now.targetLine, 1, `the target is drawn before the choice ${where}`);
    if (now.ruleLine > 0) assert.equal(now.ruleRing, 1, where);
    if (now.totalsLine > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.totalsLine, 1, where);
    for (const point of now.points) if (point.onFront) assert.deepEqual([point.beaten, point.link], [0, 0], 'a point of the front is never marked as beaten');
  }
  const beaten = scene(beatOf('beaten').start + 4.4);
  assert.deepEqual([beaten.beatenLine, beaten.stairs], [1, 0], 'the beaten configurations have a step to themselves');
});

test('every point stands at its cost and accuracy, and the marks are those of the functions', () => {
  const end = scene(timeline.duration);
  assert.deepEqual(end.points.map((point) => [point.name, point.accuracy, point.cost]), CONFIGS.map((config) => [config.name, config.accuracy, config.cost]));
  assert.deepEqual(end.points.filter((point) => point.onFront).map((point) => point.name), namesOf(CONFIGS).filter((name) => FRONT.includes(name)));
  assert.deepEqual(end.points.filter((point) => !point.onFront).map((point) => [point.name, point.beatenBy]), [['medium-rag-8k', 'medium-rag'], ['large', 'medium-rag']]);
  const { ctx, written, circles } = recorder();
  drawScene(ctx, end);
  const dots = circles.filter((circle) => circle.kind === 'dot' && circle.radius === 4 && circle.y < 320);
  assert.deepEqual(dots.map((dot) => [dot.x, dot.y]), CONFIGS.map((config) => [xOf(config.cost), yOf(config.accuracy)]));
  assert.deepEqual(dots.map((dot) => dot.color), CONFIGS.map((config) => (FRONT.includes(config.name) ? '#e9edf6' : '#e2606c')), 'red for the two beaten ones only');
  const rings = circles.filter((circle) => circle.kind === 'ring' && circle.radius === 9);
  assert.deepEqual(rings.map((ringed) => [ringed.x, ringed.y, ringed.color]), [[xOf(6.1), yOf(86.4), '#f0b94b'], [xOf(1.9), yOf(86.0), '#62d98a']], 'an amber ring on what shipped, a green one on the choice of the rule');
  for (const config of CONFIGS) {
    const [dx, dy] = NAME_AT[config.name];
    const name = written.find((entry) => entry.text === config.name && entry.y < 320);
    assert.deepEqual([name.x, name.y], [xOf(config.cost) + dx, yOf(config.accuracy) + dy], `${config.name} stands by its point`);
  }
  const heights = FRONT.map((name) => yOf(CONFIGS.find((config) => config.name === name).accuracy));
  assert.deepEqual([...heights].sort((one, other) => other - one), heights, 'along the front the points rise');
  assert.ok(yOf(TARGET) > yOf(86.0) && yOf(TARGET) < yOf(84.0), 'the line of the target runs between medium-rag and large');
  assert.ok(CONFIGS.every((config) => xOf(config.cost) > 110 && xOf(config.cost) < 870 && yOf(config.accuracy) > 60 && yOf(config.accuracy) < 300));
});

test('the final scene holds the plot, the two choices, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.axes, end.shippedRing, end.stairs, end.targetLine, end.ruleRing, end.shippedLine, end.beatenLine, end.ruleLine, end.totalsLine, end.practiceLine], Array(10).fill(1));
  assert.ok(end.points.every((point) => point.shown === 1 && (point.onFront || (point.beaten === 1 && point.link === 1))));
  assert.deepEqual([end.front, end.shipped.name, end.rule.name, end.difference, end.target], [FRONT, 'large-rag', 'medium-rag', { points: 0.4, cost: 4.2 }, 85]);
  assert.deepEqual(end.practice, { front: ['small', 'small-rag', 'small-rag-8k', 'medium', 'medium-rag', 'large', 'large-rag'], back: ['large'] });
});

test('every sampled moment is consistent: eight points, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    assert.equal(now.points.length, 8);
    const values = [now.axes, now.shippedRing, now.stairs, now.targetLine, now.ruleRing, now.shippedLine, now.beatenLine, now.ruleLine, now.totalsLine, now.practiceLine,
      ...now.points.flatMap((point) => [point.shown, point.beaten, point.link])];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.ok(scene(0).points.every((point) => point.shown === 0));
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'arc', 'lineTo', 'stroke']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['accuracy', 'cost for a thousand requests', 'accurate enough: 85.0', '70', '85', '0.00', '6.00',
    'as shipped, the most accurate one: large-rag, 86.4 at 6.10',
    'medium-rag-8k and large are beaten on both counts by medium-rag: less accurate, and dearer',
    'the cheapest on the front with 85.0 or more: medium-rag, 86.0 at 1.90',
    '0.4 points less than what shipped, for 4.20 less a thousand requests',
    'practice: with the seconds counted, large is back, and 7 of 8 are on the front',
    'on the front', 'beaten on both counts', 'taken as shipped', 'taken with the rule']) assert.ok(texts.includes(text), text);
  for (const config of CONFIGS) assert.equal(texts.filter((text) => text === config.name).length, 1, `${config.name} is named once in the plot`);
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => { const out = motionRecorder(W, H); drawScene(out.ctx, scene(seconds)); return out; };
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const visible = (drawn) => drawn.texts.filter((item) => item.alpha > 0);
const span = (from, to) => { const out = []; for (let t = from; t <= to + 1e-9; t += 0.02) out.push(t); return out; };
const moments = (beat) => span(beat.start, beat.start + beat.duration - 1e-6);
const centerOf = (path) => [(path.box[0] + path.box[2]) / 2, (path.box[1] + path.box[3]) / 2];
const radiusOf = (path) => (path.box[2] - path.box[0]) / 2;
const inPlot = (path) => path.box[3] < 320;
const configNamed = (name) => CONFIGS.find((config) => config.name === name);

test('each point rises from the cost axis to its accuracy, at its own cost, the cheapest first', () => {
  assert.equal(new Set(CONFIGS.map((config) => config.cost)).size, CONFIGS.length, 'no two configurations cost the same, so a point is known by its cost');
  const firsts = {};
  for (const config of CONFIGS) {
    const heights = [];
    for (const t of moments(beatOf('intro'))) {
      const dot = drawnAt(t).paths.find((item) => item.kind === 'fill' && item.alpha > 0 && within(radiusOf(item), 4) && within(centerOf(item)[0], xOf(config.cost), 1e-6) && inPlot(item));
      if (dot) { heights.push(centerOf(dot)[1]); firsts[config.name] ??= t; }
    }
    rising(heights.map((y) => -y), config.name);
    assert.ok(distinct(heights) >= 5 && heights[0] > yOf(config.accuracy) + 0.5 * (PLOT_BOTTOM - yOf(config.accuracy)) && within(heights[heights.length - 1], yOf(config.accuracy)), `${config.name} is seen rising from near the axis to ${config.accuracy}`);
  }
  rising([...CONFIGS].sort((one, other) => one.cost - other.cost).map((config) => firsts[config.name]), 'the order the points rise in');
});

test('a line sweeps down from the top until it meets the most accurate point, then an amber ring closes in on that point', () => {
  const highest = Math.max(...CONFIGS.map((config) => config.accuracy));
  assert.equal(trace.shipped.accuracy, highest);
  const levels = [];
  const radii = [];
  let landed = Infinity;
  let ringed = Infinity;
  for (const t of moments(beatOf('shipped'))) {
    const drawn = drawnAt(t);
    const sweep = drawn.rects.filter((item) => item.color === COLOR.amber && item.h === 1 && item.alpha > 0);
    if (sweep.length) {
      assert.ok(sweep.length === 1 && within(sweep[0].x, PLOT_X) && within(sweep[0].x + sweep[0].w, PLOT_RIGHT), 'the sweep is one solid line across the plot, not dotted like the target');
      levels.push(sweep[0].y);
      if (within(sweep[0].y, yOf(highest))) landed = Math.min(landed, t);
    }
    const ring = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.amber && inPlot(item));
    if (ring) {
      assert.ok(within(centerOf(ring)[0], xOf(trace.shipped.cost)) && within(centerOf(ring)[1], yOf(trace.shipped.accuracy)), 'the ring is on what shipped');
      radii.push(radiusOf(ring));
      ringed = Math.min(ringed, t);
    }
  }
  rising(levels, 'the sweep');
  assert.ok(distinct(levels) >= 5 && within(levels[0], yOf(TOP), 1) && within(levels[levels.length - 1], yOf(highest)), 'the sweep is seen coming down from the top and stopping at the most accurate point');
  rising(radii.map((radius) => -radius), 'the amber ring');
  assert.ok(distinct(radii) >= 5 && within(radii[0], 9 + CLOSE_IN, 1) && within(radii[radii.length - 1], 9) && ringed >= landed, 'the amber ring closes in once the sweep has met the point');
});

test('a red line grows from each beaten point straight to the point that beats it', () => {
  for (const loser of CONFIGS.filter((config) => !FRONT.includes(config.name))) {
    const winner = configNamed(beatenBy(loser, CONFIGS).name);
    const [x0, y0, x1, y1] = [xOf(loser.cost), yOf(loser.accuracy), xOf(winner.cost), yOf(winner.accuracy)];
    const shares = [];
    for (const t of moments(beatOf('beaten'))) {
      for (const line of drawnAt(t).paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.red)) {
        const ends = [[line.box[0], line.box[1]], [line.box[2], line.box[3]], [line.box[0], line.box[3]], [line.box[2], line.box[1]]];
        if (!ends.some(([x, y]) => within(x, x0, 1e-6) && within(y, y0, 1e-6))) continue;
        const [ex, ey] = ends.find(([x, y]) => !(within(x, x0, 1e-6) && within(y, y0, 1e-6)) && within(Math.abs(x - x0), line.box[2] - line.box[0], 1e-6) && within(Math.abs(y - y0), line.box[3] - line.box[1], 1e-6)) ?? [x0, y0];
        const share = (ex - x0) / (x1 - x0);
        assert.ok(within(ey, y0 + (y1 - y0) * share, 1e-6), `the line from ${loser.name} points straight at ${winner.name}`);
        shares.push(share);
      }
    }
    rising(shares, `${loser.name}'s line`);
    assert.ok(distinct(shares) >= 5 && within(shares[shares.length - 1], 1), `${loser.name}'s line is seen growing all the way to ${winner.name}`);
  }
});

test('the front is drawn as steps from the cheapest point to the most accurate, and the target line runs across the plot', () => {
  const rights = [];
  for (const t of moments(beatOf('front'))) {
    const stairs = drawnAt(t).paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && inPlot(item));   // not the ring of the key
    if (stairs) { assert.ok(within(stairs.box[0], xOf(configNamed(FRONT[0]).cost)), 'the steps start at the cheapest point of the front'); rights.push(stairs.box[2]); }
  }
  rising(rights, 'the steps');
  assert.ok(distinct(rights) >= 5 && within(rights[rights.length - 1], xOf(configNamed(FRONT[FRONT.length - 1]).cost)), 'the steps are seen reaching the most accurate point');
  const reach = [];
  for (const t of moments(beatOf('target'))) {
    const dashes = drawnAt(t).rects.filter((item) => item.color === COLOR.green && item.h === 1 && within(item.y, yOf(TARGET)));
    if (dashes.length) reach.push(Math.max(...dashes.map((item) => item.x + item.w)));
  }
  rising(reach, 'the target line');
  assert.ok(distinct(reach) >= 5 && reach[reach.length - 1] >= PLOT_RIGHT - 5, 'the target line is seen running across the plot');
});

test('a walker follows the front from the cheapest point to the first one that is accurate enough, and a green ring closes in on it', () => {
  const first = FRONT.find((name) => configNamed(name).accuracy >= TARGET);
  assert.equal(first, trace.rule.name);
  const steps = FRONT.slice(0, FRONT.indexOf(first) + 1).map(configNamed);
  const corners = [[xOf(steps[0].cost), yOf(steps[0].accuracy)]];
  for (let place = 1; place < steps.length; place += 1) corners.push([xOf(steps[place].cost), yOf(steps[place - 1].accuracy)], [xOf(steps[place].cost), yOf(steps[place].accuracy)]);
  // How far along the steps a place lies, or null if it is not on them.
  const along = ([x, y]) => {
    let walked = 0;
    for (let place = 1; place < corners.length; place += 1) {
      const [[ax, ay], [bx, by]] = [corners[place - 1], corners[place]];
      const length = Math.hypot(bx - ax, by - ay);
      const onIt = ax === bx ? within(x, ax, 1e-6) && y <= Math.max(ay, by) + 1e-6 && y >= Math.min(ay, by) - 1e-6 : within(y, ay, 1e-6) && x <= Math.max(ax, bx) + 1e-6 && x >= Math.min(ax, bx) - 1e-6;
      if (onIt) return walked + Math.hypot(x - ax, y - ay);
      walked += length;
    }
    return null;
  };
  const total = along(corners[corners.length - 1]);
  const distances = [];
  const radii = [];
  let lastWalk = -Infinity;
  let ringed = Infinity;
  for (const t of moments(beatOf('target'))) {
    const drawn = drawnAt(t);
    const walker = drawn.paths.find((item) => item.kind === 'fill' && item.color === COLOR.green && within(radiusOf(item), 3));
    if (walker) {
      const distance = along(centerOf(walker));
      assert.notEqual(distance, null, `the walker stays on the front at ${t}`);
      distances.push(distance);
      lastWalk = t;
    }
    const ring = drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.green && inPlot(item) && within(item.box[2] - item.box[0], item.box[3] - item.box[1], 1e-6));   // a circle, not the steps
    if (ring) {
      assert.ok(within(centerOf(ring)[0], xOf(configNamed(first).cost)) && within(centerOf(ring)[1], yOf(configNamed(first).accuracy)), `the ring is on ${first}`);
      radii.push(radiusOf(ring));
      ringed = Math.min(ringed, t);
    }
  }
  rising(distances, 'the walker');
  assert.ok(distinct(distances) >= 10 && distances[0] < 0.1 * total && distances[distances.length - 1] > 0.9 * total, `the walker is seen going from ${FRONT[0]} to ${first}, and no further`);
  rising(radii.map((radius) => -radius), 'the green ring');
  assert.ok(distinct(radii) >= 5 && within(radii[radii.length - 1], 9) && ringed >= lastWalk, `the green ring closes in on ${first} once the walker is there`);
});

test('the lines at the bottom drop into place, each in its own step', () => {
  for (const [kind, prefix, rest] of [['shipped', 'as shipped, the most accurate one', 366], ['beaten', 'medium-rag-8k and large are beaten', 384],
    ['target', 'the cheapest on the front with', 402], ['totals', '0.4 points less than what shipped', 420], ['practice', 'practice: with the seconds counted', 438], ['target', 'accurate enough: 85.0', yOf(TARGET) - 6]]) {
    const ys = [];
    for (const t of moments(beatOf(kind))) { const item = visible(drawnAt(t)).find((each) => each.text.startsWith(prefix)); if (item) ys.push(item.y); }
    rising(ys, prefix);
    assert.ok(distinct(ys) >= 5 && within(ys[ys.length - 1], rest), `"${prefix}" drops into place`);
  }
});
