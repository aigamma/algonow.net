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
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further sets of eight configurations (alternate-inputs.json): a coding
// assistant that answers questions about a company's code, where base-index, the base model with an index of the code,
// beats base-think, which reasons step by step without reading the code, and xl, the large model on the question alone,
// and is also the cheapest that reaches 82.0; then a bank's assistant that sends each email to the team that handles
// it, where small-shots, a small model with examples in its prompt, beats the mid and the big model as they come, and
// the rule takes mid-tuned. Their traces (alternate-traces.json) are what the Python suite derives from the real
// functions. The tests below hold each to what the lesson's own configurations are held to, against what is worked out
// here apart from the model: every accuracy in whole tenths and every cost in whole hundredths, which configuration
// beats which, the front, the two choices and what the rule saves from those, and the captions and the texts of the
// figure written from them.
import { createHash } from 'node:crypto';
import { along, clamp01, ease, lerp, ramp } from '../src/viz/lessonMotion.js';
import { frame, micro } from './helpers/lesson-motion.mjs';
import { PREFIX, FIELDS, CONFIG_FIELDS, PRACTICE_FIELDS, CONFIGS as COUNT, BEATEN, CHAR, GAP, DOT, RING, STEP, LINE, AREA, ABOVE, BESIDE, LEFT, pictureOf }
  from '../scenarios/pareto-front-of-accuracy-and-cost/visuals/paretoFrontModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's configurations");
