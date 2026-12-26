// The lesson animation must replay the real measures: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, measure, alertShipped, reasons, longestGap, widestGap, seconds,
  X_ID, X_TOKENS, X0, X1, SPAN, X_SHIPPED, X_RULE, ROW_TOP, ROW, xOf, rowY, W, H } from '../scenarios/time-to-first-token-and-token-rate/visuals/streamTimingModel.js';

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
const drawn = (seconds_) => { const out = recorder(); drawScene(out.ctx, scene(seconds_)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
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
