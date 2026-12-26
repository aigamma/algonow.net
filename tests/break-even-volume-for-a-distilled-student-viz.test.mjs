// The lesson animation must replay the real sums: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, requestCost, blendedCost, oneTimeCost, breakEven, months, dollars,
  X_LABEL, Y_TOP, Y_BOTTOM, PANELS, xOf, yOf, W, H } from '../scenarios/break-even-volume-for-a-distilled-student/visuals/breakEvenModel.js';

const at = (relative) => new URL(`../scenarios/break-even-volume-for-a-distilled-student/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('costs.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', TEACHER = '#8696b8', GREEN = '#62d98a', RED = '#e2606c';
const near = (one, other, slack = 1e-6) => Math.abs(one - other) < slack;
const round = (value, places) => Math.round(value * 10 ** places) / 10 ** places;
// The first whole month at the end of which all the bills with the student are no higher than all the bills with the teacher alone. The bills are added up month after month.
function firstMonthRepaid(volume, escalated, hosting = 0) {
  const teacher = volume * (data.tokensIn * data.teacher.in + data.tokensOut * data.teacher.out) / 1e6;
  const student = volume * ((data.tokensIn * data.student.in + data.tokensOut * data.student.out) / 1e6) + escalated * teacher + hosting;
  let paidTeacher = 0;
  let paidStudent = data.examples * (teacher / volume) + Object.values(data.project).reduce((sum, cost) => sum + cost, 0);
  for (let month = 1; month <= 1200; month += 1) {
    paidTeacher += teacher;
    paidStudent += student;
    if (paidStudent <= paidTeacher + 1e-9) return month;
  }
  return null;
}
// A context that writes down the text, the lines, and the circles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const lines = [];
  const circles = [];
  const state = { globalAlpha: 1 };
  let path = [];
  let arcs = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'beginPath') { path = []; arcs = []; }
      if (name === 'moveTo' || name === 'lineTo') path.push([args[0], args[1]]);
      if (name === 'arc') arcs.push({ x: args[0], y: args[1], r: args[2] });
      if (name === 'stroke') lines.push({ from: path[0], to: path[path.length - 1], color: state.strokeStyle });
      if (name === 'fill') for (const piece of arcs) circles.push({ ...piece, color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, lines, circles };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The line of one bill in one chart: it starts on the left edge of that chart.
const lineOf = (picture, index, color) => picture.lines.find((entry) => entry.color === color && near(entry.from[0], PANELS[index].x0) && entry.from[1] < 400);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const teacher = requestCost(data.teacher, data);
  assert.deepEqual([round(teacher, 8), round(requestCost(data.student, data), 10), round(oneTimeCost(data), 2), round(1e6 * blendedCost(0.15, data), 2)], [0.00228, 0.0000748, 4886.8, 416.8]);
  assert.deepEqual([0, 0.15, 0.5, 0.9].map((share) => Math.round(breakEven(share, data))), [2216035, 2622799, 4587683, 31898172]);
  assert.deepEqual([breakEven(0.97, data), breakEven(1, data), months(40000, 0.97, data), breakEven(1 - requestCost(data.student, data) / teacher, data)], [null, null, null, null]);
  for (const volume of [10000, 40000, 200000, 2000000]) {
    for (const share of [0, 0.05, 0.15, 0.5, 0.9, 0.97]) {
      for (const hosting of [0, 60]) {
        const got = months(volume, share, data, hosting);
        const want = firstMonthRepaid(volume, share, hosting);
        if (got === null || got > 1200) assert.equal(want, null, `${volume} requests, ${share} escalated, ${hosting} for a server`);
        else assert.equal(Math.ceil(got - 1e-9), want, `${volume} requests, ${share} escalated, ${hosting} for a server`);
      }
    }
  }
  assert.deepEqual([round(months(40000, 0.15, data), 1), round(months(2000000, 0.05, data), 1), round(months(40000, 0.15, data, 60), 1), months(40000, 0.15, data, 80)], [65.6, 1.2, 336.4, null]);
  assert.deepEqual([dollars(4886.8), dollars(-0.256), dollars(0), dollars(2280), dollars(-1234.5)], ['$4,886.80', '-$0.26', '$0.00', '$2,280.00', '-$1,234.50']);
  assert.deepEqual([data.features.length, data.teacher, data.hosting], [3, { in: 3, out: 15 }, 60], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'project', 'routing', 'spam', 'legal', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A million requests cost $2,280.00 with the teacher and $74.80 with the student alone: 30 times less', 'The project costs $4,886.80 once: $136.80 for the teacher\'s labels, and $4,750.00',
    'Ticket routing: $91.20 a month with the teacher, $16.67 with the student. The two bills meet after 65.6 months', 'The spam filter: $4,560.00 a month against $377.60. The two bills meet after 1.2 months',
    'Legal review hands 97% of its requests to the teacher. A month with the student costs $0.26 more', 'three answers: 65.6 months, 1.2 months, and never', 'costs $60.00 a month. Ticket routing then takes 336.4 months']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['one request: 700 tokens in, 12 tokens out', 'a million requests cost $2,280.00 with the teacher, and $74.80 with the student alone',
    'the project costs $4,886.80 once; $136.80 of that are the teacher\'s labels for 60,000 tickets', 'as shipped: the student is cheaper for each request, so it pays for itself',
    'ticket routing  40,000            15%        $74.53         2,622,800 requests   65.6', 'spam filter     2,000,000         5%         $4,182.40      2,336,841 requests   1.2',
    'legal review    40,000            97%        -$0.26         never                none']) assert.ok(output.includes(printed), printed);
  for (const printed of ['the server of the student costs $60.00 a month, whatever the volume', 'ticket routing  $74.53         $14.53            336.4', 'spam filter     $4,182.40      $4,122.40         1.2',
    'legal review    -$0.26         -$60.26           none']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('in each chart the bill with the teacher rises from nothing, and the bill with the student from the cost of the project', () => {
  const end = drawn(timeline.duration);
  PANELS.forEach((panel, index) => {
    const feature = trace.features[index];
    const teacher = lineOf(end, index, TEACHER);
    const student = lineOf(end, index, INK);
    assert.ok(near(teacher.from[1], yOf(panel, 0)) && near(teacher.to[0], panel.x1) && near(teacher.to[1], yOf(panel, feature.teacherMonth * panel.months), 1e-3), `${feature.name}: the bill with the teacher`);
    assert.ok(near(student.from[1], yOf(panel, trace.project.total), 1e-3) && near(student.to[0], panel.x1) && near(student.to[1], yOf(panel, trace.project.total + feature.studentMonth * panel.months), 1e-3), `${feature.name}: the bill with the student`);
    assert.ok(feature.teacherMonth * panel.months < panel.dollars && trace.project.total < panel.dollars, `${feature.name}: both bills stay inside the chart`);
    assert.ok(end.circles.some((circle) => circle.r === 4 && near(circle.x, panel.x0) && near(circle.y, yOf(panel, trace.project.total), 1e-3)), `${feature.name}: a dot where the bill with the student starts`);
    assert.ok(end.written.some((entry) => entry.text === `${feature.name}: ${feature.volume.toLocaleString('en-US')} requests a month` && near(entry.x, panel.x0)), `${feature.name}: named with its volume`);
  });
  assert.deepEqual([xOf(PANELS[0], 0), xOf(PANELS[0], 72), yOf(PANELS[0], 0), yOf(PANELS[0], 7000), xOf(PANELS[1], 3), yOf(PANELS[1], 14000)], [86, 430, Y_BOTTOM, Y_TOP, 860, Y_TOP]);
  assert.ok(PANELS[0].x1 < PANELS[1].x0 - 60, 'the two charts stand apart');
  const early = drawn(endOf('project'));
  assert.deepEqual([early.lines.filter((entry) => entry.from[1] < 400).length, early.circles.filter((circle) => circle.r === 4).length], [0, 2], 'before a bill is drawn there are only the two starting points');
});

test('the green dot stands where the two bills meet, at the month of the break-even', () => {
  const end = drawn(timeline.duration);
  PANELS.forEach((panel, index) => {
    const feature = trace.features[index];
    const dots = end.circles.filter((circle) => circle.color === GREEN && circle.x >= panel.x0 && circle.x <= panel.x1 && circle.y < 400);
    assert.equal(dots.length, 1, `${feature.name}: one month in which the project is repaid`);
    assert.ok(near(dots[0].x, xOf(panel, feature.months), 1e-3), `${feature.name}: at its month`);
    assert.ok(near(dots[0].y, yOf(panel, feature.teacherMonth * feature.months), 1e-2) && near(dots[0].y, yOf(panel, trace.project.total + feature.studentMonth * feature.months), 1e-2), `${feature.name}: on both bills`);
    assert.ok(end.written.some((entry) => entry.text === `repaid after ${feature.months.toFixed(1)} months` && entry.color === GREEN), `${feature.name}: said in words`);
  });
  // The bills grow month after month, and the dot appears when they have met.
  const routing = beatOf('routing');
  const half = drawn(routing.start + 0.5 + 1.3);
  const line = lineOf(half, 0, TEACHER);
  assert.ok(near(line.to[0], xOf(PANELS[0], 36), 1e-3), 'half of the six years are drawn half way through');
  assert.equal(half.circles.filter((circle) => circle.color === GREEN && circle.y < 400).length, 0, 'and the bills have not met yet');
  assert.ok(end.written.some((entry) => entry.color === RED && entry.text.startsWith('legal review, 97% escalated: $91.20 a month with the teacher, $91.46 with the student')), 'the feature that is never repaid has no chart');
});

test('the steps come in order: the prices, the project, ticket routing, the spam filter, and then legal review', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.start > 0) assert.equal(now.prices, 1, where);
    if (now.progress[0] > 0) assert.equal(now.start, 1, `a bill is drawn after its starting point ${where}`);
    if (now.progress[1] > 0) assert.equal(now.progress[0], 1, where);
    if (now.legalLine > 0) assert.equal(now.progress[1], 1, where);
    if (now.shippedLine > 0) assert.equal(now.legalLine, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const routing = drawn(endOf('routing'));
  assert.ok(lineOf(routing, 0, TEACHER) && !lineOf(routing, 1, TEACHER), 'the spam filter is not drawn while ticket routing is told');
  assert.ok(!routing.written.some((entry) => entry.text.startsWith('legal review')), 'and nothing about legal review yet');
});

test('the final scene holds both charts, the feature that is never repaid, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.prices, end.start, end.progress, end.legalLine, end.shippedLine, end.ruleLine, end.practiceLine, end.hosting], [1, 1, [1, 1], 1, 1, 1, 1, 60]);
  assert.deepEqual(end.features.map((feature) => [feature.name, feature.requests, feature.months === null ? null : round(feature.months, 1), feature.withServer === null ? null : round(feature.withServer, 1)]),
    [['ticket routing', 2622800, 65.6, 336.4], ['spam filter', 2336841, 1.2, 1.2], ['legal review', null, null, null]]);
  assert.deepEqual([end.perMillion, end.project], [{ teacher: 2280, student: 74.8 }, { labels: 136.8, rest: 4750, total: 4886.8 }]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.prices, now.start, ...now.progress, now.legalLine, now.shippedLine, now.ruleLine, now.practiceLine];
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
  for (const needed of ['fillRect', 'fillText', 'moveTo', 'lineTo', 'stroke', 'arc', 'fill']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['two bills over time: the teacher alone, and the student with its project', 'a million requests: $2,280.00 with the teacher, $74.80 with the student alone',
    'the project: $4,886.80', '$7,000', '$14,000', '$0', 'months', '24', '48', '72',
    'as shipped: the student is cheaper for each request, so it pays for itself, whatever the feature',
    'with the break-even: ticket routing after 65.6 months, the spam filter after 1.2, and legal review never',
    'practice: with $60.00 a month for a server, ticket routing takes 336.4 months, and the spam filter 1.2',
    'the bill with the teacher alone', 'the bill with the student', 'the month in which the project is repaid']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text === 'months').length, texts.filter((text) => text === '$0').length, X_LABEL], [2, 2, 28], 'each chart has its own axes');
});