const FURTHER_LABELS = ['the coding assistant', 'the email assistant'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const KINDS = ['intro', 'shipped', 'beaten', 'front', 'target', 'totals', 'practice'];
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', GRID_COLOR = '#1d2638';
const GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b', RED_COLOR = '#e2606c';
const TITLE = 'eight configurations by cost and accuracy, and the ones that no other one beats';
const KEY_TEXTS = [['on the front', LEFT + 16], ['beaten on both counts', LEFT + 138], ['taken as shipped', LEFT + 336], ['taken with the rule', LEFT + 496]];
const LINE_KINDS = ['shipped', 'beaten', 'rule', 'totals', 'practice'];
const joined = (values) => (values.length < 2 ? values.join('') : `${values.slice(0, -1).join(', ')} and ${values.at(-1)}`);
const close = (one, other, tolerance = 1e-6) => Math.abs(one - other) <= tolerance;

// An accuracy or a cost as the whole number of tenths or hundredths its writing names: 86.4 is 864 tenths, and 1.9 is
// 190 hundredths. The limits hold each to one decimal or two, so its shortest writing has no more; and such a number is
// written back from its units with no rounding at all.
const unitsOf = (value, places) => { const [whole, part = ''] = String(value).split('.'); return Number(whole) * 10 ** places + Number(part.padEnd(places, '0')); };
const writtenWith = (units, places) => `${Math.floor(units / 10 ** places)}.${String(units % 10 ** places).padStart(places, '0')}`;
// Everything the figure shows of a set of configurations, worked out here apart from the model, in whole tenths and
// hundredths: which configuration beats which (no less accurate, no dearer, and better on one of the two), and of the
// ones that beat a configuration the cheapest; the front, cheapest first; what shipped, the first of the most accurate;
// the choice of the rule, the cheapest on the front that reaches the target; what it saves; and with the seconds of a
// reply counted as a third thing to be better or worse on, the front and the configurations back on it.
const workedOut = (input) => {
  const rows = input.configs.map(({ name, accuracy, cost }) => ({ name, accuracy: unitsOf(accuracy, 1), cost: unitsOf(cost, 2) }));
  const target = unitsOf(input.target, 1);
  const better = (one, other) => one.accuracy >= other.accuracy && one.cost <= other.cost && (one.accuracy > other.accuracy || one.cost < other.cost);
  const byCost = (one, other) => one.cost - other.cost || (one.name < other.name ? -1 : (one.name > other.name ? 1 : 0));
  const winnerOf = (row) => rows.filter((other) => better(other, row)).sort((one, other) => one.cost - other.cost || other.accuracy - one.accuracy)[0] ?? null;
  const winners = Object.fromEntries(rows.map((row) => [row.name, winnerOf(row)?.name ?? null]));
  const kept = rows.filter((row) => winners[row.name] === null).sort(byCost).map((row) => row.name);
  const highest = Math.max(...rows.map((row) => row.accuracy));
  const shipped = rows.find((row) => row.accuracy === highest);
  const rule = kept.map((name) => rows.find((row) => row.name === name)).find((row) => row.accuracy >= target) ?? null;
  const timed = input.practice.configs.map(({ name, accuracy, cost, seconds }) => ({ name, accuracy: unitsOf(accuracy, 1), cost: unitsOf(cost, 2), seconds }));
  const betterOnThree = (one, other) => one.accuracy >= other.accuracy && one.cost <= other.cost && one.seconds <= other.seconds
    && (one.accuracy > other.accuracy || one.cost < other.cost || one.seconds < other.seconds);
  const three = timed.filter((row) => !timed.some((other) => betterOnThree(other, row))).sort(byCost).map((row) => row.name);
  return {
    rows, target, winners, front: kept, shipped, rule, beaten: rows.filter((row) => winners[row.name] !== null).map((row) => row.name),
    saved: rule && { points: shipped.accuracy - rule.accuracy, cost: shipped.cost - rule.cost },
    practice: { front: three, back: three.filter((name) => !kept.includes(name)) },
  };
};
const rowOf = (w, name) => w.rows.find((row) => row.name === name);
const winnersOf = (w) => [...new Set(w.beaten.map((name) => w.winners[name]))];
const traceHolds = (built, input, label) => {
  const w = workedOut(input);
  const pick = (name) => { const config = input.configs.find((one) => one.name === name); return { name, accuracy: config.accuracy, cost: config.cost }; };
  assert.equal(built.target, input.target, label);
  assert.deepEqual(built.configs, input.configs.map((config) => ({ ...pick(config.name), onFront: w.winners[config.name] === null, beatenBy: w.winners[config.name] })),
    `${label}: each configuration, on the front or beaten by the cheapest one that beats it`);
  assert.deepEqual(built.front, w.front, `${label}: the front`);
  assert.deepEqual([built.shipped, built.rule], [pick(w.shipped.name), pick(w.rule.name)], `${label}: what shipped and the choice of the rule`);
  assert.deepEqual(built.difference, { points: w.saved.points / 10, cost: w.saved.cost / 100 }, `${label}: what the rule saves, from whole tenths and hundredths`);
  assert.deepEqual(built.practice, w.practice, `${label}: the practice`);
};

// Where each name stands beside its point, written here again: the lesson's own names where the published figure put
// them, and any other name centred 14 px above a point of the front, or 9 px to the right of a beaten point.
const PLACED = { small: [-9, 4, 'right'], 'small-rag': [-9, 4, 'right'], 'small-rag-8k': [9, 14, 'left'], medium: [9, 15, 'left'],
  'medium-rag': [0, -14, 'center'], 'medium-rag-8k': [9, 18, 'left'], large: [9, 4, 'left'], 'large-rag': [0, -14, 'center'] };
const placeOf = (name, onFront) => (Object.hasOwn(PLACED, name) ? PLACED[name] : (onFront ? [0, -14, 'center'] : [9, 4, 'left']));
// The plot, written here again: 115 px a dollar from 110 px, and 230 px for the 18 points from 70 at 300 px to 88.
const xAt = (hundredths) => 110 + (hundredths / 100) * 115;
const yAt = (tenths) => 300 - (tenths / 10 - 70) * (230 / 18);
const RIGHT_END = 110 + 6.6 * 115;
// A text of 10.5 px as the audits measure it: 6.3 px a character, from 8.19 px above its baseline to 2.31 below.
const boxAt = (text, x, y, align) => {
  const across = text.length * 6.3;
  const left = align === 'center' ? x - across / 2 : (align === 'right' ? x - across : x);
  return { text, left, right: left + across, top: y - 8.19, bottom: y + 2.31 };
};
// Two boxes closer than `by`: one widened by `by` on every side overlaps the other.
const nearer = (one, other, by) => one.left - by < other.right && other.left < one.right + by && one.top - by < other.bottom && other.top < one.bottom + by;
// A box and a circle closer than `by`: the nearest point of the box to the centre.
const nearCircle = (box, x, y, radius, by) => Math.hypot(x - Math.min(Math.max(x, box.left), box.right), y - Math.min(Math.max(y, box.top), box.bottom)) < radius + by;
// A segment and a box: they meet when the box's corners are not all strictly on one side of the segment's line and the
// segment's own box meets the box.
const meets = (box, [x0, y0], [x1, y1]) => {
  if (Math.max(x0, x1) < box.left || Math.min(x0, x1) > box.right || Math.max(y0, y1) < box.top || Math.min(y0, y1) > box.bottom) return false;
  const sides = [[box.left, box.top], [box.right, box.top], [box.left, box.bottom], [box.right, box.bottom]].map(([x, y]) => Math.sign((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0)));
  return !(sides.every((side) => side > 0) || sides.every((side) => side < 0));
};
const widened = (box, by) => ({ left: box.left - by, right: box.right + by, top: box.top - by, bottom: box.bottom + by });
// The finished picture, where it puts each text and mark, worked out here: the points, the names and the label of the
// target, the two rings, the steps of the front as rectangles 1.5 px wide, the red lines and the dashed line.
const pictureFor = (input, w) => {
  const points = w.rows.map((row) => ({ name: row.name, x: xAt(row.cost), y: yAt(row.accuracy), beaten: w.winners[row.name] !== null }));
  const point = Object.fromEntries(points.map((one) => [one.name, one]));
  const names = points.map((one) => { const [dx, dy, align] = placeOf(one.name, !one.beaten); return boxAt(one.name, one.x + dx, one.y + dy, align); });
  const label = boxAt(`accurate enough: ${writtenWith(w.target, 1)}`, 118, yAt(w.target) - 6, 'left');
  const rings = [point[w.shipped.name], point[w.rule.name]];
  const kept = w.front.map((name) => point[name]);
  const corners = [[kept[0].x, kept[0].y]];
  for (let place = 1; place < kept.length; place += 1) corners.push([kept[place].x, kept[place - 1].y], [kept[place].x, kept[place].y]);
  const steps = corners.slice(1).map((end, place) => widened({ left: Math.min(corners[place][0], end[0]), right: Math.max(corners[place][0], end[0]),
    top: Math.min(corners[place][1], end[1]), bottom: Math.max(corners[place][1], end[1]) }, 0.75));
  const lines = points.filter((one) => one.beaten).map((one) => [[one.x, one.y], [point[w.winners[one.name]].x, point[w.winners[one.name]].y]]);
  const dashes = { left: 110, right: RIGHT_END, top: yAt(w.target), bottom: yAt(w.target) + 1 };
  return { points, names, label, rings, steps, lines, dashes };
};
// What must hold for the figure to draw a set of configurations, each with what depends on it, worked out here from what
// workedOut finds and from the picture that gives; each asked once those before it hold.
const conditionsOf = (input, w) => {
  const { target, configs, practice } = input;
  const plain = (value, places) => typeof value === 'number' && new RegExp(`^\\d+(\\.\\d{1,${places}})?$`).test(String(value));
  const picture = () => pictureFor(input, w);
  const texts = () => [...picture().names, picture().label];
  const pairs = (list) => list.flatMap((one, place) => list.slice(place + 1).map((other) => [one, other]));
  return [
    ['exactly a target, the configurations and the practice', () => input !== null && typeof input === 'object' && !Array.isArray(input) && Object.keys(input).length === 3 && FIELDS.every((name) => Object.hasOwn(input, name))],
    ['a target from 70.0 to 88.0 written with one decimal, as the captions write it, its dashed line within the plot', () => plain(target, 1) && unitsOf(target, 1) >= 700 && unitsOf(target, 1) <= 880],
    ['eight configurations, as the title counts them', () => Array.isArray(configs) && configs.length === 8],
    ['each exactly a name, an accuracy and a cost', () => configs.every((config) => config !== null && typeof config === 'object' && !Array.isArray(config) && Object.keys(config).length === 3
      && CONFIG_FIELDS.every((name) => Object.hasOwn(config, name)))],
    ['names of 1 to 16 lowercase letters, digits and hyphens', () => configs.every((config) => typeof config.name === 'string' && /^[a-z0-9-]{1,16}$/.test(config.name))],
    ['each name once, as a point is found by its name', () => new Set(configs.map((config) => config.name)).size === 8],
    ['accuracies from 70.4 to 87.6 written with one decimal, each dot on the plot', () => configs.every((config) => plain(config.accuracy, 1) && unitsOf(config.accuracy, 1) >= 704 && unitsOf(config.accuracy, 1) <= 876)],
    ['costs from 0.04 to 6.56 written with two decimals, each dot on the plot', () => configs.every((config) => plain(config.cost, 2) && unitsOf(config.cost, 2) >= 4 && unitsOf(config.cost, 2) <= 656)],
    ['no two that cost the same, so that a point is known by its cost', () => new Set(configs.map((config) => unitsOf(config.cost, 2))).size === 8],
    ['a practice of exactly its configurations', () => practice !== null && typeof practice === 'object' && !Array.isArray(practice) && Object.keys(practice).length === 1 && Object.hasOwn(practice, 'configs')],
    ["the practice's configurations are the same eight, in order, each with the seconds of a reply above 0", () => Array.isArray(practice.configs) && practice.configs.length === 8
      && practice.configs.every((one, place) => one !== null && typeof one === 'object' && Object.keys(one).length === 4 && PRACTICE_FIELDS.every((name) => Object.hasOwn(one, name))
        && one.name === configs[place].name && one.accuracy === configs[place].accuracy && one.cost === configs[place].cost && typeof one.seconds === 'number' && Number.isFinite(one.seconds) && one.seconds > 0)],
    ['a configuration on the front reaches the target', () => w.rule !== null],
    ['two configurations beaten, as the captions name two', () => w.beaten.length === 2],
    ['one configuration beats both, as the caption says it is more accurate than either', () => winnersOf(w).length === 1],
    ['the one that beats them is more accurate than either', () => w.beaten.every((name) => rowOf(w, winnersOf(w)[0]).accuracy > rowOf(w, name).accuracy)],
    ['the cheapest on the front does not reach the target already, so the walker has a way to go', () => w.rule.name !== w.front[0]],
    ['the rule takes another configuration than what shipped, so the totals say what it saves', () => w.rule.name !== w.shipped.name],
    ['one configuration back on the front with the seconds counted, as the caption says', () => w.practice.back.length === 1],
    ['every name within the plot: from 104 to 872 px across, and above 306', () => picture().names.every((box) => box.left >= 104 && box.right <= 872 && box.bottom <= 306)],
    ['no two texts within 1 px', () => pairs(texts()).every(([one, other]) => !nearer(one, other, 1))],
    ['no text within 1 px of a dot', () => texts().every((box) => picture().points.every((one) => !nearCircle(box, one.x, one.y, 4, 1)))],
    ['no text within 1 px of a ring', () => texts().every((box) => picture().rings.every((one) => !nearCircle(box, one.x, one.y, 10, 1)))],
    ['no text within 1 px of the steps', () => texts().every((box) => picture().steps.every((step) => !nearer(box, step, 1)))],
    ['no text within 1 px of a red line', () => texts().every((box) => picture().lines.every(([from, to]) => !meets(widened(box, 1.5), from, to)))],
    ['no name within 1 px of the dashed line of the target', () => picture().names.every((box) => !nearer(box, picture().dashes, 1))],
    ['no two dots within 1 px', () => pairs(picture().points).every(([one, other]) => Math.hypot(one.x - other.x, one.y - other.y) >= 9)],
    ['no dot within 1 px of the ring on another', () => picture().points.every((one) => picture().rings.every((ring) => ring.name === one.name || Math.hypot(one.x - ring.x, one.y - ring.y) >= 15))],
    ['no beaten dot within 1 px of the steps', () => picture().points.filter((one) => one.beaten).every((one) => picture().steps.every((step) => !nearCircle(step, one.x, one.y, 4, 1)))],
  ];
};
const drawable = (input) => { const w = workedOut(input); return conditionsOf(input, w).every(([, holds]) => holds()); };
const claimsHold = (input, label) => {
  const w = workedOut(input);
  for (const [claim, holds] of conditionsOf(input, w)) assert.ok(holds(), `${label}: ${claim}`);
};
// A configuration as the captions and the lines write it: its name, its accuracy with one decimal and its cost with two.
const statedOf = (row) => `${row.name}, ${writtenWith(row.accuracy, 1)} at ${writtenWith(row.cost, 2)}`;
// The seven captions, written here from what is worked out.
const captionsFor = (input) => {
  const w = workedOut(input);
  return [
    `${w.rows.length} configurations of one assistant, each with its accuracy and its cost for a thousand requests.`,
    `The report that shipped listed them by accuracy, and the first one was taken: ${statedOf(w.shipped)}.`,
    `${joined(w.beaten)} are beaten on both counts: ${joined(winnersOf(w))} is more accurate than either, and costs less.`,
    `The other ${w.front.length} are the front. Along it, more money always buys more accuracy, and nothing off it is worth choosing.`,
    `The assistant needs ${writtenWith(w.target, 1)}. The cheapest configuration on the front that reaches it is ${statedOf(w.rule)}.`,
    `That is ${writtenWith(w.saved.points, 1)} points less than what shipped, for ${writtenWith(w.saved.cost, 2)} less a thousand requests.`,
    `Practice variation: count the seconds of a reply too. Then ${joined(w.practice.back)} is back on the front, and ${w.practice.front.length} of ${w.rows.length} are on it.`,
  ];
};
// The five lines at the foot, written here from what is worked out, each with where it rests and its colour.
const footOf = (input, w) => [
  [`as shipped, the most accurate one: ${statedOf(w.shipped)}`, 366, RED_COLOR],
  [`${w.beaten.join(' and ')} are beaten on both counts by ${winnersOf(w).join(' and ')}: less accurate, and dearer`, 384, RED_COLOR],
  [`the cheapest on the front with ${writtenWith(w.target, 1)} or more: ${statedOf(w.rule)}`, 402, GREEN_COLOR],
  [`${writtenWith(w.saved.points, 1)} points less than what shipped, for ${writtenWith(w.saved.cost, 2)} less a thousand requests`, 420, INK_COLOR],
  [`practice: with the seconds counted, ${w.practice.back.join(' and ')} is back, and ${w.practice.front.length} of ${w.rows.length} are on the front`, 438, AMBER_COLOR],
];
// Every text of the finished picture, written here from what is worked out: what it says, where it stands, its colour.
const finishedTextsFor = (replay) => {
  const { data: input } = replay;
  const w = workedOut(input);
  const out = [[TITLE, LEFT, 30, INK_COLOR]];
  for (const accuracy of [70, 75, 80, 85]) out.push([String(accuracy), 100, yAt(accuracy * 10) + 4, DIM_COLOR]);
  for (const cost of [0, 1, 2, 3, 4, 5, 6]) out.push([`${cost}.00`, xAt(cost * 100), 318, DIM_COLOR]);
  out.push(['accuracy', LEFT, 62, INK_COLOR], ['cost for a thousand requests', 110 + 3.3 * 115, 336, INK_COLOR], [`accurate enough: ${writtenWith(w.target, 1)}`, 118, yAt(w.target) - 6, GREEN_COLOR]);
  for (const row of w.rows) {
    const [dx, dy] = placeOf(row.name, w.winners[row.name] === null);
    out.push([row.name, xAt(row.cost) + dx, yAt(row.accuracy) + dy, w.winners[row.name] === null ? INK_COLOR : RED_COLOR]);
  }
  out.push(...footOf(input, w).map(([text, y, color]) => [text, LEFT, y, color]), ...KEY_TEXTS.map(([text, x]) => [text, x, 465, DIM_COLOR]));
  return out;
};
const away = (value) => 8 * (1 - ease(value));
// Every text of a moment, from its scene, in the order it is drawn: what it says, where, its colour, how solid, how it
// is aligned and its size. A name rises with its point from the cost axis, and the label of the target and each line at
// the foot drop into place from 8 px above.
const textsAt = (now, replay) => {
  const { data: input } = replay;
  const w = workedOut(input);
  const out = [];
  const say = (alpha, text, x, y, color, align = 'left', size = 10.5) => { if (alpha > 0) out.push([text, x, y, color, alpha, align, size]); };
  say(1, TITLE, LEFT, 30, INK_COLOR, 'left', 13);
  if (now.axes > 0) {
    for (const accuracy of [70, 75, 80, 85]) say(now.axes, String(accuracy), 100, yAt(accuracy * 10) + 4, DIM_COLOR, 'right');
    for (const cost of [0, 1, 2, 3, 4, 5, 6]) say(now.axes, `${cost}.00`, xAt(cost * 100), 318, DIM_COLOR, 'center');
    say(now.axes, 'accuracy', LEFT, 62, INK_COLOR);
    say(now.axes, 'cost for a thousand requests', 110 + 3.3 * 115, 336, INK_COLOR, 'center');
  }
  say(now.targetLine, `accurate enough: ${writtenWith(w.target, 1)}`, 118, yAt(w.target) - 6 - away(now.targetLine), GREEN_COLOR);
  now.points.forEach((point, place) => {
    const row = w.rows[place];
    if (point.shown <= 0) return;
    const [dx, dy, align] = placeOf(row.name, w.winners[row.name] === null);
    const y = lerp(300, yAt(row.accuracy), ease(point.shown));
    say(clamp01(point.shown * 2), row.name, xAt(row.cost) + dx, y + dy, point.beaten > 0 ? RED_COLOR : INK_COLOR, align);
  });
  footOf(input, w).forEach(([text, y, color], index) => {
    const alpha = [now.shippedLine, now.beatenLine, now.ruleLine, now.totalsLine, now.practiceLine][index];
    say(alpha, text, LEFT, y - away(alpha), color);
  });
  for (const [text, x] of KEY_TEXTS) say(1, text, x, 465, DIM_COLOR);
  return out;
};
// Every rectangle of a moment but the background, from its scene, in the order it is drawn: the grid growing from the
// left, the dashed line of the target running across in dashes of 5 px every 10, and the amber line sweeping down from
// the top to what shipped, fading once it is there.
const rectsAt = (now, replay) => {
  const w = workedOut(replay.data);
  const out = [];
  const rect = (alpha, x, y, wide, high, color) => out.push([micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  if (now.axes > 0) for (const accuracy of [70, 75, 80, 85]) rect(now.axes, 110, yAt(accuracy * 10), (RIGHT_END - 110) * ease(now.axes), 1, GRID_COLOR);
  if (now.targetLine > 0) {
    const reach = 110 + (RIGHT_END - 110) * ease(now.targetLine);
    for (let x = 110; x < reach; x += 10) rect(now.targetLine, x, yAt(w.target), Math.min(5, reach - x), 1, GREEN_COLOR);
  }
  if (now.sweep > 0 && now.sweepGone < 1) rect(1 - now.sweepGone, 110, lerp(yAt(880), yAt(w.shipped.accuracy), ease(now.sweep)), RIGHT_END - 110, 1, AMBER_COLOR);
  return out;
};
// The corners of the steps of the front from its cheapest point to the choice of the rule, where the walker goes.
const walkOf = (w) => {
  const kept = w.front.slice(0, w.front.indexOf(w.rule.name) + 1).map((name) => rowOf(w, name));
  const corners = [{ x: xAt(kept[0].cost), y: yAt(kept[0].accuracy) }];
  for (let place = 1; place < kept.length; place += 1) corners.push({ x: xAt(kept[place].cost), y: yAt(kept[place - 1].accuracy) }, { x: xAt(kept[place].cost), y: yAt(kept[place].accuracy) });
  return corners;
};
// Every path of a moment, in the order it is drawn, as the box of its points: the steps of the front, which grow to the
// right and then up from the cheapest point; each red line, growing from a beaten point to the one that beats it; the
// walker on the steps; each point rising from the cost axis, red once it is beaten; the amber and the green rings,
// closing in from 12 px out; and the marks of the key.
const pathsAt = (now, replay) => {
  const w = workedOut(replay.data);
  const out = [];
  const path = (kind, box, color, alpha) => out.push([kind, ...box.map(micro), color, micro(alpha)]);
  const boxOf = (points) => [Math.min(...points.map(([x]) => x)), Math.min(...points.map(([, y]) => y)), Math.max(...points.map(([x]) => x)), Math.max(...points.map(([, y]) => y))];
  const circle = (x, y, r) => [x - r, y - r, x + r, y + r];
  const spot = (name) => [xAt(rowOf(w, name).cost), yAt(rowOf(w, name).accuracy)];
  if (now.stairs > 0) {
    const kept = w.front.map(spot);
    const upTo = now.stairs * (kept.length - 1);
    const visited = [kept[0]];
    for (let place = 1; place < kept.length; place += 1) {
      const part = clamp01(upTo - (place - 1));
      if (part <= 0) break;
      const [[fromX, fromY], [toX, toY]] = [kept[place - 1], kept[place]];
      visited.push([fromX + (toX - fromX) * Math.min(1, part * 2), fromY]);
      if (part > 0.5) visited.push([toX, fromY + (toY - fromY) * (part - 0.5) * 2]);
    }
    path('stroke', boxOf(visited), GREEN_COLOR, 1);
  }
  now.points.forEach((point, place) => {
    const row = w.rows[place];
    if (point.link <= 0) return;
    const [[x0, y0], [x1, y1]] = [spot(row.name), spot(w.winners[row.name])];
    path('stroke', boxOf([[x0, y0], [lerp(x0, x1, ease(point.link)), lerp(y0, y1, ease(point.link))]]), RED_COLOR, 0.8);
  });
  if (now.walk > 0 && now.walk < 1) { const walker = along(walkOf(w), now.walk); path('fill', circle(walker.x, walker.y, 3), GREEN_COLOR, 1); }
  now.points.forEach((point, place) => {
    const row = w.rows[place];
    if (point.shown <= 0) return;
    path('fill', circle(xAt(row.cost), lerp(300, yAt(row.accuracy), ease(point.shown)), 4), point.beaten > 0 ? RED_COLOR : INK_COLOR, clamp01(point.shown * 2));
  });
  if (now.shippedRing > 0) path('stroke', circle(...spot(w.shipped.name), 9 + 12 * (1 - ease(now.shippedRing))), AMBER_COLOR, now.shippedRing);
  if (now.ruleRing > 0) path('stroke', circle(...spot(w.rule.name), 9 + 12 * (1 - ease(now.ruleRing))), GREEN_COLOR, now.ruleRing);
  path('fill', circle(LEFT + 5, 461, 4), INK_COLOR, 1);
  path('fill', circle(LEFT + 127, 461, 4), RED_COLOR, 1);
  path('stroke', circle(LEFT + 320, 461, 7), AMBER_COLOR, 1);
  path('stroke', circle(LEFT + 480, 461, 7), GREEN_COLOR, 1);
  return out;
};
const byTexts = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byTexts);
  const want = wanted.map((item) => [...item, 1]).sort(byTexts);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colours, how solid`);
  got.forEach(([text, x, y], index) => assert.ok(close(x, want[index][1]) && close(y, want[index][2]), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const drawnBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, x: item.x, y: item.y, left, right: left + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the moments given, every text, mark and ring keeps on the canvas, every text within 872 px, no two texts touch, and
// no text touches a dot or a mark. That holds where the figure rests, at the end of each step. In motion a name rises
// with its point from the cost axis, and the label of the target and each line at the foot drop into place; so at every
// moment only the texts that stand where the finished picture has them are held apart (settled).
const keepsApart = (replay, what, moments, { settled = false } = {}) => {
  const places = new Set(finishedTextsFor(replay).map(([text, x, y]) => `${text}|${micro(x)}|${micro(y)}`));
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(drawnBox);
    const marks = drawn.rects.filter((rect) => rect.color !== BG_COLOR && rect.color !== GRID_COLOR && rect.alpha > 0 && rect.w > 0 && rect.h > 0)
      .map((rect) => ({ what: `a mark at ${rect.x}, ${rect.y}`, left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h }));
    const paths = drawn.paths.filter((item) => item.alpha > 0).map((item) => ({ what: `a ${item.kind} at ${item.box[0]}, ${item.box[1]}`, kind: item.kind,
      left: item.box[0] - (item.kind === 'stroke' ? 1 : 0), right: item.box[2] + (item.kind === 'stroke' ? 1 : 0), top: item.box[1] - (item.kind === 'stroke' ? 1 : 0), bottom: item.box[3] + (item.kind === 'stroke' ? 1 : 0) }));
    for (const box of [...boxes, ...marks, ...paths]) if (!onCanvas(box)) assert.fail(`${what} at ${moment.toFixed(2)}: ${box.text ?? box.what} on the canvas`);
    for (const box of boxes) if (box.right > W - 28 + 1e-9) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" ends at ${box.right}, past ${W - 28}`);
    const held = settled ? boxes.filter((box) => places.has(`${box.text}|${micro(box.x)}|${micro(box.y)}`)) : boxes;
    held.forEach((one, index) => held.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    if (settled) continue;
    for (const box of boxes) for (const mark of marks) if (!clear(box, mark)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of ${mark.what}`);
    for (const box of boxes) {
      for (const dot of paths.filter((item) => item.kind === 'fill')) {
        if (nearCircle(box, (dot.left + dot.right) / 2, (dot.top + dot.bottom) / 2, (dot.right - dot.left) / 2, 0)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of ${dot.what}`);
      }
    }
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
      get: (target, name) => (name === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, name) ? state[name] : (...args) => { calls.push(`${String(name)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, name, value) => { state[name] = value; calls.push(`${String(name)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
// The order of the steps at every sampled moment, as the lesson's own configurations are held to it above: the points
// from the cheapest to the dearest once the axes are there, what shipped once every point is on show, the beaten ones,
// each marked before its red line grows, then the front, the target, the walker, the choice, and each line after the
// one above it; and at the end of each step what that step has shown.
const orderHolds = (replay) => {
  const { label, timeline: laid } = replay;
  for (let t = 0; t <= laid.duration + 1e-9; t += 0.05) {
    const now = replay.at(t);
    const where = `${label} at ${t.toFixed(2)}`;
    const byCost = [...now.points].sort((one, other) => one.cost - other.cost);
    for (let place = 1; place < byCost.length; place += 1) assert.ok(byCost[place - 1].shown >= byCost[place].shown, `the points appear from the cheapest to the dearest, ${where}`);
    if (now.points.some((point) => point.shown > 0)) assert.equal(now.axes, 1, `the axes are there before a point, ${where}`);
    if (now.sweep > 0) assert.ok(now.points.every((point) => point.shown === 1), `every point is on show before the sweep, ${where}`);
    if (now.shippedRing > 0) assert.ok(now.points.every((point) => point.shown === 1), `every point is on show before one is taken, ${where}`);
    if (now.shippedLine > 0) assert.equal(now.shippedRing, 1, where);
    if (now.points.some((point) => point.beaten > 0)) assert.equal(now.shippedLine, 1, where);
    for (const point of now.points) if (point.link > 0) assert.equal(point.beaten, 1, `a point is marked before it is joined to what beats it, ${where}`);
    if (now.beatenLine > 0) assert.ok(now.points.filter((point) => !point.onFront).every((point) => point.link === 1), where);
    if (now.stairs > 0) assert.equal(now.beatenLine, 1, `the front is drawn after the beaten ones are named, ${where}`);
    if (now.targetLine > 0) assert.equal(now.stairs, 1, where);
    if (now.walk > 0) assert.equal(now.targetLine, 1, `the target is drawn before the walker sets off, ${where}`);
    if (now.ruleRing > 0) assert.equal(now.walk, 1, `the walker is at the choice before its ring, ${where}`);
    if (now.ruleLine > 0) assert.equal(now.ruleRing, 1, where);
    if (now.totalsLine > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.totalsLine, 1, where);
    for (const point of now.points) if (point.onFront) assert.deepEqual([point.beaten, point.link], [0, 0], `a point of the front is never marked as beaten, ${where}`);
  }
  const beaten = replay.at(beatIn(replay, 'beaten').start + 4.4);
  assert.deepEqual([beaten.beatenLine, beaten.stairs], [1, 0], `${label}: the beaten configurations have a step to themselves`);
  const some = (values) => (values.every((value) => value === 1) ? 'all' : (values.every((value) => value === 0) ? 'none' : 'some'));
  assert.deepEqual(laid.beats.map((beat) => {
    const now = replay.at(beat.start + beat.duration - 1e-6);
    const beatenOnes = now.points.filter((point) => !point.onFront);
    return [some(now.points.map((point) => point.shown)), now.axes, now.sweepGone, now.shippedRing, now.shippedLine, some(beatenOnes.map((point) => point.beaten)),
      some(beatenOnes.map((point) => point.link)), now.beatenLine, now.stairs, now.targetLine, now.walk, now.ruleRing, now.ruleLine, now.totalsLine, now.practiceLine];
  }), [
    ['all', 1, 0, 0, 0, 'none', 'none', 0, 0, 0, 0, 0, 0, 0, 0],
    ['all', 1, 1, 1, 1, 'none', 'none', 0, 0, 0, 0, 0, 0, 0, 0],
    ['all', 1, 1, 1, 1, 'all', 'all', 1, 0, 0, 0, 0, 0, 0, 0],
    ['all', 1, 1, 1, 1, 'all', 'all', 1, 1, 0, 0, 0, 0, 0, 0],
    ['all', 1, 1, 1, 1, 'all', 'all', 1, 1, 1, 1, 1, 1, 0, 0],
    ['all', 1, 1, 1, 1, 'all', 'all', 1, 1, 1, 1, 1, 1, 1, 0],
    ['all', 1, 1, 1, 1, 'all', 'all', 1, 1, 1, 1, 1, 1, 1, 1],
  ], `${label}: what each step has shown at its end`);
};
// The frames of a step of a replay every 0.02 s.
const framesFor = (replay, kind) => { const beat = beatIn(replay, kind); const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnFor(replay, t)]); return out; };
// The motion, as the lesson's own figure is held to it above: each point rises from the cost axis to its accuracy, the
// cheapest first; a line sweeps down from the top until it meets the most accurate point, and an amber ring closes in on
// it; a red line grows from each beaten point straight to the one that beats it; the steps of the front grow from its
// cheapest point to its most accurate, and the dashed line of the target runs across the plot; a walker follows the
// steps to the first point that is accurate enough, and a green ring closes in on it; and the label of the target and
// each line at the foot drop into place in their own steps.
const motionHolds = (replay) => {
  const { label, data: input } = replay;
  const w = workedOut(input);
  const spot = (name) => [xAt(rowOf(w, name).cost), yAt(rowOf(w, name).accuracy)];
  let frames = framesFor(replay, 'intro');
  const firsts = {};
  for (const row of w.rows) {
    const heights = [];
    for (const [t, drawn] of frames) {
      const dot = drawn.paths.find((item) => item.kind === 'fill' && item.alpha > 0 && within(radiusOf(item), 4) && within(centerOf(item)[0], xAt(row.cost), 1e-6) && inPlot(item));
      if (dot) { heights.push(centerOf(dot)[1]); firsts[row.name] ??= t; }
    }
    rising(heights.map((y) => -y), `${label}: ${row.name}`);
    assert.ok(distinct(heights) >= 5 && heights[0] > yAt(row.accuracy) + 0.5 * (300 - yAt(row.accuracy)) && within(heights.at(-1), yAt(row.accuracy), 1e-6), `${label}: ${row.name} is seen rising from near the axis to its accuracy`);
  }
  rising([...w.rows].sort((one, other) => one.cost - other.cost).map((row) => firsts[row.name]), `${label}: the order the points rise in`);

  frames = framesFor(replay, 'shipped');
  const levels = [];
  const amber = [];
  let landed = Infinity;
  let ringed = Infinity;
  for (const [t, drawn] of frames) {
    const sweep = drawn.rects.filter((item) => item.color === AMBER_COLOR && item.h === 1 && item.alpha > 0);
    if (sweep.length) {
      assert.ok(sweep.length === 1 && within(sweep[0].x, 110) && within(sweep[0].x + sweep[0].w, RIGHT_END, 1e-6), `${label}: the sweep is one solid line across the plot`);
      levels.push(sweep[0].y);
      if (within(sweep[0].y, yAt(w.shipped.accuracy), 1e-6)) landed = Math.min(landed, t);
    }
    const ring = drawn.paths.find((item) => item.kind === 'stroke' && item.color === AMBER_COLOR && inPlot(item));
    if (ring) {
      assert.ok(within(centerOf(ring)[0], spot(w.shipped.name)[0], 1e-6) && within(centerOf(ring)[1], spot(w.shipped.name)[1], 1e-6), `${label}: the ring is on what shipped`);
      amber.push(radiusOf(ring));
      ringed = Math.min(ringed, t);
    }
  }
  rising(levels, `${label}: the sweep`);
  assert.ok(distinct(levels) >= 5 && within(levels[0], yAt(880), 1) && within(levels.at(-1), yAt(w.shipped.accuracy), 1e-6), `${label}: the sweep comes down from the top and stops at the most accurate point`);
  rising(amber.map((radius) => -radius), `${label}: the amber ring`);
  assert.ok(distinct(amber) >= 5 && within(amber[0], 21, 1) && within(amber.at(-1), 9, 1e-6) && ringed >= landed, `${label}: the amber ring closes in once the sweep has met the point`);

  frames = framesFor(replay, 'beaten');
  for (const name of w.beaten) {
    const [[x0, y0], [x1, y1]] = [spot(name), spot(w.winners[name])];
    const shares = [];
    for (const [, drawn] of frames) {
      for (const line of drawn.paths.filter((item) => item.kind === 'stroke' && item.color === RED_COLOR)) {
        const ends = [[line.box[0], line.box[1]], [line.box[2], line.box[3]], [line.box[0], line.box[3]], [line.box[2], line.box[1]]];
        if (!ends.some(([x, y]) => within(x, x0, 1e-6) && within(y, y0, 1e-6))) continue;
        const [ex, ey] = ends.find(([x, y]) => !(within(x, x0, 1e-6) && within(y, y0, 1e-6)) && within(Math.abs(x - x0), line.box[2] - line.box[0], 1e-6) && within(Math.abs(y - y0), line.box[3] - line.box[1], 1e-6)) ?? [x0, y0];
        const share = (ex - x0) / (x1 - x0);
        assert.ok(within(ey, y0 + (y1 - y0) * share, 1e-6), `${label}: the line from ${name} points straight at ${w.winners[name]}`);
        shares.push(share);
      }
    }
    rising(shares, `${label}: the line from ${name}`);
    assert.ok(distinct(shares) >= 5 && within(shares.at(-1), 1, 1e-9), `${label}: the line from ${name} is seen growing all the way to ${w.winners[name]}`);
  }

  frames = framesFor(replay, 'front');
  const rights = [];
  for (const [, drawn] of frames) {
    const stairs = drawn.paths.find((item) => item.kind === 'stroke' && item.color === GREEN_COLOR && inPlot(item));
    if (stairs) { assert.ok(within(stairs.box[0], spot(w.front[0])[0], 1e-6), `${label}: the steps start at the cheapest point of the front`); rights.push(stairs.box[2]); }
  }
  rising(rights, `${label}: the steps`);
  assert.ok(distinct(rights) >= 5 && within(rights.at(-1), spot(w.front.at(-1))[0], 1e-6), `${label}: the steps are seen reaching the most accurate point`);

  frames = framesFor(replay, 'target');
  const reach = [];
  const walked = [];
  const green = [];
  let lastWalk = -Infinity;
  let closing = Infinity;
  const corners = walkOf(w);
  const lengths = corners.slice(1).map((corner, place) => Math.hypot(corner.x - corners[place].x, corner.y - corners[place].y));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  // How far along the steps a place lies, or null if it is not on them.
  const alongOf = ([x, y]) => {
    let so = 0;
    for (let place = 1; place < corners.length; place += 1) {
      const [a, b] = [corners[place - 1], corners[place]];
      const onIt = a.x === b.x ? within(x, a.x, 1e-6) && y <= Math.max(a.y, b.y) + 1e-6 && y >= Math.min(a.y, b.y) - 1e-6 : within(y, a.y, 1e-6) && x <= Math.max(a.x, b.x) + 1e-6 && x >= Math.min(a.x, b.x) - 1e-6;
      if (onIt) return so + Math.hypot(x - a.x, y - a.y);
      so += lengths[place - 1];
    }
    return null;
  };
  for (const [t, drawn] of frames) {
    const dashes = drawn.rects.filter((item) => item.color === GREEN_COLOR && item.h === 1 && within(item.y, yAt(w.target), 1e-6));
    if (dashes.length) reach.push(Math.max(...dashes.map((item) => item.x + item.w)));
    const walker = drawn.paths.find((item) => item.kind === 'fill' && item.color === GREEN_COLOR && within(radiusOf(item), 3, 1e-6));
    if (walker) {
      const so = alongOf(centerOf(walker));
      assert.notEqual(so, null, `${label}: the walker stays on the front at ${t.toFixed(2)}`);
      walked.push(so);
      lastWalk = t;
    }
    const ring = drawn.paths.find((item) => item.kind === 'stroke' && item.color === GREEN_COLOR && inPlot(item) && within(item.box[2] - item.box[0], item.box[3] - item.box[1], 1e-6));
    if (ring) {
      assert.ok(within(centerOf(ring)[0], spot(w.rule.name)[0], 1e-6) && within(centerOf(ring)[1], spot(w.rule.name)[1], 1e-6), `${label}: the ring is on ${w.rule.name}`);
      green.push(radiusOf(ring));
      closing = Math.min(closing, t);
    }
  }
  rising(reach, `${label}: the dashed line`);
  assert.ok(distinct(reach) >= 5 && reach.at(-1) >= RIGHT_END - 5, `${label}: the dashed line of the target is seen running across the plot`);
  rising(walked, `${label}: the walker`);
  assert.ok(distinct(walked) >= 10 && walked[0] < 0.1 * total && walked.at(-1) > 0.9 * total, `${label}: the walker is seen going from ${w.front[0]} to ${w.rule.name}, and no further`);
  rising(green.map((radius) => -radius), `${label}: the green ring`);
  assert.ok(distinct(green) >= 5 && within(green.at(-1), 9, 1e-6) && closing >= lastWalk, `${label}: the green ring closes in on ${w.rule.name} once the walker is there`);

  const foot = footOf(input, w);
  for (const [kind, text, rest] of [['shipped', foot[0][0], 366], ['beaten', foot[1][0], 384], ['target', foot[2][0], 402], ['totals', foot[3][0], 420], ['practice', foot[4][0], 438],
    ['target', `accurate enough: ${writtenWith(w.target, 1)}`, yAt(w.target) - 6]]) {
    const ys = framesFor(replay, kind).map(([, drawn]) => drawn.texts.find((item) => item.text === text && item.alpha > 0)).filter(Boolean).map((item) => item.y);
    rising(ys, `${label}: "${text}"`);
    assert.ok(distinct(ys) >= 5 && within(ys[0], rest - 8, 1) && within(ys.at(-1), rest, 1e-9), `${label}: "${text}" drops into place`);
  }
};
// The pace of the figure, which no input changes, written out again from the published steps: the axes come in from
// 0.1 s into the first step in 0.4 s, and the points rise from half a second, 0.3 s apart in the order of their costs,
// each in 0.6 s; what shipped is swept down to from 0.1 s into its step in 0.4 s, the sweep fades at 1 s in 0.4 s, the
// amber ring closes at half a second and the line as shipped drops in at 1.4 s, each in half a second; the beaten points
// turn red at half a second in half a second, their red lines grow at 1.4 s in 0.8 s, and their line drops in at 2.6 s;
// the steps grow from half a second in 2 s; the dashed line runs across from 0.4 s in 0.6 s, the walker goes at 1 s in
// 0.9 s, the green ring closes as it arrives, at 1.9 s, and the line of the rule drops in at 2.4 s; and the totals and
// the practice lines drop in half a second into their steps.
const pacedOf = (replay, moment) => {
  const { timeline: laid, data: input } = replay;
  const w = workedOut(input);
  const t = Math.max(0, Math.min(moment, laid.duration));
  let index = laid.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (index < 0) index = laid.beats.length - 1;
  const local = t - laid.beats[index].start;
  const step = (name, from, duration) => { const at = KINDS.indexOf(name); return index > at ? 1 : (index === at ? ramp(local, from, duration) : 0); };
  const byCost = [...w.rows].sort((one, other) => one.cost - other.cost).map((row) => row.name);
  return {
    t, beatIndex: index, beat: KINDS[index], caption: captionsFor(input)[index], finished: t >= laid.duration,
    axes: step('intro', 0.1, 0.4), sweep: step('shipped', 0.1, 0.4), sweepGone: step('shipped', 1.0, 0.4), shippedRing: step('shipped', 0.5, 0.5), shippedLine: step('shipped', 1.4, 0.5),
    beatenLine: step('beaten', 2.6, 0.5), stairs: step('front', 0.5, 2.0), targetLine: step('target', 0.4, 0.6), walk: step('target', 1.0, 0.9), ruleRing: step('target', 1.9, 0.5),
    ruleLine: step('target', 2.4, 0.5), totalsLine: step('totals', 0.5, 0.5), practiceLine: step('practice', 0.5, 0.5),
    points: w.rows.map((row) => ({ name: row.name, shown: step('intro', 0.5 + byCost.indexOf(row.name) * 0.3, 0.6),
      beaten: w.winners[row.name] === null ? 0 : step('beaten', 0.5, 0.5), link: w.winners[row.name] === null ? 0 : step('beaten', 1.4, 0.8) })),
  };
};
const sceneValues = (now) => ({
  t: now.t, beatIndex: now.beatIndex, beat: now.beat, caption: now.caption, finished: now.finished,
  axes: now.axes, sweep: now.sweep, sweepGone: now.sweepGone, shippedRing: now.shippedRing, shippedLine: now.shippedLine, beatenLine: now.beatenLine, stairs: now.stairs,
  targetLine: now.targetLine, walk: now.walk, ruleRing: now.ruleRing, ruleLine: now.ruleLine, totalsLine: now.totalsLine, practiceLine: now.practiceLine,
  points: now.points.map(({ name, shown, beaten, link }) => ({ name, shown, beaten, link })),
});
const microAll = (value) => (Array.isArray(value) ? value.map(microAll) : (typeof value === 'number' ? micro(value)
  : (value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, microAll(inner)])) : value)));

