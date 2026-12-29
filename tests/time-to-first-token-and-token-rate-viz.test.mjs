// The lesson animation must replay the real measures: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, measure, alertShipped, reasons, longestGap, widestGap, seconds,
  X_ID, X_TOKENS, X0, X1, SPAN, X_SHIPPED, X_RULE, ROW_TOP, ROW, xOf, rowY, W, H, PLAY } from '../scenarios/time-to-first-token-and-token-rate/visuals/streamTimingModel.js';
import { DROP, CLOSE_IN, RING_CLOSE, RING_HOLD, RING_FADE } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/time-to-first-token-and-token-rate/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('requests.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds_) => sceneAt(timeline, trace, data, seconds_);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { limits: LIMITS, requests: REQUESTS } = data;
const NAMES = REQUESTS.map(([name]) => name);
const MEASURES = { r01: [400, 47.5, 1200, 44], r02: [500, 50, 12300, 600], r03: [6200, 50, 7000, 48], r04: [500, 12.5, 16100, 200], r05: [300, 50, 1300, 60], r06: [600, 50, 9600, 470],
  r07: [400, 24, 12400, 300], r08: [null, null, null, 0], r09: [600, null, 600, 30], r10: [5800, 50, 13800, 425], r11: [300, 50, 1100, 50], r12: [7100, 48, 7600, 30] };
const SHIPPED = ['r02', 'r04', 'r06', 'r07', 'r10'];
const OURS = { r03: 'slow start', r04: 'slow flow', r08: 'no token', r10: 'slow start', r12: 'slow start' };
const GAPS = { r01: 300, r02: 2500, r03: 400, r04: 2000, r05: 500, r06: 1800, r07: 5200, r08: 0, r09: 0, r10: 2000, r11: 500, r12: 300 };
const INK = '#e9edf6', DIM = '#9aa5bd', BAR = '#3a4560', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
// The four measures another way: from the stream spread out token by token.
function measureAnotherWay(sent, chunks) {
  const tokens = chunks.flatMap(([arrived, count], number) => Array.from({ length: count }, () => [arrived, number]));
  if (tokens.length === 0) return [null, null, null, 0];
  const first = Math.min(...tokens.map(([arrived]) => arrived));
  const last = Math.max(...tokens.map(([arrived]) => arrived));
  const later = tokens.filter(([, number]) => number > 0).length;
  return [first - sent, last > first ? later / ((last - first) / 1000) : null, last - sent, tokens.length];
}
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds_, of = scene) => ({ ...of(seconds_), motion: undefined });
const drawn = (seconds_) => { const out = recorder(); drawScene(out.ctx, resting(seconds_)); return out; };
// The parts of one row: the line of the wait, the bar of the stream, the ticks of the chunks, and the mark of the practice variation.
const waitOf = (picture, place) => picture.rects.find((rect) => rect.h === 2 && near(rect.x, X0) && near(rect.y, rowY(place) + 10));
const barOf = (picture, place) => picture.rects.find((rect) => rect.h === 12 && near(rect.y, rowY(place) + 5) && rect.color !== AMBER);
const ticksOf = (picture, place) => picture.rects.filter((rect) => rect.w === 2 && rect.h === 16 && near(rect.y, rowY(place) + 3)).map((rect) => rect.x + 1);
const markOf = (picture, place) => picture.rects.find((rect) => rect.h === 12 && near(rect.y, rowY(place) + 5) && rect.color === AMBER);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  for (const [name, sent, chunks] of REQUESTS) {
    assert.deepEqual(measure(sent, chunks), MEASURES[name], name);
    const [first, rate, total, tokens] = measureAnotherWay(sent, chunks);
    assert.deepEqual([measure(sent, chunks)[0], measure(sent, chunks)[2], measure(sent, chunks)[3]], [first, total, tokens], `${name} token by token`);
    assert.ok(rate === null ? measure(sent, chunks)[1] === null : near(measure(sent, chunks)[1], rate), `${name}: its rate token by token`);
    assert.equal(longestGap(chunks), GAPS[name], `${name}: its longest gap`);
    assert.deepEqual(reasons(...measure(sent, chunks).slice(0, 2), LIMITS), OURS[name] ? [OURS[name]] : [], name);
  }
  assert.deepEqual(NAMES.filter((name, place) => alertShipped(MEASURES[name][2], LIMITS.total)), SHIPPED);
  assert.deepEqual([alertShipped(8001, 8000), alertShipped(8000, 8000), alertShipped(null, 8000)], [true, false, false]);
  assert.deepEqual([reasons(2001, 19.9, LIMITS), reasons(2000, 20, LIMITS), reasons(600, null, LIMITS), reasons(null, null, LIMITS)], [['slow start', 'slow flow'], [], [], ['no token']]);
  assert.deepEqual([measure(0, [[1000, 100], [2000, 50]])[1], measure(1000, [[1500, 7]]), measure(1000, [])], [50, [500, null, 500, 7], [null, null, null, 0]], 'the first chunk is left out of the flow');
  assert.deepEqual([longestGap([[100, 1], [900, 1], [1000, 1], [1300, 1]]), longestGap([[5000, 1], [5200, 1]]), longestGap([[500, 1]]), longestGap([])], [800, 200, 0, 0]);
  assert.deepEqual([widestGap([400, 2400, 7600, 9600, 12400]), widestGap([600]), widestGap([])], [[2400, 7600], null, null]);
  assert.deepEqual([REQUESTS.length, REQUESTS[6][0], REQUESTS[6][2].length], [12, 'r07', 5], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'total', 'shipped', 'first', 'rate', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 requests, each drawn from the moment it was sent', 'Here it runs from 0.6 s to 16.1 s', 'an alert fires above 8.0 s in total: 5 alerts. 3 of them are quiet with the two measures: r02, r06, r07',
    '3 requests wait more than 2.0 s, and r08 never gets a token', 'r04 flows at 12.5, under the limit of 20', 'Each way raises 5 alerts, and they agree on 2',
    'r07 is quiet, and stood still for 5.2 s']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 requests', 'the limits: 2.0 s to the first token, and 20 tokens a second; as shipped: 8.0 s in total', 'r02      600     0.5 s        50.0             12.3 s  alert       quiet',
    'r03      48      6.2 s        50.0             7.0 s   quiet       slow start', 'r08      0       none         none             none    quiet       no token',
    'r09      30      0.6 s        one chunk        0.6 s   quiet       quiet', 'as shipped:             5 alerts (r02 r04 r06 r07 r10)', 'with the two measures:  5 alerts (r03 r04 r08 r10 r12)',
    'an alert as shipped, and quiet with the two measures: r02 r06 r07', 'quiet as shipped, and an alert with the two measures: r03 r08 r12']) assert.ok(output.includes(printed), printed);
  for (const printed of ['a stream is stalled when two of its chunks are more than 3.0 s apart', 'r07      24.0             5.2 s        quiet                  stalled',
    'alerts with the gap as well: 6 (r03 r04 r07 r08 r10 r12)']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every request is a row: a line for its wait, a bar for its stream, and a tick where each chunk arrived', () => {
  const end = drawn(timeline.duration);
  REQUESTS.forEach(([name, sent, chunks], place) => {
    const [first, rate, total, tokens] = MEASURES[name];
    assert.ok(end.written.some((entry) => entry.text === name && near(entry.x, X_ID) && near(entry.y, rowY(place) + 15)), `${name}: named`);
    assert.ok(end.written.some((entry) => entry.text === `${tokens}` && near(entry.x, X_TOKENS) && near(entry.y, rowY(place) + 15)), `${name}: its tokens`);
    if (first === null) {
      assert.deepEqual([waitOf(end, place), barOf(end, place), ticksOf(end, place)], [undefined, undefined, []], `${name}: nothing to draw`);
      assert.ok(end.written.some((entry) => entry.text === 'no token arrived' && near(entry.x, X0) && near(entry.y, rowY(place) + 15) && entry.color === RED), `${name}: said in words`);
      return;
    }
    const wait = waitOf(end, place);
    assert.ok(near(wait.w, xOf(first) - X0), `${name}: the wait is as long as the time to its first token`);
    assert.equal(wait.color, first > LIMITS.first ? RED : DIM, `${name}: the color of its wait`);
    const bar = barOf(end, place);
    assert.ok(near(bar.x, xOf(first)) && near(bar.w, Math.max(2, xOf(total) - xOf(first))), `${name}: the bar runs from the first token to the last`);
    assert.equal(bar.color, rate !== null && rate < LIMITS.rate ? RED : BAR, `${name}: the color of its bar`);
    const ticks = ticksOf(end, place);
    assert.equal(ticks.length, chunks.length, `${name}: one tick for each chunk`);
    chunks.forEach(([arrived], index) => assert.ok(near(ticks[index], xOf(arrived - sent)), `${name}: tick ${index} at its time`));
    assert.ok(end.written.some((entry) => entry.text === seconds(total) && near(entry.x, xOf(total) + 10) && near(entry.y, rowY(place) + 15)), `${name}: its total`);
  });
  assert.deepEqual([xOf(0), xOf(SPAN), rowY(0), rowY(1) - rowY(0)], [X0, X1, ROW_TOP, ROW]);
  assert.ok(Math.max(...Object.values(MEASURES).map((values) => values[2] ?? 0)) < SPAN, 'every stream ends on the axis');
  const early = drawn(endOf('intro'));
  assert.ok(REQUESTS.every(([name], place) => MEASURES[name][0] === null || (waitOf(early, place).color === DIM && barOf(early, place).color === BAR)), 'at first no wait and no bar is red');
  assert.ok(early.written.some((entry) => entry.text === 'no token arrived' && entry.color === DIM));
});