const PUBLISHED = [
  "8 configurations of one assistant, each with its accuracy and its cost for a thousand requests.",
  "The report that shipped listed them by accuracy, and the first one was taken: large-rag, 86.4 at 6.10.",
  "medium-rag-8k and large are beaten on both counts: medium-rag is more accurate than either, and costs less.",
  "The other 6 are the front. Along it, more money always buys more accuracy, and nothing off it is worth choosing.",
  "The assistant needs 85.0. The cheapest configuration on the front that reaches it is medium-rag, 86.0 at 1.90.",
  "That is 0.4 points less than what shipped, for 4.20 less a thousand requests.",
  "Practice variation: count the seconds of a reply too. Then large is back on the front, and 7 of 8 are on it.",
];
const PUBLISHED_TEXTS = [
  ["eight configurations by cost and accuracy, and the ones that no other one beats",28,30,"#e9edf6"],
  ["70",100,304,"#9aa5bd"],
  ["75",100,240.11111111111111,"#9aa5bd"],
  ["80",100,176.22222222222223,"#9aa5bd"],
  ["85",100,112.33333333333331,"#9aa5bd"],
  ["0.00",110,318,"#9aa5bd"],
  ["1.00",225,318,"#9aa5bd"],
  ["2.00",340,318,"#9aa5bd"],
  ["3.00",455,318,"#9aa5bd"],
  ["4.00",570,318,"#9aa5bd"],
  ["5.00",685,318,"#9aa5bd"],
  ["6.00",800,318,"#9aa5bd"],
  ["accuracy",28,62,"#e9edf6"],
  ["cost for a thousand requests",489.5,336,"#e9edf6"],
  ["accurate enough: 85.0",118,102.33333333333331,"#62d98a"],
  ["small",147,291.22222222222223,"#e9edf6"],
  ["small-rag",164.25,195.38888888888889,"#e9edf6"],
  ["small-rag-8k",222.5,199,"#e9edf6"],
  ["medium",303,180.83333333333331,"#e9edf6"],
  ["medium-rag",328.5,81.55555555555554,"#e9edf6"],
  ["medium-rag-8k",418,119.94444444444443,"#e2606c"],
  ["large",717,125.11111111111109,"#e2606c"],
  ["large-rag",811.5,76.44444444444437,"#e9edf6"],
  ["as shipped, the most accurate one: large-rag, 86.4 at 6.10",28,366,"#e2606c"],
  ["medium-rag-8k and large are beaten on both counts by medium-rag: less accurate, and dearer",28,384,"#e2606c"],
  ["the cheapest on the front with 85.0 or more: medium-rag, 86.0 at 1.90",28,402,"#62d98a"],
  ["0.4 points less than what shipped, for 4.20 less a thousand requests",28,420,"#e9edf6"],
  ["practice: with the seconds counted, large is back, and 7 of 8 are on the front",28,438,"#f0b94b"],
  ["on the front",44,465,"#9aa5bd"],
  ["beaten on both counts",166,465,"#9aa5bd"],
  ["taken as shipped",364,465,"#9aa5bd"],
  ["taken with the rule",524,465,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '30651013f632b40aaa14091aa3ce38d7531e028b271dcb365bf0a87c7d0ba661';
const FURTHER_CAPTIONS = [
  [
    "8 configurations of one assistant, each with its accuracy and its cost for a thousand requests.",
    "The report that shipped listed them by accuracy, and the first one was taken: xl-index, 85.3 at 6.20.",
    "base-think and xl are beaten on both counts: base-index is more accurate than either, and costs less.",
    "The other 6 are the front. Along it, more money always buys more accuracy, and nothing off it is worth choosing.",
    "The assistant needs 82.0. The cheapest configuration on the front that reaches it is base-index, 83.1 at 1.70.",
    "That is 2.2 points less than what shipped, for 4.50 less a thousand requests.",
    "Practice variation: count the seconds of a reply too. Then xl is back on the front, and 7 of 8 are on it.",
  ],
  [
    "8 configurations of one assistant, each with its accuracy and its cost for a thousand requests.",
    "The report that shipped listed them by accuracy, and the first one was taken: big-tuned, 84.6 at 5.30.",
    "mid and big are beaten on both counts: small-shots is more accurate than either, and costs less.",
    "The other 6 are the front. Along it, more money always buys more accuracy, and nothing off it is worth choosing.",
    "The assistant needs 82.5. The cheapest configuration on the front that reaches it is mid-tuned, 83.0 at 2.60.",
    "That is 1.6 points less than what shipped, for 2.70 less a thousand requests.",
    "Practice variation: count the seconds of a reply too. Then mid is back on the front, and 7 of 8 are on it.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input, trace: built } = replay;
    assert.deepEqual(built, replay.stored, `${label}: the trace is the Python suite's`);
    traceHolds(built, input, label);
    assert.deepEqual(Object.keys(input), FIELDS, label);
    // The functions the figure runs, as the lesson runs them: the front is what no other configuration beats, found
    // again by walking the costs upward and in any order of the list; what shipped is the most accurate; the rule takes
    // the cheapest on the front that reaches the target; and with the seconds counted beatsOnThree keeps one more.
    const { configs, target, practice } = input;
    assert.deepEqual(namesOf(front(configs)), anotherWay(configs), `${label}: the front found another way`);
    assert.deepEqual(namesOf(front([...configs].reverse())), built.front, `${label}: the order of the list does not matter`);
    assert.deepEqual([bestShipped(configs).name, cheapestReaching(configs, target).name], [built.shipped.name, built.rule.name], label);
    assert.deepEqual(namesOf(front(practice.configs, beatsOnThree)), built.practice.front, label);
    for (const config of built.configs.filter((one) => !one.onFront)) {
      const winner = configs.find((one) => one.name === config.beatenBy);
      assert.ok(beats(winner, config) && !beats(config, winner), `${label}: ${winner.name} beats ${config.name}`);
      assert.ok(configs.every((one) => !(beats(one, config) && one.cost < winner.cost)), `${label}: nothing cheaper beats ${config.name}`);
      assert.deepEqual(beatenBy(config, configs), winner, label);
    }
    for (const config of built.configs.filter((one) => one.onFront)) assert.ok(configs.every((one) => !beats(one, config)), `${label}: nothing beats ${config.name}`);
    // With the seconds counted, one as accurate and as cheap but faster beats on three counts, where on two counts
    // neither beats the other.
    for (const config of practice.configs) {
      const faster = { ...config, seconds: config.seconds / 2 };
      assert.ok(beatsOnThree(faster, config) && !beatsOnThree(config, faster) && !beats(faster, config) && !beats(config, faster), `${label}: ${config.name}, faster`);
    }
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
  assert.deepEqual(NAME_AT, PLACED, "the lesson's own names stand where the published figure put them");
});

test("each further input is another set of configurations than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const beatenOf = (built) => built.configs.filter((config) => !config.onFront).map((config) => config.name).join(' ');
  const winnerOf = (built) => built.configs.find((config) => !config.onFront).beatenBy;
  const features = ({ trace: built }) => [built.configs[0].name, built.target, built.shipped.name, built.rule.name, beatenOf(built), winnerOf(built), built.practice.back.join(' '),
    built.difference.points, built.difference.cost];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The lesson's support assistant, where medium-rag beats two and is also the choice of the rule; the coding assistant,
  // where base-index beats two and is the choice; and the email assistant, where small-shots beats two and the rule
  // walks on past it, to mid-tuned.
  assert.deepEqual(replays.map(({ trace: built }) => [built.front.join(' '), `${beatenOf(built)} by ${winnerOf(built)}`, built.shipped.name, built.rule.name, winnerOf(built) === built.rule.name,
    built.difference.points, built.difference.cost, built.practice.back.join(' ')]), [
    ['small small-rag small-rag-8k medium medium-rag large-rag', 'medium-rag-8k large by medium-rag', 'large-rag', 'medium-rag', true, 0.4, 4.2, 'large'],
    ['mini mini-grep base-grep base-index xl-grep xl-index', 'base-think xl by base-index', 'xl-index', 'base-index', true, 2.2, 4.5, 'xl'],
    ['tiny tiny-shots small-shots small-tuned mid-tuned big-tuned', 'mid big by small-shots', 'big-tuned', 'mid-tuned', false, 1.6, 2.7, 'mid'],
  ]);
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], `${replay.label}: the captions, pinned`);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions, written from what is worked out`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}: no dashes`);
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), `${replay.label}: the published steps`);
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers], replay.label);
  });
  assert.deepEqual(captionsFor(data), PUBLISHED, "the lesson's own captions, written the same way");
});

test('each further input: the points come first, then what shipped, the beaten ones, the front, and the choice on it', () => {
  for (const replay of further()) orderHolds(replay);
});

test('each further input: every point stands at its cost and accuracy with its name beside it, and the marks are those the functions give', () => {
  assert.deepEqual([ABOVE, BESIDE], [[0, -14, 'center'], [9, 4, 'left']], 'any other name stands above a point of the front, or beside a beaten one');
  for (const replay of further()) {
    const { label, data: input } = replay;
    const w = workedOut(input);
    const end = replay.at(replay.timeline.duration);
    assert.deepEqual(end.points.map((point) => [point.name, point.accuracy, point.cost]), input.configs.map((config) => [config.name, config.accuracy, config.cost]), label);
    assert.deepEqual(end.points.filter((point) => !point.onFront).map((point) => [point.name, point.beatenBy]), w.beaten.map((name) => [name, w.winners[name]]), label);
    const { ctx, written, circles } = recorder();
    drawScene(ctx, end);
    const dots = circles.filter((circle) => circle.kind === 'dot' && circle.radius === 4 && circle.y < 320);
    assert.deepEqual(dots.map((dot) => [micro(dot.x), micro(dot.y), dot.color]), w.rows.map((row) => [micro(xAt(row.cost)), micro(yAt(row.accuracy)), w.winners[row.name] === null ? INK_COLOR : RED_COLOR]),
      `${label}: a dot at each configuration's cost and accuracy, red for the two beaten ones only`);
    const rings = circles.filter((circle) => circle.kind === 'ring' && circle.radius === 9);
    assert.deepEqual(rings.map((ringed) => [micro(ringed.x), micro(ringed.y), ringed.color]), [[micro(xAt(w.shipped.cost)), micro(yAt(w.shipped.accuracy)), AMBER_COLOR],
      [micro(xAt(w.rule.cost)), micro(yAt(w.rule.accuracy)), GREEN_COLOR]], `${label}: an amber ring on what shipped, a green one on the choice of the rule`);
    for (const row of w.rows) {
      const [dx, dy] = placeOf(row.name, w.winners[row.name] === null);
      const name = written.find((entry) => entry.text === row.name && entry.y < 320);
      assert.deepEqual([micro(name.x), micro(name.y)], [micro(xAt(row.cost) + dx), micro(yAt(row.accuracy) + dy)], `${label}: ${row.name} stands by its point`);
    }
    const heights = w.front.map((name) => yAt(rowOf(w, name).accuracy));
    assert.deepEqual([...heights].sort((one, other) => other - one), heights, `${label}: along the front the points rise`);
    const before = rowOf(w, w.front[w.front.indexOf(w.rule.name) - 1]);
    assert.ok(before.accuracy < w.target && w.rule.accuracy >= w.target, `${label}: the dashed line runs between ${w.rule.name} and the point before it on the front`);
    // The limits measure the picture that is drawn: the model's own picture of the trace, which its limits read, is the
    // one worked out here, box by box and mark by mark.
    const seen = pictureOf(replay.trace);
    const want = pictureFor(input, w);
    const boxOf = (box) => [box.left, box.right, box.top, box.bottom].map(micro);
    assert.deepEqual(seen.points.map((point) => [point.name, micro(point.x), micro(point.y), !point.onFront]), want.points.map((point) => [point.name, micro(point.x), micro(point.y), point.beaten]), `${label}: the points`);
    assert.deepEqual(seen.names.map(boxOf), want.names.map(boxOf), `${label}: the box of each name`);
    assert.deepEqual(boxOf(seen.label), boxOf(want.label), `${label}: the box of the label of the target`);
    assert.deepEqual(seen.rings.map((ringed) => [micro(ringed.x), micro(ringed.y)]), want.rings.map((ringed) => [micro(ringed.x), micro(ringed.y)]), `${label}: the rings`);
    assert.deepEqual(seen.steps.map(boxOf), want.steps.map(boxOf), `${label}: the steps`);
    assert.deepEqual(seen.lines.map((line) => [line.from.x, line.from.y, line.to.x, line.to.y].map(micro)), want.lines.map(([[x0, y0], [x1, y1]]) => [x0, y0, x1, y1].map(micro)), `${label}: the red lines`);
    assert.deepEqual(boxOf(seen.dashes), boxOf(want.dashes), `${label}: the dashed line`);
  }
});

test('each further input: the final scene holds the plot, the two choices, and the practice line', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const w = workedOut(input);
    const end = replay.at(replay.timeline.duration);
    assert.equal(end.finished, true, label);
    assert.deepEqual([end.axes, end.sweepGone, end.shippedRing, end.stairs, end.targetLine, end.walk, end.ruleRing, end.shippedLine, end.beatenLine, end.ruleLine, end.totalsLine, end.practiceLine],
      Array(12).fill(1), label);
    assert.ok(end.points.every((point) => point.shown === 1 && (point.onFront ? point.beaten === 0 && point.link === 0 : point.beaten === 1 && point.link === 1)), label);
    assert.deepEqual([end.front, end.shipped.name, end.rule.name, end.difference, end.target, end.practice],
      [w.front, w.shipped.name, w.rule.name, { points: w.saved.points / 10, cost: w.saved.cost / 100 }, input.target, w.practice], label);
    const lines = drawnFor(replay, replay.timeline.duration).texts.filter((item) => [366, 384, 402, 420, 438].includes(item.y)).map((item) => item.text);
    assert.deepEqual(lines, footOf(input, w).map(([text]) => text), `${label}: the lines at the foot`);
  }
});