test('the two limits are lines on the axis, and beside every row stand the alert as shipped and the reason of the two measures', () => {
  const end = drawn(timeline.duration);
  const lines = end.rects.filter((rect) => rect.w === 1 && rect.h > 100);
  assert.deepEqual(lines.map((rect) => [rect.x, rect.color]).sort((one, other) => one[0] - other[0]), [[xOf(LIMITS.first), GREEN], [xOf(LIMITS.total), RED]]);
  REQUESTS.forEach(([name], place) => {
    const [first, rate, total] = MEASURES[name];
    const shipped = end.written.filter((entry) => near(entry.x, X_SHIPPED) && near(entry.y, rowY(place) + 15));
    assert.deepEqual(shipped.map((entry) => [entry.text, entry.color]), [SHIPPED.includes(name) ? ['alert', RED] : ['quiet', DIM]], `${name}: as shipped`);
    const ours = end.written.filter((entry) => near(entry.x, X_RULE) && near(entry.y, rowY(place) + 15));
    assert.deepEqual(ours.map((entry) => [entry.text, entry.color]), [OURS[name] ? [OURS[name], GREEN] : ['quiet', DIM]], `${name}: with the two measures`);
    // What the picture shows is what each way says: a bar that ends beyond the red line, and a wait that crosses the green one.
    if (total !== null) assert.equal(xOf(total) > xOf(LIMITS.total), SHIPPED.includes(name), `${name}: beyond the line of what shipped`);
    if (first !== null) assert.equal(xOf(first) > xOf(LIMITS.first), OURS[name] === 'slow start', `${name}: beyond the line of the first token`);
  });
  // The practice variation marks the longest gap of the one stream that stood still.
  const marks = REQUESTS.map((request, place) => markOf(end, place));
  assert.deepEqual(marks.map((mark) => Boolean(mark)), NAMES.map((name) => name === 'r07'));
  assert.ok(near(marks[6].x, xOf(2400)) && near(marks[6].w, xOf(7600) - xOf(2400)), 'from the chunk before the pause to the chunk after it');
  assert.equal(REQUESTS.some((request, place) => markOf(drawn(endOf('totals')), place)), false, 'and only in the last step');
});

test('the steps come in order: the streams, the totals, what shipped, the first token, the rate, and then the reasons', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.totals > 0) assert.ok(near(now.listed, 12), where);
    if (now.totalLimit > 0) assert.ok(near(now.totals, 12), where);
    if (now.shippedRows > 0) assert.equal(now.totalLimit, 1, `the limit is drawn before an alert is written ${where}`);
    if (now.firstLimit > 0) assert.ok(near(now.shippedRows, 12) && now.shippedLine === 1, where);
    if (now.slowStarts > 0) assert.equal(now.firstLimit, 1, where);
    if (now.slowFlows > 0) assert.equal(now.slowStarts, 1, where);
    if (now.ruleRows > 0) assert.equal(now.slowFlows, 1, where);
    if (now.ruleLine > 0) assert.ok(near(now.ruleRows, 12), where);
    if (now.gapMark > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.ok(now.gapMark > 0, where);
  }
  const shipped = drawn(endOf('shipped'));
  assert.ok(shipped.written.some((entry) => near(entry.x, X_SHIPPED) && entry.text === 'alert') && !shipped.written.some((entry) => near(entry.x, X_RULE)), 'no reason while what shipped is told');
  assert.equal(shipped.rects.filter((rect) => rect.w === 1 && rect.h > 100).length, 1, 'and only its own limit');
  const first = drawn(endOf('first'));
  assert.ok(REQUESTS.every(([name], place) => MEASURES[name][0] === null || barOf(first, place).color === BAR), 'no bar is red before the rate is told');
});