test('each further input: every sampled moment is consistent, eight points, values in range, and steps that only add', () => {
  for (const replay of further()) {
    let before = null;
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const now = replay.at(t);
      assert.ok(now.caption.length > 20, replay.label);
      assert.equal(now.points.length, 8, replay.label);
      const values = [now.axes, now.sweep, now.sweepGone, now.shippedRing, now.shippedLine, now.beatenLine, now.stairs, now.targetLine, now.walk, now.ruleRing, now.ruleLine, now.totalsLine,
        now.practiceLine, ...now.points.flatMap((point) => [point.shown, point.beaten, point.link])];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${replay.label} at ${t.toFixed(2)}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${replay.label}: nothing is taken back at ${t.toFixed(2)}`));
      before = values;
    }
    assert.ok(replay.at(0).points.every((point) => point.shown === 0), replay.label);
    // A moment before the start is the start, and one past the end is the end, as the player asks for both.
    assert.deepEqual(microAll(sceneValues(replay.at(-2))), microAll(sceneValues(replay.at(0))), `${replay.label}: before the start`);
    assert.deepEqual(microAll(sceneValues(replay.at(replay.timeline.duration + 7))), microAll(sceneValues(replay.at(replay.timeline.duration))), `${replay.label}: past the end`);
  }
});

test('each further input: the points rise, the sweep meets what shipped, the red lines grow to what beats them, the steps and the target run across, the walker stops at the choice, and the lines drop in', () => {
  for (const replay of further()) motionHolds(replay);
});

test("each further input moves at the lesson's pace: every point, line, ring and step as far at every moment as the published steps put it", () => {
  for (const replay of [lessonReplay, ...further()]) {
    // Every 0.05 s, and the very start of each step, where a moment belongs to the step that begins there.
    const moments = [...Array.from({ length: Math.floor(replay.timeline.duration / 0.05 + 1e-9) + 1 }, (_, step) => step * 0.05),
      ...replay.timeline.beats.map((beat) => beat.start), replay.timeline.duration];
    for (const t of moments) assert.deepEqual(microAll(sceneValues(replay.at(t))), microAll(pacedOf(replay, t)), `${replay.label} at ${t.toFixed(2)}`);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, aligned and sized as the lesson writes it', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t).texts.map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha), item.align, fontSize(item.font)]);
      const wanted = textsAt(replay.at(t), replay).map(([text, x, y, color, alpha, align, size]) => [text, micro(x), micro(y), color, micro(alpha), align, size]);
      assert.deepEqual(drawn, wanted, `${replay.label} at ${t.toFixed(2)}`);
    }
  }
});

test('each further input: every dot, ring, line and mark stands where its part of the picture is, as far on show and as solid', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t);
      const now = replay.at(t);
      const where = `${replay.label} at ${t.toFixed(2)}`;
      assert.deepEqual(drawn.rects[0], { x: 0, y: 0, w: W, h: H, color: BG_COLOR, alpha: 1 }, `${where}: the background first`);
      assert.deepEqual(drawn.rects.slice(1).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]), rectsAt(now, replay), `${where}: the rectangles`);
      assert.deepEqual(drawn.paths.map((item) => [item.kind, ...item.box.map(micro), item.color, micro(item.alpha)]), pathsAt(now, replay), `${where}: the dots, the lines and the rings`);
      assert.deepEqual(drawn.strokes, [], `${where}: no outlines`);
    }
  }
});

test('each further input ends on the picture its configurations give, text by text, and keeps every text and mark on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay), replay.label);
    keepsApart(replay, replay.label, everyTenth(replay), { settled: true });
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
    assert.ok(drawnFor(replay, replay.timeline.duration).texts.every((item) => /^[\x20-\x7e]*$/.test(item.text)), `${replay.label}: plain letters and digits only`);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// configurations, the coding assistant's or the email assistant's with changes, a path and a value each (GONE takes
// the name away), or a whole input. Each is drawn (key null), or refused at the first limit it breaks, with the
// reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input without its target", "base": "lesson", "changes": [[["target"], "@gone@"]], "key": "fields"},
  {"name": "an input without its practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "fields"},
  {"name": "an input with a further field", "base": "lesson", "changes": [[["seed"], 1]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 85, "key": "fields"},
  {"name": "an input without its practice and with a target of text, refused at the fields first", "base": "lesson", "changes": [[["practice"], "@gone@"], [["target"], "85.0"]], "key": "fields"},
  {"name": "an input with a seed in place of its practice", "base": "lesson", "changes": [[["practice"], "@gone@"], [["seed"], 1]], "key": "fields"},
  {"name": "a target of 85.05", "base": "lesson", "changes": [[["target"], 85.05]], "key": "target"},
  {"name": "a target of the double after 85.0", "base": "lesson", "changes": [[["target"], 85.00000000000001]], "key": "target"},
  {"name": "a target of text", "base": "lesson", "changes": [[["target"], "85.0"]], "key": "target"},
  {"name": "a target of true", "base": "lesson", "changes": [[["target"], true]], "key": "target"},
  {"name": "a target of null", "base": "lesson", "changes": [[["target"], null]], "key": "target"},
  {"name": "a target too large for a double", "base": "lesson", "changes": [[["target"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "target"},
  {"name": "a target of 69.9", "base": "lesson", "changes": [[["target"], 69.9]], "key": "target"},
  {"name": "a target of 88.1", "base": "lesson", "changes": [[["target"], 88.1]], "key": "target"},
  {"name": "a target of 70.0, which the cheapest on the front reaches", "base": "lesson", "changes": [[["target"], 70.0]], "key": "walk"},
  {"name": "a target of 88.0, which no configuration reaches", "base": "lesson", "changes": [[["target"], 88.0]], "key": "reach"},
  {"name": "a target of 85, a whole number", "base": "lesson", "changes": [[["target"], 85]], "key": null},
  {"name": "a target of 80.2, which medium reaches first", "base": "lesson", "changes": [[["target"], 80.2]], "key": null},
  {"name": "a target of 83.4, which medium-rag reaches first all the same", "base": "lesson", "changes": [[["target"], 83.4]], "key": null},
  {"name": "a target of 83.5 for the coding assistant, which xl-grep reaches first", "base": "code", "changes": [[["target"], 83.5]], "key": null},
  {"name": "a target of 82.3 for the email assistant, which mid-tuned reaches first all the same", "base": "mail", "changes": [[["target"], 82.3]], "key": null},
  {"name": "a target of 90 with seven configurations, refused at the target first", "base": "lesson", "changes": [[["target"], 90], [["configs"], [{"name": "small", "accuracy": 71.0, "cost": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6}, {"name": "large", "accuracy": 84.0, "cost": 5.2}]]], "key": "target"},
  {"name": "configurations that are a record", "base": "lesson", "changes": [[["configs"], {"small": {"accuracy": 71.0, "cost": 0.4}}]], "key": "configs"},
  {"name": "configurations that are null", "base": "lesson", "changes": [[["configs"], null]], "key": "configs"},
  {"name": "seven configurations", "base": "lesson", "changes": [[["configs"], [{"name": "small", "accuracy": 71.0, "cost": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6}, {"name": "large", "accuracy": 84.0, "cost": 5.2}]]], "key": "configs"},
  {"name": "nine configurations", "base": "lesson", "changes": [[["configs"], [{"name": "small", "accuracy": 71.0, "cost": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6}, {"name": "large", "accuracy": 84.0, "cost": 5.2}, {"name": "large-rag", "accuracy": 86.4, "cost": 6.1}, {"name": "huge", "accuracy": 86.5, "cost": 6.4}]]], "key": "configs"},
  {"name": "no configurations", "base": "lesson", "changes": [[["configs"], []]], "key": "configs"},
  {"name": "seven configurations, one without its cost, refused at the count first", "base": "lesson", "changes": [[["configs"], [{"name": "small", "accuracy": 71.0, "cost": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6}, {"name": "large", "accuracy": 84.0}]]], "key": "configs"},
  {"name": "a configuration without its cost", "base": "lesson", "changes": [[["configs", 2, "cost"], "@gone@"]], "key": "config"},
  {"name": "a configuration with its seconds", "base": "lesson", "changes": [[["configs", 2, "seconds"], 0.9]], "key": "config"},
  {"name": "a configuration that is a list", "base": "lesson", "changes": [[["configs", 2], ["small-rag-8k", 79.0, 0.9]]], "key": "config"},
  {"name": "a configuration that is null", "base": "lesson", "changes": [[["configs", 2], null]], "key": "config"},
  {"name": "a configuration without its cost, and a name with a capital, refused at the configuration first", "base": "lesson", "changes": [[["configs", 2, "cost"], "@gone@"], [["configs", 0, "name"], "Small"]], "key": "config"},
  {"name": "the first configuration with its seconds", "base": "lesson", "changes": [[["configs", 0, "seconds"], 0.4]], "key": "config"},
  {"name": "a configuration with a price in place of its cost", "base": "lesson", "changes": [[["configs", 2, "cost"], "@gone@"], [["configs", 2, "price"], 0.9]], "key": "config"},
  {"name": "a name with a capital", "base": "lesson", "changes": [[["configs", 0, "name"], "Small"]], "key": "names"},
  {"name": "a name of 17 characters", "base": "lesson", "changes": [[["configs", 0, "name"], "small-model-plain"]], "key": "names"},
  {"name": "an empty name", "base": "lesson", "changes": [[["configs", 0, "name"], ""]], "key": "names"},
  {"name": "a name with a space", "base": "lesson", "changes": [[["configs", 0, "name"], "small rag"]], "key": "names"},
  {"name": "a name with an underscore", "base": "lesson", "changes": [[["configs", 0, "name"], "small_rag"]], "key": "names"},
  {"name": "a name with an accent", "base": "lesson", "changes": [[["configs", 0, "name"], "petit-é"]], "key": "names"},
  {"name": "a name with a dot", "base": "lesson", "changes": [[["configs", 0, "name"], "small.v2"]], "key": "names"},
  {"name": "a name that is a number", "base": "lesson", "changes": [[["configs", 0, "name"], 7]], "key": "names"},
  {"name": "a name that is null", "base": "lesson", "changes": [[["configs", 0, "name"], null]], "key": "names"},
  {"name": "a name of __proto__", "base": "lesson", "changes": [[["configs", 6, "name"], "__proto__"]], "key": "names"},
  {"name": "a name with a capital, and two named small, refused at the names first", "base": "lesson", "changes": [[["configs", 1, "name"], "small"], [["configs", 2, "name"], "Small"]], "key": "names"},
  {"name": "two named small", "base": "lesson", "changes": [[["configs", 1, "name"], "small"]], "key": "twice"},
  {"name": "two named small, and an accuracy of 71.05, refused at the twice first", "base": "lesson", "changes": [[["configs", 1, "name"], "small"], [["configs", 2, "accuracy"], 71.05]], "key": "twice"},
  {"name": "large named with 16 characters", "base": "lesson", "changes": [[["configs", 6, "name"], "large-no-context"], [["practice", "configs", 6, "name"], "large-no-context"]], "key": null},
  {"name": "large named constructor", "base": "lesson", "changes": [[["configs", 6, "name"], "constructor"], [["practice", "configs", 6, "name"], "constructor"]], "key": null},
  {"name": "large named 8k, digits and a letter", "base": "lesson", "changes": [[["configs", 6, "name"], "8k"], [["practice", "configs", 6, "name"], "8k"]], "key": null},
  {"name": "large named x, one character", "base": "lesson", "changes": [[["configs", 6, "name"], "x"], [["practice", "configs", 6, "name"], "x"]], "key": null},
  {"name": "large named -, a hyphen alone", "base": "lesson", "changes": [[["configs", 6, "name"], "-"], [["practice", "configs", 6, "name"], "-"]], "key": null},
  {"name": "an accuracy of 71.05", "base": "lesson", "changes": [[["configs", 0, "accuracy"], 71.05]], "key": "accuracy"},
  {"name": "an accuracy of the double after 71.0", "base": "lesson", "changes": [[["configs", 0, "accuracy"], 71.00000000000001]], "key": "accuracy"},
  {"name": "an accuracy of text", "base": "lesson", "changes": [[["configs", 0, "accuracy"], "71.0"]], "key": "accuracy"},
  {"name": "an accuracy of true", "base": "lesson", "changes": [[["configs", 0, "accuracy"], true]], "key": "accuracy"},
  {"name": "an accuracy too large for a double", "base": "lesson", "changes": [[["configs", 0, "accuracy"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "accuracy"},
  {"name": "an accuracy of 70.3, whose point would reach below the plot", "base": "lesson", "changes": [[["configs", 0, "accuracy"], 70.3]], "key": "accuracy"},
  {"name": "an accuracy of 87.7, whose point would reach above the plot", "base": "lesson", "changes": [[["configs", 7, "accuracy"], 87.7]], "key": "accuracy"},
  {"name": "an accuracy of 70.4 for small", "base": "lesson", "changes": [[["configs", 0, "accuracy"], 70.4], [["practice", "configs", 0, "accuracy"], 70.4]], "key": null},
  {"name": "an accuracy of 87.6 for large-rag", "base": "lesson", "changes": [[["configs", 7, "accuracy"], 87.6], [["practice", "configs", 7, "accuracy"], 87.6]], "key": null},
  {"name": "an accuracy of 85, a whole number, for medium-rag-8k", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 85], [["practice", "configs", 5, "accuracy"], 85]], "key": null},
  {"name": "an accuracy of 71.05, and a cost of 0.555, refused at the accuracy first", "base": "lesson", "changes": [[["configs", 0, "accuracy"], 71.05], [["configs", 1, "cost"], 0.555]], "key": "accuracy"},
  {"name": "a cost of 0.555", "base": "lesson", "changes": [[["configs", 0, "cost"], 0.555]], "key": "cost"},
  {"name": "a cost of text", "base": "lesson", "changes": [[["configs", 0, "cost"], "0.40"]], "key": "cost"},
  {"name": "a cost of null", "base": "lesson", "changes": [[["configs", 0, "cost"], null]], "key": "cost"},
  {"name": "a cost too large for a double", "base": "lesson", "changes": [[["configs", 0, "cost"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "cost"},
  {"name": "a cost of 0", "base": "lesson", "changes": [[["configs", 0, "cost"], 0]], "key": "cost"},
  {"name": "a cost of 0.03, whose point would reach left of the plot", "base": "lesson", "changes": [[["configs", 0, "cost"], 0.03]], "key": "cost"},
  {"name": "a cost of 6.57, whose point would reach right of the plot", "base": "lesson", "changes": [[["configs", 7, "cost"], 6.57]], "key": "cost"},
  {"name": "a cost of 0.04 for mini, named min", "base": "code", "changes": [[["configs", 0, "cost"], 0.04], [["practice", "configs", 0, "cost"], 0.04], [["configs", 0, "name"], "min"], [["practice", "configs", 0, "name"], "min"]], "key": null},
  {"name": "a cost of 6.56 for xl-index, named xi", "base": "code", "changes": [[["configs", 7, "cost"], 6.56], [["practice", "configs", 7, "cost"], 6.56], [["configs", 7, "name"], "xi"], [["practice", "configs", 7, "name"], "xi"]], "key": null},
  {"name": "a cost of 0.555, and two that cost 1.90, refused at the cost first", "base": "lesson", "changes": [[["configs", 0, "cost"], 0.555], [["configs", 5, "cost"], 1.9]], "key": "cost"},
  {"name": "two that cost 1.90", "base": "lesson", "changes": [[["configs", 5, "cost"], 1.9]], "key": "costs"},
  {"name": "two that cost 0.4, one written 0.40", "base": "lesson", "changes": [[["configs", 1, "cost"], 0.4]], "key": "costs"},
  {"name": "two that cost 1.90, and no practice, refused at the costs first", "base": "lesson", "changes": [[["configs", 5, "cost"], 1.9], [["practice"], "@gone@"]], "key": "fields"},
  {"name": "two that cost 1.90, and a practice of null, refused at the costs first", "base": "lesson", "changes": [[["configs", 5, "cost"], 1.9], [["practice"], null]], "key": "costs"},
  {"name": "a practice of null", "base": "lesson", "changes": [[["practice"], null]], "key": "practice"},
  {"name": "a practice that is a list", "base": "lesson", "changes": [[["practice"], [{"name": "small", "accuracy": 71.0, "cost": 0.4, "seconds": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55, "seconds": 0.6}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9, "seconds": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6, "seconds": 0.7}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9, "seconds": 1.0}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6, "seconds": 1.5}, {"name": "large", "accuracy": 84.0, "cost": 5.2, "seconds": 0.8}, {"name": "large-rag", "accuracy": 86.4, "cost": 6.1, "seconds": 1.2}]]], "key": "practice"},
  {"name": "a practice without its configurations", "base": "lesson", "changes": [[["practice", "configs"], "@gone@"]], "key": "practice"},
  {"name": "a practice with a further field", "base": "lesson", "changes": [[["practice", "seed"], 1]], "key": "practice"},
  {"name": "a practice with a further field and seven configurations, refused at the practice first", "base": "lesson", "changes": [[["practice", "seed"], 1], [["practice", "configs"], [{"name": "small", "accuracy": 71.0, "cost": 0.4, "seconds": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55, "seconds": 0.6}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9, "seconds": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6, "seconds": 0.7}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9, "seconds": 1.0}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6, "seconds": 1.5}, {"name": "large", "accuracy": 84.0, "cost": 5.2, "seconds": 0.8}]]], "key": "practice"},
  {"name": "configurations of the practice that are null", "base": "lesson", "changes": [[["practice", "configs"], null]], "key": "seconds"},
  {"name": "seven configurations in the practice", "base": "lesson", "changes": [[["practice", "configs"], [{"name": "small", "accuracy": 71.0, "cost": 0.4, "seconds": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55, "seconds": 0.6}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9, "seconds": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6, "seconds": 0.7}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9, "seconds": 1.0}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6, "seconds": 1.5}, {"name": "large", "accuracy": 84.0, "cost": 5.2, "seconds": 0.8}]]], "key": "seconds"},
  {"name": "a configuration of the practice without its seconds", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], "@gone@"]], "key": "seconds"},
  {"name": "a configuration of the practice with a further field", "base": "lesson", "changes": [[["practice", "configs", 3, "tokens"], 120]], "key": "seconds"},
  {"name": "a configuration of the practice with another name", "base": "lesson", "changes": [[["practice", "configs", 3, "name"], "medium-2"]], "key": "seconds"},
  {"name": "a configuration of the practice with another accuracy", "base": "lesson", "changes": [[["practice", "configs", 3, "accuracy"], 80.6]], "key": "seconds"},
  {"name": "a configuration of the practice with another cost", "base": "lesson", "changes": [[["practice", "configs", 3, "cost"], 1.61]], "key": "seconds"},
  {"name": "the configurations of the practice in another order", "base": "lesson", "changes": [[["practice", "configs"], [{"name": "small-rag", "accuracy": 78.5, "cost": 0.55, "seconds": 0.6}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9, "seconds": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6, "seconds": 0.7}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9, "seconds": 1.0}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6, "seconds": 1.5}, {"name": "large", "accuracy": 84.0, "cost": 5.2, "seconds": 0.8}, {"name": "large-rag", "accuracy": 86.4, "cost": 6.1, "seconds": 1.2}, {"name": "small", "accuracy": 71.0, "cost": 0.4, "seconds": 0.4}]]], "key": "seconds"},
  {"name": "a reply of 0 seconds", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], 0]], "key": "seconds"},
  {"name": "a reply of -0.5 seconds", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], -0.5]], "key": "seconds"},
  {"name": "a reply of seconds as text", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], "0.7"]], "key": "seconds"},
  {"name": "a reply of true seconds", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], true]], "key": "seconds"},
  {"name": "a reply of more seconds than a double holds", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000]], "key": "seconds"},
  {"name": "a reply of 0.001 seconds", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], 0.001]], "key": null},
  {"name": "a reply of 0 seconds, and a target of 86.5, refused at the seconds first", "base": "lesson", "changes": [[["practice", "configs", 3, "seconds"], 0], [["target"], 86.5]], "key": "seconds"},
  {"name": "a target of 86.5, above every accuracy", "base": "lesson", "changes": [[["target"], 86.5]], "key": "reach"},
  {"name": "a target of 86.5, and small-rag-8k beaten too, refused at the reach first", "base": "lesson", "changes": [[["target"], 86.5], [["configs", 2, "accuracy"], 78.0], [["practice", "configs", 2, "accuracy"], 78.0]], "key": "reach"},
  {"name": "one beaten: medium-rag-8k at 86.2", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 86.2], [["practice", "configs", 5, "accuracy"], 86.2]], "key": "beaten"},
  {"name": "three beaten: small-rag-8k at 78.0", "base": "lesson", "changes": [[["configs", 2, "accuracy"], 78.0], [["practice", "configs", 2, "accuracy"], 78.0]], "key": "beaten"},
  {"name": "none beaten: medium-rag-8k at 86.2 and large at 86.3", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 86.2], [["practice", "configs", 5, "accuracy"], 86.2], [["configs", 6, "accuracy"], 86.3], [["practice", "configs", 6, "accuracy"], 86.3]], "key": "beaten"},
  {"name": "three beaten, by medium-rag and small-rag, refused at the count first", "base": "lesson", "changes": [[["configs", 2, "accuracy"], 78.0], [["practice", "configs", 2, "accuracy"], 78.0]], "key": "beaten"},
  {"name": "two beaten by two: large at 80.0, beaten by medium", "base": "lesson", "changes": [[["configs", 6, "accuracy"], 80.0], [["practice", "configs", 6, "accuracy"], 80.0]], "key": "winner"},
  {"name": "two beaten by two, one as accurate as its winner, refused at the winner first", "base": "lesson", "changes": [[["configs", 6, "accuracy"], 80.5], [["practice", "configs", 6, "accuracy"], 80.5]], "key": "winner"},
  {"name": "two beaten by two, small-rag-8k at 78.0 by small-rag and medium-rag-8k by medium-rag, with large at 86.2 on the front, refused at the winner first, though small-rag is less accurate than medium-rag-8k", "base": "lesson", "changes": [[["configs", 2, "accuracy"], 78.0], [["practice", "configs", 2, "accuracy"], 78.0], [["configs", 6, "accuracy"], 86.2], [["practice", "configs", 6, "accuracy"], 86.2]], "key": "winner"},
  {"name": "medium-rag-8k as accurate as medium-rag, 86.0", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 86.0], [["practice", "configs", 5, "accuracy"], 86.0]], "key": "even"},
  {"name": "large as accurate as medium-rag, 86.0, and a target of 70.0, refused at the even first", "base": "lesson", "changes": [[["configs", 6, "accuracy"], 86.0], [["practice", "configs", 6, "accuracy"], 86.0], [["target"], 70.0]], "key": "even"},
  {"name": "what shipped beaten: large-rag first in the list at 86.0, and large at 84.0 for 1.80", "base": null, "input": {"configs": [{"name": "large-rag", "accuracy": 86.0, "cost": 6.1}, {"name": "small", "accuracy": 71.0, "cost": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6}, {"name": "large", "accuracy": 84.0, "cost": 1.8}], "practice": {"configs": [{"name": "large-rag", "accuracy": 86.0, "cost": 6.1, "seconds": 1.2}, {"name": "small", "accuracy": 71.0, "cost": 0.4, "seconds": 0.4}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55, "seconds": 0.6}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9, "seconds": 0.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6, "seconds": 0.7}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9, "seconds": 1.0}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6, "seconds": 1.5}, {"name": "large", "accuracy": 84.0, "cost": 1.8, "seconds": 0.8}]}, "target": 85.0}, "key": "even"},
  {"name": "a target of 71.0, which small reaches", "base": "lesson", "changes": [[["target"], 71.0]], "key": "walk"},
  {"name": "a target of 80.2, which medium reaches first, in the practice too", "base": "lesson", "changes": [[["target"], 80.2], [["practice", "configs", 3, "seconds"], 0.3]], "key": null},
  {"name": "a target of 86.1, which only large-rag reaches", "base": "lesson", "changes": [[["target"], 86.1]], "key": "rule"},
  {"name": "a target of 86.0, which medium-rag reaches", "base": "lesson", "changes": [[["target"], 86.0]], "key": null},
  {"name": "a target of 86.1, and large slow, refused at the rule first", "base": "lesson", "changes": [[["target"], 86.1], [["practice", "configs", 6, "seconds"], 1.3]], "key": "rule"},
  {"name": "large as slow as medium-rag, 1.0 seconds: none back", "base": "lesson", "changes": [[["practice", "configs", 6, "seconds"], 1.0]], "key": "back"},
  {"name": "large at 0.9 seconds, faster than medium-rag: back", "base": "lesson", "changes": [[["practice", "configs", 6, "seconds"], 0.9]], "key": null},
  {"name": "medium-rag-8k at 0.5 seconds: back, and large beaten on three counts by it instead", "base": "lesson", "changes": [[["practice", "configs", 5, "seconds"], 0.5]], "key": null},
  {"name": "medium-rag-8k at 1.0 seconds, as fast as medium-rag: one back", "base": "lesson", "changes": [[["practice", "configs", 5, "seconds"], 1.0]], "key": null},
  {"name": "medium-rag-8k at 0.9 seconds: two back", "base": "lesson", "changes": [[["practice", "configs", 5, "seconds"], 0.9]], "key": "back"},
  {"name": "medium-rag-8k at 0.9 seconds and small-rag at 0.50: two back, refused before the name that leaves the plot", "base": "lesson", "changes": [[["practice", "configs", 5, "seconds"], 0.9], [["configs", 1, "cost"], 0.5], [["practice", "configs", 1, "cost"], 0.5]], "key": "back"},
  {"name": "the coding assistant's configurations dearest first", "base": null, "input": {"target": 82.0, "configs": [{"name": "xl-index", "accuracy": 85.3, "cost": 6.2}, {"name": "xl", "accuracy": 82.8, "cost": 4.6}, {"name": "xl-grep", "accuracy": 84.2, "cost": 3.6}, {"name": "base-think", "accuracy": 81.3, "cost": 2.9}, {"name": "base-index", "accuracy": 83.1, "cost": 1.7}, {"name": "base-grep", "accuracy": 79.6, "cost": 1.1}, {"name": "mini-grep", "accuracy": 76.8, "cost": 0.55}, {"name": "mini", "accuracy": 72.4, "cost": 0.3}], "practice": {"configs": [{"name": "xl-index", "accuracy": 85.3, "cost": 6.2, "seconds": 2.9}, {"name": "xl", "accuracy": 82.8, "cost": 4.6, "seconds": 1.1}, {"name": "xl-grep", "accuracy": 84.2, "cost": 3.6, "seconds": 2.4}, {"name": "base-think", "accuracy": 81.3, "cost": 2.9, "seconds": 3.1}, {"name": "base-index", "accuracy": 83.1, "cost": 1.7, "seconds": 1.6}, {"name": "base-grep", "accuracy": 79.6, "cost": 1.1, "seconds": 1.2}, {"name": "mini-grep", "accuracy": 76.8, "cost": 0.55, "seconds": 0.9}, {"name": "mini", "accuracy": 72.4, "cost": 0.3, "seconds": 0.5}]}}, "key": null},
  {"name": "the lesson's configurations dearest first", "base": null, "input": {"target": 85.0, "configs": [{"name": "large-rag", "accuracy": 86.4, "cost": 6.1}, {"name": "large", "accuracy": 84.0, "cost": 5.2}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9}, {"name": "medium", "accuracy": 80.5, "cost": 1.6}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55}, {"name": "small", "accuracy": 71.0, "cost": 0.4}], "practice": {"configs": [{"name": "large-rag", "accuracy": 86.4, "cost": 6.1, "seconds": 1.2}, {"name": "large", "accuracy": 84.0, "cost": 5.2, "seconds": 0.8}, {"name": "medium-rag-8k", "accuracy": 85.5, "cost": 2.6, "seconds": 1.5}, {"name": "medium-rag", "accuracy": 86.0, "cost": 1.9, "seconds": 1.0}, {"name": "medium", "accuracy": 80.5, "cost": 1.6, "seconds": 0.7}, {"name": "small-rag-8k", "accuracy": 79.0, "cost": 0.9, "seconds": 0.9}, {"name": "small-rag", "accuracy": 78.5, "cost": 0.55, "seconds": 0.6}, {"name": "small", "accuracy": 71.0, "cost": 0.4, "seconds": 0.4}]}}, "key": null},
  {"name": "small-rag at 0.50, whose name leaves the plot on the left", "base": "lesson", "changes": [[["configs", 1, "cost"], 0.5], [["practice", "configs", 1, "cost"], 0.5]], "key": "area"},
  {"name": "tiny at 0.05, whose name leaves the plot on the left", "base": "mail", "changes": [[["configs", 0, "cost"], 0.05], [["practice", "configs", 0, "cost"], 0.05]], "key": "area"},
  {"name": "xl-index at 6.56, whose name leaves the plot on the right", "base": "code", "changes": [[["configs", 7, "cost"], 6.56], [["practice", "configs", 7, "cost"], 6.56]], "key": "area"},
  {"name": "small-rag at 0.50, whose name leaves the plot, and a target of 71.1, refused at the plot first", "base": "lesson", "changes": [[["configs", 1, "cost"], 0.5], [["practice", "configs", 1, "cost"], 0.5], [["target"], 71.1]], "key": "area"},
  {"name": "medium the cheapest, at 70.8 for 0.30, whose name 15 px below it leaves the plot at the foot", "base": "lesson", "changes": [[["configs", 3, "accuracy"], 70.8], [["practice", "configs", 3, "accuracy"], 70.8], [["configs", 3, "cost"], 0.3], [["practice", "configs", 3, "cost"], 0.3]], "key": "area"},
  {"name": "a target of 71.1, whose label comes down onto the name of small", "base": "lesson", "changes": [[["target"], 71.1]], "key": "texts"},
  {"name": "small-tuned at 81.0, whose name meets the label of the target", "base": "mail", "changes": [[["configs", 3, "accuracy"], 81.0], [["practice", "configs", 3, "accuracy"], 81.0]], "key": "texts"},
  {"name": "medium at 79.9 and 1.55, whose name meets another", "base": "lesson", "changes": [[["configs", 3, "accuracy"], 79.9], [["practice", "configs", 3, "accuracy"], 79.9], [["configs", 3, "cost"], 1.55], [["practice", "configs", 3, "cost"], 1.55]], "key": "texts"},
  {"name": "medium at 79.9, whose name stays clear", "base": "lesson", "changes": [[["configs", 3, "accuracy"], 79.9], [["practice", "configs", 3, "accuracy"], 79.9]], "key": null},
  {"name": "a target of 78.9, whose label meets a dot", "base": "lesson", "changes": [[["target"], 78.9]], "key": "text-dot"},
  {"name": "small-shots at 1.10, whose name meets a dot", "base": "mail", "changes": [[["configs", 2, "cost"], 1.1], [["practice", "configs", 2, "cost"], 1.1]], "key": "text-dot"},
  {"name": "base-grep at 1.49 and base-think at 1.77, whose beaten dot meets the name of base-grep", "base": "code", "changes": [[["configs", 2, "cost"], 1.49], [["practice", "configs", 2, "cost"], 1.49], [["configs", 4, "cost"], 1.77], [["practice", "configs", 4, "cost"], 1.77]], "key": "text-dot"},
  {"name": "base-index at 1.30, whose green ring meets the label of the target", "base": "code", "changes": [[["configs", 3, "cost"], 1.3], [["practice", "configs", 3, "cost"], 1.3]], "key": "text-ring"},
  {"name": "a target of 75.0, whose label meets a ring", "base": "lesson", "changes": [[["target"], 75.0]], "key": "text-ring"},
  {"name": "base-grep at 80.6 for 1.49 and base-index at 1.76, whose green ring comes within 1 px of the name of base-grep without touching it", "base": "code", "changes": [[["configs", 2, "accuracy"], 80.6], [["practice", "configs", 2, "accuracy"], 80.6], [["configs", 2, "cost"], 1.49], [["practice", "configs", 2, "cost"], 1.49], [["configs", 3, "cost"], 1.76], [["practice", "configs", 3, "cost"], 1.76]], "key": "text-ring"},
  {"name": "tiny at 0.15, whose name meets the steps", "base": "mail", "changes": [[["configs", 0, "cost"], 0.15], [["practice", "configs", 0, "cost"], 0.15]], "key": "text-steps"},
  {"name": "a target of 74.5 for the coding assistant, whose label meets the steps", "base": "code", "changes": [[["target"], 74.5]], "key": "text-steps"},
  {"name": "base-grep at 1.49 and base-index at 1.75, whose rising step comes within 1 px of the name of base-grep without touching it", "base": "code", "changes": [[["configs", 2, "cost"], 1.49], [["practice", "configs", 2, "cost"], 1.49], [["configs", 3, "cost"], 1.75], [["practice", "configs", 3, "cost"], 1.75]], "key": "text-steps"},
  {"name": "tiny at 0.15 and mid at 77.8, a name on the steps and a name on a red line, refused at the steps first", "base": "mail", "changes": [[["configs", 0, "cost"], 0.15], [["practice", "configs", 0, "cost"], 0.15], [["configs", 4, "accuracy"], 77.8], [["practice", "configs", 4, "accuracy"], 77.8]], "key": "text-steps"},
  {"name": "medium-rag-8k at 85.8, whose name meets the red line from large", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 85.8], [["practice", "configs", 5, "accuracy"], 85.8]], "key": "text-line"},
  {"name": "mid at 77.8, whose name meets the red line from big", "base": "mail", "changes": [[["configs", 4, "accuracy"], 77.8], [["practice", "configs", 4, "accuracy"], 77.8]], "key": "text-line"},
  {"name": "base-think at 82.8 and 3.55, whose name meets the red line from xl", "base": "code", "changes": [[["configs", 4, "accuracy"], 82.8], [["practice", "configs", 4, "accuracy"], 82.8], [["configs", 4, "cost"], 3.55], [["practice", "configs", 4, "cost"], 3.55]], "key": "text-line"},
  {"name": "a target of 84.1, whose dashed line runs through the name of medium-rag-8k", "base": "lesson", "changes": [[["target"], 84.1]], "key": "name-dashes"},
  {"name": "medium-rag-8k at 85.7, whose name meets the dashed line", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 85.7], [["practice", "configs", 5, "accuracy"], 85.7]], "key": "name-dashes"},
  {"name": "xl at 82.5, whose name meets the dashed line", "base": "code", "changes": [[["configs", 6, "accuracy"], 82.5], [["practice", "configs", 6, "accuracy"], 82.5]], "key": "name-dashes"},
  {"name": "medium-rag-8k at 85.7 and small-rag at 0.85, a name on the dashed line and two dots that meet, refused at the dashed line first", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 85.7], [["practice", "configs", 5, "accuracy"], 85.7], [["configs", 1, "cost"], 0.85], [["practice", "configs", 1, "cost"], 0.85]], "key": "name-dashes"},
  {"name": "small-rag at 0.85, whose dot meets small-rag-8k's", "base": "lesson", "changes": [[["configs", 1, "cost"], 0.85], [["practice", "configs", 1, "cost"], 0.85]], "key": "dots"},
  {"name": "small-rag-8k at 0.60, whose dot meets small-rag's", "base": "lesson", "changes": [[["configs", 2, "cost"], 0.6], [["practice", "configs", 2, "cost"], 0.6]], "key": "dots"},
  {"name": "small-rag at 0.85 and medium-rag-8k at 2.00, two dots that meet and a dot in a ring, refused at the dots first", "base": "lesson", "changes": [[["configs", 1, "cost"], 0.85], [["practice", "configs", 1, "cost"], 0.85], [["configs", 5, "cost"], 2.0], [["practice", "configs", 5, "cost"], 2.0]], "key": "dots"},
  {"name": "medium-rag-8k at 2.00, whose dot meets the green ring on medium-rag", "base": "lesson", "changes": [[["configs", 5, "cost"], 2.0], [["practice", "configs", 5, "cost"], 2.0]], "key": "dot-ring"},
  {"name": "medium-rag at 2.50, whose green ring meets the dot of medium-rag-8k", "base": "lesson", "changes": [[["configs", 4, "cost"], 2.5], [["practice", "configs", 4, "cost"], 2.5]], "key": "dot-ring"},
  {"name": "medium-rag-8k at 2.01, whose dot comes within 1 px of the green ring on medium-rag without touching it", "base": "lesson", "changes": [[["configs", 5, "cost"], 2.01], [["practice", "configs", 5, "cost"], 2.01]], "key": "dot-ring"},
  {"name": "medium-rag at 2.50 and medium-rag-8k at 85.6, a dot in a ring and a dot on the steps, refused at the ring first", "base": "lesson", "changes": [[["configs", 4, "cost"], 2.5], [["practice", "configs", 4, "cost"], 2.5], [["configs", 5, "accuracy"], 85.6], [["practice", "configs", 5, "accuracy"], 85.6]], "key": "dot-ring"},
  {"name": "medium-rag-8k at 85.6, whose dot meets the steps", "base": "lesson", "changes": [[["configs", 5, "accuracy"], 85.6], [["practice", "configs", 5, "accuracy"], 85.6]], "key": "dot-steps"},
  {"name": "medium-rag at 85.9, whose steps meet the dot of medium-rag-8k", "base": "lesson", "changes": [[["configs", 4, "accuracy"], 85.9], [["practice", "configs", 4, "accuracy"], 85.9]], "key": "dot-steps"},
];
const BASES = { lesson: data, code: ALTERNATES[0], mail: ALTERNATES[1] };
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
  "an input without its target": "the input holds exactly target, configs and practice",
  "an input without its practice": "the input holds exactly target, configs and practice",
  "an input with a further field": "the input holds exactly target, configs and practice",
  "an input that is a list": "the input holds exactly target, configs and practice",
  "an input that is null": "the input holds exactly target, configs and practice",
  "an input that is a number": "the input holds exactly target, configs and practice",
  "an input without its practice and with a target of text, refused at the fields first": "the input holds exactly target, configs and practice",
  "an input with a seed in place of its practice": "the input holds exactly target, configs and practice",
  "a target of 85.05": "the target is 85.05: a number from 70.0 to 88.0 written with one decimal, as the captions write it with one decimal, and its dashed line runs across the plot, from 70 at its foot to 88 at its top",
  "a target of the double after 85.0": "the target is 85.00000000000001: a number from 70.0 to 88.0 written with one decimal, as the captions write it with one decimal, and its dashed line runs across the plot, from 70 at its foot to 88 at its top",
  "a target of text": "the target is \"85.0\": a number from 70.0 to 88.0 written with one decimal, as the captions write it with one decimal, and its dashed line runs across the plot, from 70 at its foot to 88 at its top",
  "a target of true": "the target is true: a number from 70.0 to 88.0 written with one decimal, as the captions write it with one decimal, and its dashed line runs across the plot, from 70 at its foot to 88 at its top",
  "a target of null": "the target is null: a number from 70.0 to 88.0 written with one decimal, as the captions write it with one decimal, and its dashed line runs across the plot, from 70 at its foot to 88 at its top",
  "a target too large for a double": "the target is Infinity: a number from 70.0 to 88.0 written with one decimal, as the captions write it with one decimal, and its dashed line runs across the plot, from 70 at its foot to 88 at its top",
  "a target of 69.9": "the target is 69.9: a number from 70.0 to 88.0 written with one decimal, as the captions write it with one decimal, and its dashed line runs across the plot, from 70 at its foot to 88 at its top",
  "a target of 88.1": "the target is 88.1: a number from 70.0 to 88.0 written with one decimal, as the captions write it with one decimal, and its dashed line runs across the plot, from 70 at its foot to 88 at its top",
  "a target of 70.0, which the cheapest on the front reaches": "the cheapest configuration on the front, small, reaches the target already: one further along the front, as a dot walks the front from its cheapest point to the choice of the rule",
  "a target of 88.0, which no configuration reaches": "no configuration reaches the target, 88.0: one or more, as the caption names the cheapest configuration on the front that reaches it",
  "a target of 90 with seven configurations, refused at the target first": "the target is 90: a number from 70.0 to 88.0 written with one decimal, as the captions write it with one decimal, and its dashed line runs across the plot, from 70 at its foot to 88 at its top",
  "configurations that are a record": "the configurations are {\"small\":{\"accuracy\":71,\"cost\":0.4}}: a list of 8, as the title counts eight",
  "configurations that are null": "the configurations are null: a list of 8, as the title counts eight",
  "seven configurations": "the list holds 7 configurations: 8, as the title counts eight",
  "nine configurations": "the list holds 9 configurations: 8, as the title counts eight",
  "no configurations": "the list holds 0 configurations: 8, as the title counts eight",
  "seven configurations, one without its cost, refused at the count first": "the list holds 7 configurations: 8, as the title counts eight",
  "a configuration without its cost": "configuration 3 is {\"name\":\"small-rag-8k\",\"accuracy\":79}: exactly a name, an accuracy and a cost",
  "a configuration with its seconds": "configuration 3 is {\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9}: exactly a name, an accuracy and a cost",
  "a configuration that is a list": "configuration 3 is [\"small-rag-8k\",79,0.9]: exactly a name, an accuracy and a cost",
  "a configuration that is null": "configuration 3 is null: exactly a name, an accuracy and a cost",
  "a configuration without its cost, and a name with a capital, refused at the configuration first": "configuration 3 is {\"name\":\"small-rag-8k\",\"accuracy\":79}: exactly a name, an accuracy and a cost",
  "the first configuration with its seconds": "configuration 1 is {\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4}: exactly a name, an accuracy and a cost",
  "a configuration with a price in place of its cost": "configuration 3 is {\"name\":\"small-rag-8k\",\"accuracy\":79,\"price\":0.9}: exactly a name, an accuracy and a cost",
  "a name with a capital": "a configuration is named \"Small\": 1 to 16 lowercase letters, digits and hyphens, as the captions and the lines join the names with commas, spaces and and, and the line of the beaten ones then ends within 872 px: with three names of 16 characters it ends at 721.0",
  "a name of 17 characters": "a configuration is named \"small-model-plain\": 1 to 16 lowercase letters, digits and hyphens, as the captions and the lines join the names with commas, spaces and and, and the line of the beaten ones then ends within 872 px: with three names of 16 characters it ends at 721.0",
  "an empty name": "a configuration is named \"\": 1 to 16 lowercase letters, digits and hyphens, as the captions and the lines join the names with commas, spaces and and, and the line of the beaten ones then ends within 872 px: with three names of 16 characters it ends at 721.0",
  "a name with a space": "a configuration is named \"small rag\": 1 to 16 lowercase letters, digits and hyphens, as the captions and the lines join the names with commas, spaces and and, and the line of the beaten ones then ends within 872 px: with three names of 16 characters it ends at 721.0",
  "a name with an underscore": "a configuration is named \"small_rag\": 1 to 16 lowercase letters, digits and hyphens, as the captions and the lines join the names with commas, spaces and and, and the line of the beaten ones then ends within 872 px: with three names of 16 characters it ends at 721.0",
  "a name with an accent": "a configuration is named \"petit-é\": 1 to 16 lowercase letters, digits and hyphens, as the captions and the lines join the names with commas, spaces and and, and the line of the beaten ones then ends within 872 px: with three names of 16 characters it ends at 721.0",
  "a name with a dot": "a configuration is named \"small.v2\": 1 to 16 lowercase letters, digits and hyphens, as the captions and the lines join the names with commas, spaces and and, and the line of the beaten ones then ends within 872 px: with three names of 16 characters it ends at 721.0",
  "a name that is a number": "a configuration is named 7: 1 to 16 lowercase letters, digits and hyphens, as the captions and the lines join the names with commas, spaces and and, and the line of the beaten ones then ends within 872 px: with three names of 16 characters it ends at 721.0",
  "a name that is null": "a configuration is named null: 1 to 16 lowercase letters, digits and hyphens, as the captions and the lines join the names with commas, spaces and and, and the line of the beaten ones then ends within 872 px: with three names of 16 characters it ends at 721.0",
  "a name of __proto__": "a configuration is named \"__proto__\": 1 to 16 lowercase letters, digits and hyphens, as the captions and the lines join the names with commas, spaces and and, and the line of the beaten ones then ends within 872 px: with three names of 16 characters it ends at 721.0",
  "a name with a capital, and two named small, refused at the names first": "a configuration is named \"Small\": 1 to 16 lowercase letters, digits and hyphens, as the captions and the lines join the names with commas, spaces and and, and the line of the beaten ones then ends within 872 px: with three names of 16 characters it ends at 721.0",
  "two named small": "two configurations are named small: each name once, as the figure finds a point by its name",
  "two named small, and an accuracy of 71.05, refused at the twice first": "two configurations are named small: each name once, as the figure finds a point by its name",
  "an accuracy of 71.05": "the accuracy of small is 71.05: a number from 70.4 to 87.6 written with one decimal, as the captions write it with one decimal, and its point stays on the plot, which runs from 70 at its foot to 88 at its top",
  "an accuracy of the double after 71.0": "the accuracy of small is 71.00000000000001: a number from 70.4 to 87.6 written with one decimal, as the captions write it with one decimal, and its point stays on the plot, which runs from 70 at its foot to 88 at its top",
  "an accuracy of text": "the accuracy of small is \"71.0\": a number from 70.4 to 87.6 written with one decimal, as the captions write it with one decimal, and its point stays on the plot, which runs from 70 at its foot to 88 at its top",
  "an accuracy of true": "the accuracy of small is true: a number from 70.4 to 87.6 written with one decimal, as the captions write it with one decimal, and its point stays on the plot, which runs from 70 at its foot to 88 at its top",
  "an accuracy too large for a double": "the accuracy of small is Infinity: a number from 70.4 to 87.6 written with one decimal, as the captions write it with one decimal, and its point stays on the plot, which runs from 70 at its foot to 88 at its top",
  "an accuracy of 70.3, whose point would reach below the plot": "the accuracy of small is 70.3: a number from 70.4 to 87.6 written with one decimal, as the captions write it with one decimal, and its point stays on the plot, which runs from 70 at its foot to 88 at its top",
  "an accuracy of 87.7, whose point would reach above the plot": "the accuracy of large-rag is 87.7: a number from 70.4 to 87.6 written with one decimal, as the captions write it with one decimal, and its point stays on the plot, which runs from 70 at its foot to 88 at its top",
  "an accuracy of 71.05, and a cost of 0.555, refused at the accuracy first": "the accuracy of small is 71.05: a number from 70.4 to 87.6 written with one decimal, as the captions write it with one decimal, and its point stays on the plot, which runs from 70 at its foot to 88 at its top",
  "a cost of 0.555": "the cost of small is 0.555: a number from 0.04 to 6.56 written with two decimals, as the captions write it with two decimals, and its point stays on the plot, which runs from 0.00 at 110 px to 6.60 at 869",
  "a cost of text": "the cost of small is \"0.40\": a number from 0.04 to 6.56 written with two decimals, as the captions write it with two decimals, and its point stays on the plot, which runs from 0.00 at 110 px to 6.60 at 869",
  "a cost of null": "the cost of small is null: a number from 0.04 to 6.56 written with two decimals, as the captions write it with two decimals, and its point stays on the plot, which runs from 0.00 at 110 px to 6.60 at 869",
  "a cost too large for a double": "the cost of small is Infinity: a number from 0.04 to 6.56 written with two decimals, as the captions write it with two decimals, and its point stays on the plot, which runs from 0.00 at 110 px to 6.60 at 869",
  "a cost of 0": "the cost of small is 0: a number from 0.04 to 6.56 written with two decimals, as the captions write it with two decimals, and its point stays on the plot, which runs from 0.00 at 110 px to 6.60 at 869",
  "a cost of 0.03, whose point would reach left of the plot": "the cost of small is 0.03: a number from 0.04 to 6.56 written with two decimals, as the captions write it with two decimals, and its point stays on the plot, which runs from 0.00 at 110 px to 6.60 at 869",
  "a cost of 6.57, whose point would reach right of the plot": "the cost of large-rag is 6.57: a number from 0.04 to 6.56 written with two decimals, as the captions write it with two decimals, and its point stays on the plot, which runs from 0.00 at 110 px to 6.60 at 869",
  "a cost of 0.555, and two that cost 1.90, refused at the cost first": "the cost of small is 0.555: a number from 0.04 to 6.56 written with two decimals, as the captions write it with two decimals, and its point stays on the plot, which runs from 0.00 at 110 px to 6.60 at 869",
  "two that cost 1.90": "two configurations cost 1.90: each cost once, as the caption says that the one that beats the beaten ones costs less, and each step of the front has a width",
  "two that cost 0.4, one written 0.40": "two configurations cost 0.40: each cost once, as the caption says that the one that beats the beaten ones costs less, and each step of the front has a width",
  "two that cost 1.90, and no practice, refused at the costs first": "the input holds exactly target, configs and practice",
  "two that cost 1.90, and a practice of null, refused at the costs first": "two configurations cost 1.90: each cost once, as the caption says that the one that beats the beaten ones costs less, and each step of the front has a width",
  "a practice of null": "the practice is null: exactly configs, the lesson's configurations with the seconds of a reply",
  "a practice that is a list": "the practice is [{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.5,\"cost\":1.6,\"seconds\":0.7},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8},{\"name\":\"large-rag\",\"accuracy\":86.4,\"cost\":6.1,\"seconds\":1.2}]: exactly configs, the lesson's configurations with the seconds of a reply",
  "a practice without its configurations": "the practice is {}: exactly configs, the lesson's configurations with the seconds of a reply",
  "a practice with a further field": "the practice is {\"configs\":[{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.5,\"cost\":1.6,\"seconds\":0.7},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8},{\"name\":\"large-rag\",\"accuracy\":86.4,\"cost\":6.1,\"seconds\":1.2}],\"seed\":1}: exactly configs, the lesson's configurations with the seconds of a reply",
  "a practice with a further field and seven configurations, refused at the practice first": "the practice is {\"configs\":[{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.5,\"cost\":1.6,\"seconds\":0.7},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8}],\"seed\":1}: exactly configs, the lesson's configurations with the seconds of a reply",
  "configurations of the practice that are null": "the configurations of the practice are null: the lesson's 8 in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count",
  "seven configurations in the practice": "the configurations of the practice are [{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.5,\"cost\":1.6,\"seconds\":0.7},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8}]: the lesson's 8 in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count",
  "a configuration of the practice without its seconds": "the configurations of the practice are [{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.5,\"cost\":1.6},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8},{\"name\":\"large-rag\",\"accuracy\":86.4,\"cost\":6.1,\"seconds\":1.2}]: the lesson's 8 in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count",
  "a configuration of the practice with a further field": "the configurations of the practice are [{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.5,\"cost\":1.6,\"seconds\":0.7,\"tokens\":120},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8},{\"name\":\"large-rag\",\"accuracy\":86.4,\"cost\":6.1,\"seconds\":1.2}]: the lesson's 8 in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count",
  "a configuration of the practice with another name": "the configurations of the practice are [{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium-2\",\"accuracy\":80.5,\"cost\":1.6,\"seconds\":0.7},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8},{\"name\":\"large-rag\",\"accuracy\":86.4,\"cost\":6.1,\"seconds\":1.2}]: the lesson's 8 in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count",
  "a configuration of the practice with another accuracy": "the configurations of the practice are [{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.6,\"cost\":1.6,\"seconds\":0.7},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8},{\"name\":\"large-rag\",\"accuracy\":86.4,\"cost\":6.1,\"seconds\":1.2}]: the lesson's 8 in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count",
  "a configuration of the practice with another cost": "the configurations of the practice are [{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.5,\"cost\":1.61,\"seconds\":0.7},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8},{\"name\":\"large-rag\",\"accuracy\":86.4,\"cost\":6.1,\"seconds\":1.2}]: the lesson's 8 in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count",
  "the configurations of the practice in another order": "the configurations of the practice are [{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.5,\"cost\":1.6,\"seconds\":0.7},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8},{\"name\":\"large-rag\",\"accuracy\":86.4,\"cost\":6.1,\"seconds\":1.2},{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4}]: the lesson's 8 in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count",
  "a reply of 0 seconds": "the configurations of the practice are [{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.5,\"cost\":1.6,\"seconds\":0},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8},{\"name\":\"large-rag\",\"accuracy\":86.4,\"cost\":6.1,\"seconds\":1.2}]: the lesson's 8 in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count",
  "a reply of -0.5 seconds": "the configurations of the practice are [{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.5,\"cost\":1.6,\"seconds\":-0.5},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8},{\"name\":\"large-rag\",\"accuracy\":86.4,\"cost\":6.1,\"seconds\":1.2}]: the lesson's 8 in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count",
  "a reply of seconds as text": "the configurations of the practice are [{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.5,\"cost\":1.6,\"seconds\":\"0.7\"},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8},{\"name\":\"large-rag\",\"accuracy\":86.4,\"cost\":6.1,\"seconds\":1.2}]: the lesson's 8 in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count",
  "a reply of true seconds": "the configurations of the practice are [{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.5,\"cost\":1.6,\"seconds\":true},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8},{\"name\":\"large-rag\",\"accuracy\":86.4,\"cost\":6.1,\"seconds\":1.2}]: the lesson's 8 in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count",
  "a reply of more seconds than a double holds": "the configurations of the practice are [{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.5,\"cost\":1.6,\"seconds\":null},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8},{\"name\":\"large-rag\",\"accuracy\":86.4,\"cost\":6.1,\"seconds\":1.2}]: the lesson's 8 in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count",
  "a reply of 0 seconds, and a target of 86.5, refused at the seconds first": "the configurations of the practice are [{\"name\":\"small\",\"accuracy\":71,\"cost\":0.4,\"seconds\":0.4},{\"name\":\"small-rag\",\"accuracy\":78.5,\"cost\":0.55,\"seconds\":0.6},{\"name\":\"small-rag-8k\",\"accuracy\":79,\"cost\":0.9,\"seconds\":0.9},{\"name\":\"medium\",\"accuracy\":80.5,\"cost\":1.6,\"seconds\":0},{\"name\":\"medium-rag\",\"accuracy\":86,\"cost\":1.9,\"seconds\":1},{\"name\":\"medium-rag-8k\",\"accuracy\":85.5,\"cost\":2.6,\"seconds\":1.5},{\"name\":\"large\",\"accuracy\":84,\"cost\":5.2,\"seconds\":0.8},{\"name\":\"large-rag\",\"accuracy\":86.4,\"cost\":6.1,\"seconds\":1.2}]: the lesson's 8 in its order, each with the seconds of a reply, a number above 0, as the practice counts the seconds as a third count",
  "a target of 86.5, above every accuracy": "no configuration reaches the target, 86.5: one or more, as the caption names the cheapest configuration on the front that reaches it",
  "a target of 86.5, and small-rag-8k beaten too, refused at the reach first": "no configuration reaches the target, 86.5: one or more, as the caption names the cheapest configuration on the front that reaches it",
  "one beaten: medium-rag-8k at 86.2": "1 configuration is beaten: 2, as the caption says that the one that beats them is more accurate than either",
  "three beaten: small-rag-8k at 78.0": "3 configurations are beaten: 2, as the caption says that the one that beats them is more accurate than either",
  "none beaten: medium-rag-8k at 86.2 and large at 86.3": "0 configurations are beaten: 2, as the caption says that the one that beats them is more accurate than either",
  "three beaten, by medium-rag and small-rag, refused at the count first": "3 configurations are beaten: 2, as the caption says that the one that beats them is more accurate than either",
  "two beaten by two: large at 80.0, beaten by medium": "the beaten ones are beaten by medium-rag and medium: by one configuration, as the caption names one that is more accurate than either, and costs less",
  "two beaten by two, one as accurate as its winner, refused at the winner first": "the beaten ones are beaten by medium-rag and medium: by one configuration, as the caption names one that is more accurate than either, and costs less",
  "two beaten by two, small-rag-8k at 78.0 by small-rag and medium-rag-8k by medium-rag, with large at 86.2 on the front, refused at the winner first, though small-rag is less accurate than medium-rag-8k": "the beaten ones are beaten by small-rag and medium-rag: by one configuration, as the caption names one that is more accurate than either, and costs less",
  "medium-rag-8k as accurate as medium-rag, 86.0": "medium-rag is as accurate as medium-rag-8k, 86.0: more accurate, as the caption says that it is more accurate than either",
  "large as accurate as medium-rag, 86.0, and a target of 70.0, refused at the even first": "medium-rag is as accurate as large, 86.0: more accurate, as the caption says that it is more accurate than either",
  "what shipped beaten: large-rag first in the list at 86.0, and large at 84.0 for 1.80": "medium-rag is as accurate as large-rag, 86.0: more accurate, as the caption says that it is more accurate than either",
  "a target of 71.0, which small reaches": "the cheapest configuration on the front, small, reaches the target already: one further along the front, as a dot walks the front from its cheapest point to the choice of the rule",
  "a target of 86.1, which only large-rag reaches": "the rule takes large-rag, which is what shipped: a cheaper one, as the caption says that the choice of the rule is less accurate than what shipped, and cheaper",
  "a target of 86.1, and large slow, refused at the rule first": "the rule takes large-rag, which is what shipped: a cheaper one, as the caption says that the choice of the rule is less accurate than what shipped, and cheaper",
  "large as slow as medium-rag, 1.0 seconds: none back": "with the seconds counted 0 configurations are back on the front: 1, as the caption says that one of the beaten ones is back",
  "medium-rag-8k at 0.9 seconds: two back": "with the seconds counted 2 configurations are back on the front: 1, as the caption says that one of the beaten ones is back",
  "medium-rag-8k at 0.9 seconds and small-rag at 0.50: two back, refused before the name that leaves the plot": "with the seconds counted 2 configurations are back on the front: 1, as the caption says that one of the beaten ones is back",
  "small-rag at 0.50, whose name leaves the plot on the left": "the name of small-rag leaves the plot: within 104 to 872 px across and above 306, clear of the labels of the accuracy, which end at 100 px, and of the labels of the cost, from 310, and 28 px from the right edge",
  "tiny at 0.05, whose name leaves the plot on the left": "the name of tiny leaves the plot: within 104 to 872 px across and above 306, clear of the labels of the accuracy, which end at 100 px, and of the labels of the cost, from 310, and 28 px from the right edge",
  "xl-index at 6.56, whose name leaves the plot on the right": "the name of xl-index leaves the plot: within 104 to 872 px across and above 306, clear of the labels of the accuracy, which end at 100 px, and of the labels of the cost, from 310, and 28 px from the right edge",
  "small-rag at 0.50, whose name leaves the plot, and a target of 71.1, refused at the plot first": "the name of small-rag leaves the plot: within 104 to 872 px across and above 306, clear of the labels of the accuracy, which end at 100 px, and of the labels of the cost, from 310, and 28 px from the right edge",
  "medium the cheapest, at 70.8 for 0.30, whose name 15 px below it leaves the plot at the foot": "the name of medium leaves the plot: within 104 to 872 px across and above 306, clear of the labels of the accuracy, which end at 100 px, and of the labels of the cost, from 310, and 28 px from the right edge",
  "a target of 71.1, whose label comes down onto the name of small": "the name of small and the label of the target come within 1 px of each other: apart, as no two texts of the finished picture may touch",
  "small-tuned at 81.0, whose name meets the label of the target": "the name of small-tuned and the label of the target come within 1 px of each other: apart, as no two texts of the finished picture may touch",
  "medium at 79.9 and 1.55, whose name meets another": "the name of small-rag-8k and the name of medium come within 1 px of each other: apart, as no two texts of the finished picture may touch",
  "a target of 78.9, whose label meets a dot": "the label of the target comes within 1 px of the dot of small-rag-8k: clear of it, as no text may stand over a point",
  "small-shots at 1.10, whose name meets a dot": "the name of small-shots comes within 1 px of the dot of small-tuned: clear of it, as no text may stand over a point",
  "base-grep at 1.49 and base-think at 1.77, whose beaten dot meets the name of base-grep": "the name of base-grep comes within 1 px of the dot of base-think: clear of it, as no text may stand over a point",
  "base-index at 1.30, whose green ring meets the label of the target": "the label of the target comes within 1 px of the green ring on base-index: clear of it, as a ring marks a choice, and is seen whole",
  "a target of 75.0, whose label meets a ring": "the name of small-rag comes within 1 px of the green ring on small-rag: clear of it, as a ring marks a choice, and is seen whole",
  "base-grep at 80.6 for 1.49 and base-index at 1.76, whose green ring comes within 1 px of the name of base-grep without touching it": "the name of base-grep comes within 1 px of the green ring on base-index: clear of it, as a ring marks a choice, and is seen whole",
  "tiny at 0.15, whose name meets the steps": "the name of tiny comes within 1 px of the steps of the front: clear of them, as the front passes behind no text",
  "a target of 74.5 for the coding assistant, whose label meets the steps": "the label of the target comes within 1 px of the steps of the front: clear of them, as the front passes behind no text",
  "base-grep at 1.49 and base-index at 1.75, whose rising step comes within 1 px of the name of base-grep without touching it": "the name of base-grep comes within 1 px of the steps of the front: clear of them, as the front passes behind no text",
  "tiny at 0.15 and mid at 77.8, a name on the steps and a name on a red line, refused at the steps first": "the name of tiny comes within 1 px of the steps of the front: clear of them, as the front passes behind no text",
  "medium-rag-8k at 85.8, whose name meets the red line from large": "the name of medium-rag-8k comes within 1 px of the red line from large to medium-rag: clear of it, as a red line passes behind no text",
  "mid at 77.8, whose name meets the red line from big": "the name of mid comes within 1 px of the red line from big to small-shots: clear of it, as a red line passes behind no text",
  "base-think at 82.8 and 3.55, whose name meets the red line from xl": "the name of base-think comes within 1 px of the red line from xl to base-index: clear of it, as a red line passes behind no text",
  "a target of 84.1, whose dashed line runs through the name of medium-rag-8k": "the name of medium-rag-8k comes within 1 px of the dashed line of the target: clear of it, as the line passes behind no name",
  "medium-rag-8k at 85.7, whose name meets the dashed line": "the name of medium-rag-8k comes within 1 px of the dashed line of the target: clear of it, as the line passes behind no name",
  "xl at 82.5, whose name meets the dashed line": "the name of xl comes within 1 px of the dashed line of the target: clear of it, as the line passes behind no name",
  "medium-rag-8k at 85.7 and small-rag at 0.85, a name on the dashed line and two dots that meet, refused at the dashed line first": "the name of medium-rag-8k comes within 1 px of the dashed line of the target: clear of it, as the line passes behind no name",
  "small-rag at 0.85, whose dot meets small-rag-8k's": "the dots of small-rag and small-rag-8k come within 1 px of each other: apart, as each point is seen on its own",
  "small-rag-8k at 0.60, whose dot meets small-rag's": "the dots of small-rag and small-rag-8k come within 1 px of each other: apart, as each point is seen on its own",
  "small-rag at 0.85 and medium-rag-8k at 2.00, two dots that meet and a dot in a ring, refused at the dots first": "the dots of small-rag and small-rag-8k come within 1 px of each other: apart, as each point is seen on its own",
  "medium-rag-8k at 2.00, whose dot meets the green ring on medium-rag": "the dot of medium-rag-8k comes within 1 px of the green ring on medium-rag: clear of it, as a ring marks one point",
  "medium-rag at 2.50, whose green ring meets the dot of medium-rag-8k": "the dot of medium-rag-8k comes within 1 px of the green ring on medium-rag: clear of it, as a ring marks one point",
  "medium-rag-8k at 2.01, whose dot comes within 1 px of the green ring on medium-rag without touching it": "the dot of medium-rag-8k comes within 1 px of the green ring on medium-rag: clear of it, as a ring marks one point",
  "medium-rag at 2.50 and medium-rag-8k at 85.6, a dot in a ring and a dot on the steps, refused at the ring first": "the dot of medium-rag-8k comes within 1 px of the green ring on medium-rag: clear of it, as a ring marks one point",
  "medium-rag-8k at 85.6, whose dot meets the steps": "the dot of medium-rag-8k comes within 1 px of the steps of the front: clear of them, as the front passes above the points it beats",
  "medium-rag at 85.9, whose steps meet the dot of medium-rag-8k": "the dot of medium-rag-8k comes within 1 px of the steps of the front: clear of them, as the front passes above the points it beats",
};
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['target', /^the target is /],
  ['configs', /^(the configurations are |the list holds \d+ configurations?: )/],
  ['config', /^configuration \d+ is /],
  ['names', /^a configuration is named /],
  ['twice', /^two configurations are named /],
  ['accuracy', /^the accuracy of /],
  ['cost', /^the cost of /],
  ['costs', /^two configurations cost /],
  ['practice', /^the practice is /],
  ['seconds', /^the configurations of the practice are /],
  ['reach', /^no configuration reaches the target, /],
  ['beaten', /^\d+ configurations? (is|are) beaten: /],
  ['winner', /^the beaten ones are beaten by /],
  ['even', /^[a-z0-9-]+ is as accurate as /],
  ['walk', /^the cheapest configuration on the front, /],
  ['rule', /^the rule takes /],
  ['back', /^with the seconds counted /],
  ['area', /^the name of [a-z0-9-]+ leaves the plot: /],
  ['texts', /^(the name of [a-z0-9-]+|the label of the target) and (the name of [a-z0-9-]+|the label of the target) come within 1 px of each other: /],
  ['text-dot', /^(the name of [a-z0-9-]+|the label of the target) comes within 1 px of the dot of /],
  ['text-ring', /^(the name of [a-z0-9-]+|the label of the target) comes within 1 px of the (amber|green) ring on /],
  ['text-steps', /^(the name of [a-z0-9-]+|the label of the target) comes within 1 px of the steps of the front: /],
  ['text-line', /^(the name of [a-z0-9-]+|the label of the target) comes within 1 px of the red line from /],
  ['name-dashes', /^the name of [a-z0-9-]+ comes within 1 px of the dashed line of the target: /],
  ['dots', /^the dots of [a-z0-9-]+ and [a-z0-9-]+ come within 1 px of each other: /],
  ['dot-ring', /^the dot of [a-z0-9-]+ comes within 1 px of the (amber|green) ring on /],
  ['dot-steps', /^the dot of [a-z0-9-]+ comes within 1 px of the steps of the front: /],
]
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these configurations cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [160, 160]);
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
    // Configurations drawn at an edge are traced as they are worked out here, every condition holds of them, their
    // captions say what those come to, they finish on the texts that gives, keep every text and mark on the canvas and
    // apart, and at every quarter second their dots, lines and rings are those their steps call for.
    traceHolds(built, input, name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the configurations come to`);
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay), name);
    keepsApart(replay, name, [...stepEnds(replay), replay.timeline.duration]);
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.25) {
      const paths = drawnFor(replay, t).paths.map((item) => [item.kind, ...item.box.map(micro), item.color, micro(item.alpha)]);
      assert.deepEqual(paths, pathsAt(replay.at(t), replay), `${name} at ${t.toFixed(2)}: the dots, the lines and the rings`);
    }
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 24, 'Twenty-four inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  // The plot runs from 0.00 at 110 px to 6.60 at 869, 115 px a dollar, and from 70 at 300 px to 88 at 70, 230 px for 18
  // points. A dot of 4 px stays on it at a cost of 0.04, from 110.6 px, and of 6.56, to 868.4, but not at 0.03 or 6.57;
  // and at an accuracy of 70.4, down to 298.9, and of 87.6, up to 71.1, but not at 70.3 or 87.7. A name stands at most
  // 14 px above its point, so none reaches up to the title, which ends at 33 px. The line of the beaten ones, with three
  // names of 16 characters, is 110 characters, which end at 721.0, within 872, 28 px from the right edge.
  assert.deepEqual([COUNT, BEATEN, CHAR, GAP, DOT, RING, STEP, LINE, AREA], [8, 2, 6.3, 1, 4, 10, 0.75, 0.5, { left: 104, right: 872, bottom: 306 }]);
  assert.ok(close(RIGHT_END, 869) && close(PLOT_RIGHT, RIGHT_END, 0) && close(yAt(880), 70));
  assert.deepEqual([4, 656, 3, 657].map((hundredths) => micro(xAt(hundredths) + (hundredths > 100 ? DOT : -DOT))), [110.6, 868.4, 109.45, 869.55]);
  assert.ok(xAt(4) - DOT >= 110 && xAt(656) + DOT <= RIGHT_END && xAt(3) - DOT < 110 && xAt(657) + DOT > RIGHT_END);
  assert.ok(yAt(704) + DOT <= 300 && yAt(876) - DOT >= yAt(880) && yAt(703) + DOT > 300 && yAt(877) - DOT < yAt(880));
  assert.deepEqual([micro(yAt(704) + DOT), micro(yAt(876) - DOT)], [298.888889, 71.111111]);
  assert.ok(yAt(876) - 14 - 8.19 > 33, 'a name above the highest point stays below the title');
  const longest = `${'a'.repeat(16)} and ${'b'.repeat(16)} are beaten on both counts by ${'c'.repeat(16)}: less accurate, and dearer`;
  assert.deepEqual([longest.length, micro(LEFT + longest.length * CHAR)], [110, 721]);
});

// The sweep of the count tests, the same in both suites: the lesson's eight configurations with every target from 70.0
// to 88.0 in tenths; with the seconds of a reply of each but small 0.5, 1.0 or 1.5; with each name its own or stretched
// to 16 characters with x; and eight configurations c1 to c8 at the costs 0.40, 1.00, 1.60, 2.20, 2.80, 3.40, 4.60 and
// 5.80, whose accuracies rise along the costs from 72.0 to 87.0 but for two dearer than one of the first six, each 0.5
// or 1.5 below it, with the targets 77.0, 81.5 and 84.5, where the first of the two replies in 0.5 seconds and every
// other in 1.0.
const SWEEP_LESSON = [['small', 71.0, 0.40, 0.4], ['small-rag', 78.5, 0.55, 0.6], ['small-rag-8k', 79.0, 0.90, 0.9], ['medium', 80.5, 1.60, 0.7],
  ['medium-rag', 86.0, 1.90, 1.0], ['medium-rag-8k', 85.5, 2.60, 1.5], ['large', 84.0, 5.20, 0.8], ['large-rag', 86.4, 6.10, 1.2]];
const SWEEP_COSTS = [0.4, 1, 1.6, 2.2, 2.8, 3.4, 4.6, 5.8];
const SWEEP_RISE = [72, 75, 78, 80, 82, 84, 85.5, 87];
const SWEEP_DIPS = [0.5, 1.5];
const sweepInput = (target, rows) => ({
  target, configs: rows.map(([name, accuracy, cost]) => ({ name, accuracy, cost })),
  practice: { configs: rows.map(([name, accuracy, cost, seconds]) => ({ name, accuracy, cost, seconds })) },
});
const SWEEP = [];
for (let tenth = 700; tenth <= 880; tenth += 1) SWEEP.push(['targets', `a target of ${tenth / 10}`, sweepInput(tenth / 10, SWEEP_LESSON)]);
for (let code = 0; code < 3 ** 7; code += 1) {
  const seconds = [0.4, ...Array.from({ length: 7 }, (_, place) => [0.5, 1, 1.5][Math.floor(code / 3 ** place) % 3])];
  SWEEP.push(['seconds', `the seconds ${seconds.join(' ')}`, sweepInput(85, SWEEP_LESSON.map(([name, accuracy, cost], place) => [name, accuracy, cost, seconds[place]]))]);
}
for (let mask = 0; mask < 2 ** 8; mask += 1) {
  SWEEP.push(['names', `the names ${mask}`, sweepInput(85, SWEEP_LESSON.map(([name, ...rest], place) => [(mask >> place) & 1 ? name.padEnd(16, 'x') : name, ...rest]))]);
}
for (let winner = 0; winner < 6; winner += 1) {
  for (let first = winner + 1; first < 8; first += 1) {
    for (let second = first + 1; second < 8; second += 1) {
      for (const one of SWEEP_DIPS) {
        for (const other of SWEEP_DIPS) {
          for (const target of [77, 81.5, 84.5]) {
            const accuracy = SWEEP_RISE.map((value, place) => (place === first ? SWEEP_RISE[winner] - one : (place === second ? SWEEP_RISE[winner] - other : value)));
            SWEEP.push(['dips', `c${first + 1} ${one} and c${second + 1} ${other} below c${winner + 1}, a target of ${target}`,
              sweepInput(target, SWEEP_COSTS.map((cost, place) => [`c${place + 1}`, accuracy[place], cost, place === first ? 0.5 : 1]))]);
          }
        }
      }
    }
  }
}
// Every target from 70.0 to 88.0 for the lesson's configurations; every set of seconds of 0.5, 1.0 or 1.5 for all but
// small; every set of the lesson's names stretched to 16 characters; and every pair of configurations dearer than one of
// the first six of c1 to c8 and 0.5 or 1.5 below it, with the targets 77.0, 81.5 and 84.5: the model draws exactly
// those every condition holds of, worked out here, and refuses every other. Every caption is read at 60 characters a
// second at most, and the picture keeps every text and mark on the canvas, every text within 872 px, and all of them
// apart.
test('the further inputs: every set of configurations the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const swept = { targets: 0, seconds: 0, names: 0, dips: 0 };
  const allowed = { targets: 0, seconds: 0, names: 0, dips: 0 };
  const longest = { shipped: 0, beaten: 0, rule: 0, totals: 0, practice: 0 };
  let fastest = 0;
  for (const [kind, what, input] of SWEEP) {
    swept[kind] += 1;
    if (!drawable(input)) {
      assert.throws(() => buildTrace(input), (error) => error instanceof RangeError && error.message.startsWith(PREFIX), `${what}: refused`);
      continue;
    }
    allowed[kind] += 1;
    const replay = replayOf(input, null, what);
    traceHolds(replay.trace, input, what);
    claimsHold(input, what);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), what);
    for (const beat of replay.timeline.beats) fastest = Math.max(fastest, beat.caption.length / beat.duration);
    footOf(input, workedOut(input)).forEach(([text], index) => { longest[LINE_KINDS[index]] = Math.max(longest[LINE_KINDS[index]], text.length); });
    keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(swept, { targets: 181, seconds: 2187, names: 256, dips: 672 });
  assert.deepEqual(allowed, { targets: 45, seconds: 972, names: 24, dips: 160 }, 'the counts allowed');
  assert.deepEqual(longest, { shipped: 65, beaten: 107, rule: 75, totals: 68, practice: 89 }, 'the longest lines at the foot in the sweep');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