test('the final scene holds every row, both limits, every alert, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.listed, end.totals, end.totalLimit, end.shippedRows, end.firstLimit, end.slowStarts, end.slowFlows, end.ruleRows, end.shippedLine, end.ruleLine, end.gapMark, end.practiceLine], [12, 12, 1, 12, 1, 1, 1, 12, 1, 1, 1, 1]);
  assert.deepEqual([end.limits, end.shipped, end.ours, end.practice], [{ total: 8000, first: 2000, rate: 20, gap: 3000 }, SHIPPED, Object.keys(OURS), { alerts: ['r03', 'r04', 'r07', 'r08', 'r10', 'r12'], stalled: ['r07'] }]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.listed, now.totals, now.totalLimit, now.shippedRows, now.firstLimit, now.slowStarts, now.slowFlows, now.ruleRows, now.shippedLine, now.ruleLine, now.gapMark, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['twelve streamed answers, each on the clock of its own request', 'request', 'tokens', 'seconds since the request was sent', 'as shipped', 'with the two measures',
    '2.0 s to the first token', '8.0 s in total', '0', '4', '8', '12', '16',
    'as shipped, by the total time: 5 alerts, and 3 of them are quiet with the two measures (r02 r06 r07)',
    'with the two measures: 5 alerts, each with its reason, and 3 of them were quiet as shipped (r03 r08 r12)',
    'practice: the longest gap finds r07, which stood still for 5.2 s at an average of 24.0 tokens a second',
    'waiting for the first token', 'the stream, with a tick for each chunk', 'beyond a limit']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text === 'alert').length, texts.filter((text) => text === 'slow start').length, texts.filter((text) => text === 'quiet').length], [5, 3, 7 + 7]);
});

// ---------------------------------------------------------------- motion

const movingAt = (seconds_, of = scene) => frame(W, H, of, drawScene, seconds_);
const restingAt = (seconds_, of = scene) => frame(W, H, (moment) => resting(moment, of), drawScene, seconds_);
const when = (kind, local) => beatOf(kind).start + local;
// Every 0.02 s of a step, and its very last moment.
const momentsIn = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, movingAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, movingAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// Values that go one way to `to`, slowly at first and at the end, with no jump, the last of them `soon` seconds after
// the first. Gives when they started.
const eased = (items, values, to, what, soon) => {
  const steps = values.slice(1).map((value, k) => Math.abs(value - values[k])), peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} moves smoothly, with no jump`));
  assert.ok(steps[0] < steps[peak] / 2, `${what} starts slowly, as an eased run does, and not at an even pace`);
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items[values.findIndex((value) => within(value, to))][0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds`);
  return items[0][0];
};
// A part that rises DROP px into its place at `y` as it fades in, in `soon` seconds: the time it takes to fade in.
const rises = (items, y, what, soon) => {
  const values = items.map(([, item]) => item.y), alphas = items.map(([, item]) => item.alpha);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values.map((value) => -value), what);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1 && new Set(values.map((value) => value.toFixed(2))).size >= 5 && within(values[0], y + DROP, 1) && within(values.at(-1), y), `${what} rises from ${y + DROP} to ${y} as it fades in`);
  return eased(items, values, y, what, soon);
};
// A length that grows from nothing to `size` in `soon` seconds.
const grows = (items, size, what, soon) => {
  const values = items.map(([, value]) => value);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values, what);
  assert.ok(values[0] < size / 20 && within(values.at(-1), size) && new Set(values.map((value) => value.toFixed(2))).size >= 5, `${what} grows from nothing to ${size}`);
  return eased(items, values, size, what, soon);
};
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x) && item.y >= y && item.y <= y + DROP);
const soonAs = (t, kind, local) => assert.ok(within(t, when(kind, local), 0.03), `at ${local} seconds into ${kind}, not at ${t}`);
// The ring drawn around [x, y, w, h], if one is: a stroke with the middle of that box.
const ringAround = ([x, y, w, h]) => (picture) => picture.paths.find((item) => item.kind === 'stroke' && within(item.box[0] + item.box[2], 2 * x + w) && within(item.box[1] + item.box[3], 2 * y + h));
// Rings [box, moment, colour], each from its moment in the step that begins at `start`: it closes from CLOSE_IN px out in
// RING_CLOSE seconds, holds, fades, and is gone RING_HOLD + RING_FADE seconds after it came; and at every moment there
// are as many rings as come and are not yet gone.
const ringsOn = (moments, expected, start, what) => {
  for (const [[x, y, w, h], local, color] of expected) {
    const from_ = start + local, rings = track(moments, ringAround([x, y, w, h]));
    assert.ok(rings.length > 0 && rings.every(([, item]) => item.color === color), `${what}: a ring of ${color} around ${[x, y, w, h]}`);
    assert.ok(within(rings[0][0], from_, 0.03), `${what}: the ring comes at ${from_}, not at ${rings[0][0]}`);
    for (const [t, item] of rings) {
      const [x0, y0, x1, y1] = item.box, out = x - x0;
      assert.ok(out >= -1e-9 && out <= CLOSE_IN + 1e-9 && within(y0, y - out) && within(x1, x + w + out) && within(y1, y + h + out), `${what}: the ring is around its box at ${t.toFixed(2)}`);
    }
    const outs = rings.map(([, item]) => x - item.box[0]), alphas = rings.map(([, item]) => item.alpha);
    oneWay(outs.map((out) => -out), 'the ring closing in');
    assert.ok(within(outs[0], CLOSE_IN, 0.5) && within(rings.find(([, item]) => within(x - item.box[0], 0))[0] - rings[0][0], RING_CLOSE, 0.03), `${what}: it closes from 6 px out in 0.3 seconds`);
    oneWay(alphas.map((alpha) => -alpha), 'the ring fading');
    const gone = from_ + RING_HOLD + RING_FADE;
    assert.ok(alphas[0] === 1 && rings.at(-1)[0] < gone && rings.at(-1)[0] > gone - 0.03, `${what}: it is gone 0.75 seconds after it came`);
  }
  for (const [t, picture] of moments) {
    const live = expected.map(([, local]) => t - start - local);
    if (live.some((since) => Math.abs(since) < 1e-6 || Math.abs(since - RING_HOLD - RING_FADE) < 1e-6)) continue;
    assert.equal(picture.paths.length, live.filter((since) => since > 0 && since < RING_HOLD + RING_FADE).length, `${what}: as many rings as come and are not gone at ${t.toFixed(2)}`);
  }
};
// The rings of a run in one step, worked out from its measures: red on the part of each bar past the limit of the total
// time as its alert comes; green on each wait past the limit of the first token and on the words of a request with no
// token as the waits turn red, and on each bar that flows too slowly as it turns red; and white on both answers of each
// request on which both ways alert.
const ringsOf = (traced, kind) => {
  const out = [], rows = traced.requests.length, { limits } = traced;
  traced.requests.forEach((row, place) => {
    const y = rowY(place) + 3, past = (from, to) => [xOf(from), y, xOf(to) - xOf(from), 16];
    if (kind === 'shipped' && row.total !== null && row.total > limits.total) out.push([past(limits.total, row.total), 1.2 + 1.6 * place / rows, RED]);
    if (kind === 'first' && row.first === null) out.push([[X0 - 4, y, 110, 16], 1.2, GREEN]);
    if (kind === 'first' && row.first !== null && row.first > limits.first) out.push([past(limits.first, row.first), 1.2, GREEN]);
    if (kind === 'rate' && row.rate !== null && row.rate < limits.rate) out.push([past(row.first, row.total), 0.6, GREEN]);
    if (kind === 'totals' && row.total > limits.total && row.reasons.length > 0) out.push([[X_SHIPPED - 6, y, X_RULE - X_SHIPPED + 84, 16], 0.5, INK]);
  });
  return out;
};
const rounded = (rings) => rings.map(([box, local, color]) => [box.map((value) => Math.round(value * 100) / 100), Math.round(local * 1000) / 1000, color]);
// Each stream of a run plays out on the clock of its request from the moment its row comes in, ten seconds of it in each
// second: at every moment its wait reaches the time played so far or its first token, its bar runs from the first token
// to the time played or its last chunk, and it has a tick for each chunk that has arrived.
const playsOut = (moments, traced, start) => traced.requests.forEach((row, place) => {
  if (row.first === null) return;
  const from_ = start + 0.4 + 2 * place / traced.requests.length;
  let seen = 0;
  for (const [t, picture] of moments) {
    if (t <= from_ + 1e-6) continue;
    const played = Math.min(SPAN, (t - from_) * 10000), where = `${row.request} at ${t.toFixed(2)}`;
    const wait = waitOf(picture, place), bar = barOf(picture, place), ticks = ticksOf(picture, place);
    assert.ok(wait && within(wait.w, xOf(Math.min(row.first, played)) - X0, 1e-6), `${where}: the wait reaches ${Math.min(row.first, played)} ms`);
    if ([row.first, ...row.offsets].some((value) => Math.abs(value - played) < 0.01)) continue;
    assert.equal(Boolean(bar), played > row.first, `${where}: the bar comes with the first token`);
    if (bar) assert.ok(within(bar.x, xOf(row.first)) && within(bar.w, Math.max(2, xOf(Math.min(row.total, played)) - xOf(row.first)), 1e-6), `${where}: the bar runs to ${Math.min(row.total, played)} ms`);
    assert.deepEqual(ticks.map((x) => Math.round(x * 1e6)), row.offsets.filter((offset) => offset < played).map((offset) => Math.round(xOf(offset) * 1e6)), `${where}: a tick for each chunk that has arrived`);
    seen += 1;
  }
  assert.ok(seen > 10, `${row.request}: seen as it plays`);
});
const other = (requests) => { const given = { ...data, requests }; const traced = buildTrace(given); const line = buildTimeline(traced); return { traced, line, of: (seconds_) => sceneAt(line, traced, given, seconds_) }; };
const SHIPPED_LINE = 'as shipped, by the total time: 5 alerts, and 3 of them are quiet with the two measures (r02 r06 r07)';
const RULE_LINE = 'with the two measures: 5 alerts, each with its reason, and 3 of them were quiet as shipped (r03 r08 r12)';
const PRACTICE_LINE = 'practice: the longest gap finds r07, which stood still for 5.2 s at an average of 24.0 tokens a second';
// A limit: a line down the rows at its time, in its color.
const limitOf = (milliseconds, color) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.w === 1 && rect.color === color && rect.x === xOf(milliseconds) && rect.y === ROW_TOP - 4);

test('in motion each stream plays out on the clock of its request as its row comes in, ten times as fast as it ran: the wait grows to the first token, then the bar to the last chunk, with a tick as each chunk arrives', () => {
  const moments = momentsIn(beatOf('intro'));
  assert.deepEqual([PLAY, SPAN / PLAY], [1.7, 10000], 'the 17 seconds of the axis in 1.7 seconds: ten seconds of a stream in each second');
  playsOut(moments, trace, beatOf('intro').start);
  trace.requests.forEach((row, place) => {
    const turn = 0.4 + 2 * place / 12, y = rowY(place) + 15;
    soonAs(rises(track(moments, textAt(row.request, X_ID, y)), y, `${row.request}: its name`, 2 / 12), 'intro', turn);
    soonAs(rises(track(moments, textAt(`${row.tokens}`, X_TOKENS, y)), y, `${row.request}: its tokens`, 2 / 12), 'intro', turn);
    if (row.first === null) soonAs(rises(track(moments, textAt('no token arrived', X0, y)), y, `${row.request}: no token`, 2 / 12), 'intro', turn);
  });
  const r04 = track(moments, (picture) => barOf(picture, 3));
  assert.ok(within(r04[0][0], when('intro', 0.9 + 0.05), 0.03) && within(r04.find(([, bar]) => within(bar.w, xOf(16100) - xOf(500)))[0], when('intro', 0.9 + 1.61), 0.03), 'the stream of r04 runs from its first token at 0.5 s to its last chunk at 16.1 s, played in 1.56 seconds');
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('in motion the total of each stream rises in beside its bar, one after another', () => {
  const moments = momentsIn(beatOf('total'));
  trace.requests.forEach((row, place) => {
    if (row.total !== null) soonAs(rises(track(moments, textAt(seconds(row.total), xOf(row.total) + 10, rowY(place) + 15)), rowY(place) + 15, `${row.request}: its total`, 1.6 / 12), 'total', 0.5 + 1.6 * place / 12);
  });
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('in motion the limit of what shipped grows down the rows as it fades in, and as each alert rises in a red ring closes on the part of its bar past 8 seconds', () => {
  const moments = momentsIn(beatOf('shipped'));
  soonAs(grows(track(moments, limitOf(LIMITS.total, RED)).map(([t, rect]) => [t, rect.h]), rowY(12) - ROW_TOP + 4, 'the line of 8.0 s', 0.6), 'shipped', 0.4);
  soonAs(rises(track(moments, textAt('8.0 s in total', xOf(LIMITS.total) + 4, 76)), 76, 'its words', 0.6), 'shipped', 0.4);
  trace.requests.forEach((row, place) => soonAs(rises(track(moments, textAt(row.shipped ? 'alert' : 'quiet', X_SHIPPED, rowY(place) + 15)), rowY(place) + 15, `${row.request}: as shipped`, 1.6 / 12), 'shipped', 1.2 + 1.6 * place / 12));
  soonAs(rises(track(moments, textAt(SHIPPED_LINE, X_ID, 390)), 390, 'the result as shipped', 0.5), 'shipped', 3.4);
  assert.deepEqual(rounded(ringsOf(trace, 'shipped')), [[[355.88, 109, 121.41, 16], 1.333, RED], [[355.88, 153, 228.71, 16], 1.6, RED], [[355.88, 197, 45.18, 16], 1.867, RED], [[355.88, 219, 124.24, 16], 2, RED], [[355.88, 285, 163.76, 16], 2.4, RED]],
    'on r02, r04, r06, r07 and r10, from 8 seconds to the end of each stream');
  ringsOn(moments, ringsOf(trace, 'shipped'), beatOf('shipped').start, 'as shipped');
});

test('in motion the limit of the first token grows down the rows, and as the slow waits turn red a green ring closes on each of them past 2 seconds, and on the request that never got a token', () => {
  const moments = momentsIn(beatOf('first'));
  soonAs(grows(track(moments, limitOf(LIMITS.first, GREEN)).map(([t, rect]) => [t, rect.h]), rowY(12) - ROW_TOP + 4, 'the line of 2.0 s', 0.6), 'first', 0.4);
  soonAs(rises(track(moments, textAt('2.0 s to the first token', xOf(LIMITS.first) + 4, 76)), 76, 'its words', 0.6), 'first', 0.4);
  assert.deepEqual(rounded(ringsOf(trace, 'first')).map(([box, local, color]) => [box[1], local, color]), [[131, 1.2, GREEN], [241, 1.2, GREEN], [285, 1.2, GREEN], [329, 1.2, GREEN]], 'on r03, r08, r10 and r12');
  ringsOn(moments, ringsOf(trace, 'first'), beatOf('first').start, 'the first token');
});

test('in motion a green ring closes on the bar of r04 as it turns red, and then the reason of each request rises in, one after another', () => {
  const moments = momentsIn(beatOf('rate'));
  assert.deepEqual(rounded(ringsOf(trace, 'rate')), [[[144.12, 153, 440.47, 16], 0.6, GREEN]], 'on the stream of r04, from its first token to its last chunk');
  ringsOn(moments, ringsOf(trace, 'rate'), beatOf('rate').start, 'the rate');
  trace.requests.forEach((row, place) => soonAs(rises(track(moments, textAt(row.reasons.length > 0 ? row.reasons.join(' and ') : 'quiet', X_RULE, rowY(place) + 15)), rowY(place) + 15, `${row.request}: its reason`, 1.6 / 12), 'rate', 1.6 + 1.6 * place / 12));
  soonAs(rises(track(moments, textAt(RULE_LINE, X_ID, 408)), 408, 'the result with the two measures', 0.5), 'rate', 3.6);
});

test('in motion a white ring closes on both answers of each request on which both ways alert, as the step says that they agree on two', () => {
  const moments = momentsIn(beatOf('totals'));
  assert.deepEqual(rounded(ringsOf(trace, 'totals')), [[[634, 153, 174, 16], 0.5, INK], [[634, 285, 174, 16], 0.5, INK]], 'on r04 and r10');
  ringsOn(moments, ringsOf(trace, 'totals'), beatOf('totals').start, 'the totals');
});

test('in motion the gap of r07 grows from the chunk before its pause to the chunk after it, and the practice line rises in', () => {
  const moments = momentsIn(beatOf('practice'));
  const gap = track(moments, (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.color === AMBER && rect.x === xOf(2400) && rect.y === rowY(6) + 5));
  soonAs(grows(gap.map(([t, rect]) => [t, rect.w]), xOf(7600) - xOf(2400), 'the gap of r07', 0.8), 'practice', 0.5);
  soonAs(rises(track(moments, textAt(PRACTICE_LINE, X_ID, 426)), 426, 'the practice line', 0.5), 'practice', 1.0);
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('with motion off nothing moves: every text and box drawn at any moment stands where it stands when one of the steps ends, and only its strength changes', () => {
  const place = { texts: (item) => [item.text, item.x, item.y], rects: (item) => [item.x, item.y, item.w, item.h] };
  const known = Object.fromEntries(Object.keys(place).map((key) => [key, new Set()]));
  for (const beat of timeline.beats) {
    const end = restingAt(beat.start + beat.duration - 1e-6);
    for (const [key, of] of Object.entries(place)) end[key].forEach((item) => known[key].add(JSON.stringify(of(item))));
  }
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration));
    assert.equal(picture.paths.length, 0, 'no ring');
    for (const [key, of] of Object.entries(place)) {
      for (const item of picture[key]) if (item.alpha > 0) assert.ok(known[key].has(JSON.stringify(of(item))), `${key} at ${t.toFixed(2)} s: ${JSON.stringify(of(item))} stands where it stands when a step ends`);
    }
  }
});

test('every step ends on the picture at rest: every stream has played out or not yet begun, and no ring is left', () => {
  assert.deepEqual([DROP, PLAY], [8, 1.7], 'a text rises 8 px into its place, and a stream plays out along the axis in 1.7 seconds');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.ok(motion.played.length === 12 && motion.played.every((value) => value === 0 || value === 1) && motion.rings.length === 0, `${beat.kind}: every stream has played out or not yet begun`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other inputs too every step ends on the picture at rest, each stream plays out on its clock at its turn, and each ring closes on what its step finds', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const cases = [other([['a1', 1000, [[1300, 10], [1800, 20], [2300, 10]]], ['a2', 0, [[3000, 5], [4000, 5], [9000, 10]]], ['a3', 500, []], ['a4', 0, [[200, 100], [10200, 100]]]]),
    other([['b1', 0, [[500, 10], [4000, 10]]], ['b2', 0, [[2500, 50], [9000, 50]]]])];
  assert.deepEqual(cases.map(({ traced }) => traced.requests.map((row) => [row.request, row.shipped, row.reasons.join(' and ')])), [[['a1', false, ''], ['a2', true, 'slow start and slow flow'], ['a3', false, 'no token'], ['a4', true, 'slow flow']], [['b1', false, 'slow flow'], ['b2', true, 'slow start and slow flow']]]);
  for (const { traced, line, of } of cases) {
    const what = traced.requests.map((row) => row.request).join(' '), beatIn = (kind) => line.beats.find((beat) => beat.kind === kind);
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(movingAt(end, of)), picture(restingAt(end, of)), `${what}, ${beat.kind}: the picture at rest`);
    }
    playsOut(momentsIn(beatIn('intro'), of), traced, beatIn('intro').start);
    for (const kind of ['shipped', 'first', 'rate', 'totals']) ringsOn(momentsIn(beatIn(kind), of), ringsOf(traced, kind), beatIn(kind).start, `${what}, ${kind}`);
  }
});
