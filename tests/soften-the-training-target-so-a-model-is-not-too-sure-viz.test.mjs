// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other inputs, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, softmax, target, loss, saying, trained, evenTarget, shareTarget, meanTarget, nine, joined, percent, counted, othersSaid, targetSaid, lossesSaid, stepsSaid, xOf, yOf, gapAt, lossAt, X_NOTE, PLOT, TABLE, ROOM, W, H,
  STEP_MS } from '../scenarios/soften-the-training-target-so-a-model-is-not-too-sure/visuals/softTargetModel.js';

const from = (relative) => new URL(`../scenarios/soften-the-training-target-so-a-model-is-not-too-sure/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('targets.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('training.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target_, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target_, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// A place in the picture, kept to four decimals: the model and this file work a place out in other ways, and they agree to far more than that.
const six = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
// The lesson, written out here. The table: a share for the label, and the loss against the target as shipped and against the softened one. The steps: a number of steps, how sure the model then is as shipped and softened, and the gap between the score of the label and
// the other scores both ways.
const ROWS = [[0.7, 0.356674944, 0.502618205], [0.85, 0.162518929, 0.37500993], [0.925, 0.0779615415, 0.348780385], [0.98, 0.0202027073, 0.394485151], [0.999, 0.00100050033, 0.60140303]];
const STEPS = [[3, 0.548087202, 0.516430013, 1.29155745, 1.16435601], [30, 0.945294819, 0.897792943, 3.94815072, 3.27155102], [300, 0.994914783, 0.924999943, 6.37493176, 3.61091709], [3000, 0.999498772, 0.925, 8.69656014, 3.61091791]];
// Places in the picture, worked out here. The axes meet at 80 across and 226 down. A gap of one between the scores is 74 wide, so a gap of 10 stands at 820, and a loss of one is 110 high, so a loss of 1.4 stands at 72. A dot of a line is 2 wide and 2 high around its
// point, a small mark 3 and a mark 7. The losses stand left of the upright axis at 54, and how sure the model is stands 14 under the axis, 14 left of its gap. The words about the two targets begin at 420. The table has its three lines at 270, 286 and 302, with its
// columns at 250, 330, 410 and 490.
const X = (gap) => 80 + 74 * gap;
const Y = (height) => 226 - 110 * height;
const sureAt = (gap) => Math.exp(gap) / (Math.exp(gap) + 3);
const lossOld = (gap) => -Math.log(sureAt(gap));
const lossNew = (gap) => -0.925 * Math.log(sureAt(gap)) - 0.075 * Math.log((1 - sureAt(gap)) / 3);
const LOW = 3.61091791;
const TICKS = [[0, '25.00%'], [2, '71.12%'], [4, '94.79%'], [6, '99.26%'], [8, '99.90%'], [10, '99.99%']];
const COLUMNS = [250, 330, 410, 490];
const PCT2 = (share) => `${(share * 100).toFixed(2)}%`;
const TITLE = 'after 3,000 steps the model is 99.95% sure as shipped, and 92.50% with a softened target';
const SECOND = 'the loss of one ticket, by how far the score of its label stands above the others; softened, it has a lowest point';
const TARGET_OLD = 'target as shipped: 1.000 on the label, 0.000 on each other class';
const TARGET_NEW = 'target, softened: 0.925 on the label, 0.025 on each other class';
const PRACTICE = 'practice: other is 3.0% of 1,000 tickets; spread evenly, the targets give it 5.2% on average';
const PRACTICE_SHARE = 'practice: spread by the share of each class they give it 3.0%, and a ticket of the class billing has a target of 0.970';
const OLD_LINE = 'as shipped: the loss rewards every step towards being sure, so a long run ends sure of everything';
const NEW_LINE = 'with the rule: the loss is lowest at the target, and training comes to rest there';
const PRACTICE_LINE = 'practice: the soft share is spread by the share of each class among the tickets';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
// The texts of the axes and of the table, and every box above the key: the axes, the dots of the two lines, the lowest point, and the marks.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 310).map((entry) => [entry.text, six(entry.x), six(entry.y), entry.color]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [six(rect.x), six(rect.y), six(rect.w), six(rect.h), rect.color]);
const ways = (now) => [['shipped', now.oldGone ?? 0, RED, 286, 'as shipped, sure of the label', 1, 3, lossOld], ['rule', now.newGone ?? 0, GREEN, 302, 'softened, sure of the label', 2, 4, lossNew]].filter((way) => way[1] > 0);
// What the axes and the table must hold for a state of the scene, in the order in which it is drawn.
const wantedTable = (now) => [['loss', 28, 80, DIM], ['0.0', 54, 230, DIM], ['0.5', 54, 175, DIM], ['1.0', 54, 120, DIM], ['sure:', 28, 240, DIM], ...TICKS.map(([gap, text]) => [text, X(gap) - 14, 240, DIM]),
  ...((now.targetOld ?? 0) > 0 ? [[TARGET_OLD, 420, 86, RED]] : []), ...((now.targetNew ?? 0) > 0 ? [[TARGET_NEW, 420, 102, GREEN]] : []), ...((now.lowest ?? 0) > 0 ? [['lowest at 92.5%', six(X(LOW) + 6), 206, GREEN]] : []),
  ...ways(now).flatMap(([way, gone, color, y, name, share]) => [...STEPS.slice(0, Math.floor(gone)).map((row, place) => [PCT2(row[share]), COLUMNS[place], y, color]), [name, 28, y, color]]),
  ...((now.oldGone ?? 0) > 0 ? [['steps of training', 28, 270, DIM], ['3', 250, 270, DIM], ['30', 330, 270, DIM], ['300', 410, 270, DIM], ['3,000', 490, 270, DIM]] : [])];
const wantedBoxes = (now) => [[80, 72, 1, 154, TRACK], [80, 226, 740, 1, TRACK], ...[0, 0.5, 1].map((height) => [76, Y(height), 4, 1, TRACK]), ...TICKS.map(([gap]) => [X(gap), 226, 1, 4, TRACK]),
  ...expected.curve.slice(0, now.oldDots ?? 0).map((row) => [X(row.gap) - 1, Y(row.shipped) - 1, 2, 2, RED]), ...expected.curve.slice(0, now.newDots ?? 0).map((row) => [X(row.gap) - 1, Y(row.rule) - 1, 2, 2, GREEN]),
  ...((now.lowest ?? 0) > 0 ? [[X(LOW), Y(lossNew(LOW)), 1, 226 - Y(lossNew(LOW)), GREEN]] : []),
  ...ways(now).flatMap(([way, gone, color, y, name, share, gap, curve]) => {
    const stops = [0, ...STEPS.map((row) => row[gap])];
    const place = Math.min(Math.floor(gone), 3);
    const stands = stops[place] + (stops[place + 1] - stops[place]) * (gone - place);
    return [...STEPS.slice(0, Math.floor(gone)).map((row) => [X(row[gap]) - 1.5, Y(curve(row[gap])) - 1.5, 3, 3, INK]), [X(stands) - 3.5, Y(curve(stands)) - 3.5, 7, 7, color]];
  })].map((box) => box.map(six));
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => [...entry.text].length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => entry.x + wideOf(entry);
// No two texts of one line meet.
const meeting = (picture) => {
  const found = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [entry.x, rightOf(entry), entry.text]).sort((first, second) => first[0] - second[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found;
};
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
// What a function gives, kept to nine digits, or the name of its error, as the fixture has it.
const tried = (run) => { try { const found = run(); return Array.isArray(found) ? found.map(nine) : nine(found); } catch (error) { return { error: error.name }; } };
const said = (run) => { try { return run(); } catch (error) { return `${error.name}: ${error.message}`; } };
const near = (found, wanted) => found.length === wanted.length && found.every((value, place) => Math.abs(value - wanted[place]) < 1e-12);
// The second calculation of the training of one example: only the gap between the score of the label and the equal scores of the other classes moves.
const gapAfter = (label, rest, classes, steps, rate) => {
  let gap = 0;
  for (let step = 0; step < steps; step += 1) {
    const sure = Math.exp(gap) / (Math.exp(gap) + classes - 1);
    gap += rate * ((label - sure) - (rest - (1 - sure) / (classes - 1)));
  }
  return gap;
};

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.classes, trace.soft, trace.targets, trace.table.map((row) => [row.sure, row.shipped, row.rule]), trace.lowest, trace.gap, trace.steps.map((row) => [row.steps, row.shipped, row.rule, row.gaps.shipped, row.gaps.rule]), trace.practice, trace.curve.length],
    [['billing', 'shipping', 'account', 'other'], 0.1, { shipped: [1, 0, 0, 0], rule: [0.925, 0.025, 0.025, 0.025] }, ROWS, 0.925, LOW, STEPS, { tickets: [700, 200, 70, 30], shares: [0.7, 0.2, 0.07, 0.03], shipped: [0.655, 0.205, 0.088, 0.052], answer: [0.7, 0.2, 0.07, 0.03], first: 0.97, last: 0.903 }, 101]);
  // The lesson once more, by hand. A soft share of 0.1 over four classes is 0.025 for each, and the label gets 0.9 more. The loss as shipped is the logarithm of the share of the label, turned around; softened, it is 0.925 of that and 0.075 of the logarithm of
  // the share of one other class. The lowest point is where the score of the label stands the logarithm of 37 above the others, since 0.925 is 37 times 0.025. And of 1,000 tickets the class other has 30, so an even spread gives it 0.9 times 0.03 and 0.025 more.
  assert.deepEqual([nine(0.1 / 4 + 0.9), ROWS.map(([sure]) => [nine(-Math.log(sure)), nine(-0.925 * Math.log(sure) - 0.075 * Math.log((1 - sure) / 3))]), nine(Math.log(37)), nine(0.9 * 0.03 + 0.025), nine(0.9 * 0.7 + 0.025), nine(0.9 + 0.1 * 0.7), nine(0.9 + 0.1 * 0.03),
    STEPS.map(([steps]) => [nine(gapAfter(1, 0, 4, steps, 0.5)), nine(gapAfter(0.925, 0.025, 4, steps, 0.5))]), STEPS.map(([steps]) => [nine(sureAt(gapAfter(1, 0, 4, steps, 0.5))), nine(sureAt(gapAfter(0.925, 0.025, 4, steps, 0.5)))]), nine(Math.log(4)), nine(Math.log(4))],
    [0.925, ROWS.map((row) => [row[1], row[2]]), LOW, 0.052, 0.655, 0.97, 0.903, STEPS.map((row) => [row[3], row[4]]), STEPS.map((row) => [row[1], row[2]]), expected.curve[0].shipped, expected.curve[0].rule]);

  // The port of the functions, against what Python gives: 15 calls of target, 12 of loss, 9 of softmax and 11 of saying, each made by hand, with the name of the error where there is one; 40 seeded examples with their scores after some steps of training; and both
  // versions of target of the practice variation, with the mean of the targets, for 12 lists of tickets.
  for (const [given, found] of python.targets) assert.deepEqual(tried(() => target(...given)), found, JSON.stringify(given));
  for (const [given, found] of python.losses) assert.deepEqual(tried(() => loss(...given)), found, JSON.stringify(given));
  for (const [given, found] of python.scores) assert.deepEqual(tried(() => softmax(given)), found, JSON.stringify(given));
  for (const [given, found] of python.sayings) assert.deepEqual(tried(() => saying(...given)), found, JSON.stringify(given));
  for (const [label, classes, soft, steps, rate, scores, shares, cost, flat] of python.seeded) {
    const wanted = target(label, classes, soft);
    const found = trained(wanted, steps, rate);
    assert.deepEqual([found.map(nine), softmax(found).map(nine), nine(loss(softmax(found), wanted)), saying(softmax(found)[label], label, classes).map(nine)], [scores, shares, cost, flat], JSON.stringify([label, classes, soft, steps, rate]));
  }
  for (const [[counts, label, soft], even, share, meanEven, meanShare] of python.tickets) {
    assert.deepEqual([tried(() => evenTarget(label, counts, soft)), tried(() => shareTarget(label, counts, soft)), tried(() => meanTarget(counts, soft, evenTarget)), tried(() => meanTarget(counts, soft, shareTarget))], [even, share, meanEven, meanShare], JSON.stringify([counts, label, soft]));
  }
  assert.deepEqual([python.targets.length, python.losses.length, python.scores.length, python.sayings.length, python.seeded.length, python.tickets.length], [15, 12, 9, 11, 40, 12]);

  // The same functions, against what they must give, worked out by hand, and what their errors say.
  assert.deepEqual([target(0, 4), target(1, 4, 0), near(target(0, 4, 0.1), [0.925, 0.025, 0.025, 0.025]), near(target(1, 3, 0.3), [0.1, 0.8, 0.1]), target(0, 2, 1), target(0, 1, 0.5), near(softmax([0, Math.log(3)]), [0.25, 0.75]), softmax([0, 0, 0, 0]), softmax([3.5]),
    softmax([-1000, 0]), near(softmax([1000, 1001]), [1 / (1 + Math.E), Math.E / (1 + Math.E)]), nine(loss([0.7, 0.1, 0.1, 0.1], [1, 0, 0, 0])), nine(loss([0.25, 0.25, 0.25, 0.25], [0.925, 0.025, 0.025, 0.025])), loss([1, 0], [1, 0]), loss([], []), loss([0.9, 0.1], [0, 0]),
    near(saying(0.7, 0, 4), [0.7, 0.1, 0.1, 0.1]), saying(0.5, -1, 3), saying(1, 0, 3), trained([1, 0, 0, 0], 0, 0.5), trained([1, 0, 0, 0], 1, 0.5), trained([0, 1], 1, 2), near(trained([0.925, 0.025, 0.025, 0.025], 1, 0.5), [0.3375, -0.1125, -0.1125, -0.1125]),
    softmax(trained([0.2, 0.5, 0.3], 2000, 0.5)).map((value) => Math.round(value * 1e9) / 1e9)],
    [[1, 0, 0, 0], [0, 1, 0, 0], true, true, [0.5, 0.5], [1], true, [0.25, 0.25, 0.25, 0.25], [1], [0, 1], true, nine(-Math.log(0.7)), nine(Math.log(4)), 0, 0, 0, true, [0.25, 0.25, 0.5], [1, 0, 0], [0, 0, 0, 0], [0.375, -0.125, -0.125, -0.125], [-1, 1], true, [0.2, 0.5, 0.3]],
    'a target without a soft share is all on the label; equal scores give equal shares, and large scores are no trouble; one step of 0.5 from scores of zero raises the score of the label by 0.5 times three quarters as shipped');
  assert.deepEqual([said(() => target(4, 4, 0.1)), said(() => target(-1, 4, 0.1)), said(() => target(0, 0, 0.1)), said(() => target(0, 4, -0.1)), said(() => target(0, 4, 1.5)), said(() => target(5, 4, 1.5)), said(() => softmax([])).split(':')[0],
    said(() => loss([0.5, 0.5], [1, 0, 0])).split(':')[0], said(() => loss([1, 0], [0.9, 0.1])).split(':')[0], said(() => loss([0, 1], [1, 0])).split(':')[0], said(() => loss([-0.5, 1.5], [1, 0])).split(':')[0], said(() => saying(0.5, 0, 1)).split(':')[0],
    said(() => saying(0.5, 3, 3)).split(':')[0], said(() => saying(0.5, -4, 3)).split(':')[0], said(() => shareTarget(2, [1, 3], 0.1)), said(() => shareTarget(0, [1, 3], 1.2)), said(() => shareTarget(1, [0, 0, 0], 0.1)), said(() => shareTarget(0, [], 0.1)),
    said(() => evenTarget(2, [1, 3], 0.1)), said(() => meanTarget([0, 0, 0], 0.1, evenTarget)).split(':')[0], said(() => meanTarget([0, 0, 0], 0.1, shareTarget)), meanTarget([], 0.1, evenTarget), said(() => shareTarget(1, [0, 0], 0)), said(() => shareTarget(-1, [1, 3], 0.1))],
    ['ValueError: label 4 is none of 4 classes', 'ValueError: label -1 is none of 4 classes', 'ValueError: label 0 is none of 0 classes', 'ValueError: a soft share of -0.1 is no share', 'ValueError: a soft share of 1.5 is no share', 'ValueError: label 5 is none of 4 classes',
      'ValueError', 'ValueError', 'ValueError', 'ValueError', 'ValueError', 'ZeroDivisionError', 'IndexError', 'IndexError', 'ValueError: label 2 is none of 2 classes', 'ValueError: a soft share of 1.2 is no share', 'ValueError: no class has a ticket',
      'ValueError: label 0 is none of 0 classes', 'ValueError: label 2 is none of 2 classes', 'ZeroDivisionError', 'ValueError: no class has a ticket', [], 'ValueError: no class has a ticket', 'ValueError: label -1 is none of 2 classes'],
    'a label that is none of the classes and a share that is none are refused, the label first; lists of unequal length and a share of nothing where something is wanted have no loss; and tickets of no class cannot be divided by');
  assert.deepEqual([joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), percent(0.925), percent(0.9995, 2), percent(0.548087202, 2), percent(1), percent(0.03), [0, 7, 999, 1000, 3000, 99999].map(counted), othersSaid(trace), targetSaid(trace.targets.rule),
    targetSaid([0.95, 0.05]), lossesSaid(trace, 'shipped'), stepsSaid(trace, 'rule'), [0, 1, 10].map(xOf), [0, 0.7, 1.4].map(yOf).map(six), [0, 0.5, 1, 2.5, 4].map((gone) => six(gapAt(trace, 'shipped', gone))), [0, 4].map((gone) => six(gapAt(trace, 'rule', gone))),
    nine(lossAt(trace, 'shipped', 0)), nine(lossAt(trace, 'rule', LOW)), nine(lossAt(trace, 'shipped', 2)), X_NOTE, PLOT, TABLE, ROOM],
    ['', 'a', 'a and b', 'a, b and c', '92.5%', '99.95%', '54.81%', '100.0%', '3.0%', ['0', '7', '999', '1,000', '3,000', '99,999'], 'each of the 3 other classes', '0.925 on the label, 0.025 on each other class', '0.950 on the label, 0.050 on the other class',
      '0.3567 at 70.0%, 0.1625 at 85.0%, 0.0780 at 92.5%, 0.0202 at 98.0% and 0.0010 at 99.9%', 'after 3 steps the model is 51.64% sure, after 30 steps 89.78%, after 300 steps 92.50% and after 3,000 steps 92.50%', [80, 154, 820], [226, 149, 72],
      [0, six(1.29155745 / 2), 1.2916, six((3.94815072 + 6.37493176) / 2), 8.6966], [0, 3.6109], nine(Math.log(4)), nine(-0.925 * Math.log(0.925) - 0.075 * Math.log(0.025)), nine(-Math.log(Math.exp(2) / (Math.exp(2) + 3))), 28,
      { left: 80, right: 820, top: 72, bottom: 226, gaps: 10, losses: 1.4, dot: 2, mark: 7, foot: 3, ticks: [0, 2, 4, 6, 8, 10], heights: [0, 0.5, 1], said: 420 }, { head: 270, old: 286, fresh: 302, columns: [250, 330, 410, 490] },
      { classes: 4, name: 8, soft: [0.01, 0.15], sure: 6, steps: 4, count: 99999, rate: 1, gaps: 101, gap: 10 }], 'a mark stands half way between two numbers of steps when half of the way is gone, and at the last one when all of it is');

  // Inputs that the picture refuses, each with the name of its error.
  const practiced = (tickets, soft = 0.1) => ({ practice: { tickets, soft } });
  const CLASSES_ = 'two to 4 classes, each with a name of 8 characters at most';
  const SOFT_ = 'a soft share from 0.01 to 0.15';
  const SURE_ = 'one to 6 shares between nothing and all';
  const STEPS_ = 'one to 4 numbers of steps, each a whole number up to 99999 and larger than the one before';
  const RATE_ = 'a step of training above nothing and of 1 at most';
  const GAPS_ = 'two to 101 gaps that grow from 0 to 10 at most';
  const TICKETS_ = 'a whole number of tickets for each class, 99999 at most';
  for (const [changed, name, message] of [[{ classes: [] }, 'ValueError', CLASSES_], [{ classes: ['alone'] }, 'ValueError', CLASSES_], [{ classes: ['a', 'b', 'c', 'd', 'e'] }, 'ValueError', CLASSES_], [{ classes: ['billing', '', 'account', 'other'] }, 'ValueError', CLASSES_],
    [{ classes: ['billing', 'shipments', 'account', 'other'] }, 'ValueError', CLASSES_], [{ soft: 0 }, 'ValueError', SOFT_], [{ soft: 0.005 }, 'ValueError', SOFT_], [{ soft: 0.16 }, 'ValueError', SOFT_], [{ soft: -0.1 }, 'ValueError', SOFT_], [{ soft: '0.1' }, 'ValueError', SOFT_],
    [{ sure: [] }, 'ValueError', SURE_], [{ sure: [0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.99] }, 'ValueError', SURE_], [{ sure: [0.7, 0] }, 'ValueError', SURE_], [{ sure: [0.7, 1] }, 'ValueError', SURE_], [{ sure: [1.2] }, 'ValueError', SURE_], [{ steps: [] }, 'ValueError', STEPS_],
    [{ steps: [1, 2, 3, 4, 5] }, 'ValueError', STEPS_], [{ steps: [0, 3] }, 'ValueError', STEPS_], [{ steps: [1.5] }, 'ValueError', STEPS_], [{ steps: [100000] }, 'ValueError', STEPS_], [{ steps: [3, 3] }, 'ValueError', STEPS_], [{ steps: [30, 3] }, 'ValueError', STEPS_],
    [{ rate: 0 }, 'ValueError', RATE_], [{ rate: -0.5 }, 'ValueError', RATE_], [{ rate: 1.5 }, 'ValueError', RATE_], [{ rate: '0.5' }, 'ValueError', RATE_], [{ gaps: [0] }, 'ValueError', GAPS_], [{ gaps: Array.from({ length: 102 }, (unused, place) => place / 11) }, 'ValueError', GAPS_],
    [{ gaps: [1, 2] }, 'ValueError', GAPS_], [{ gaps: [0, 2, 2] }, 'ValueError', GAPS_], [{ gaps: [0, 5, 4] }, 'ValueError', GAPS_], [{ gaps: [0, 10.5] }, 'ValueError', GAPS_], [practiced([700, 200, 70]), 'ValueError', TICKETS_], [practiced([700, 200, 70, -30]), 'ValueError', TICKETS_],
    [practiced([700, 200, 70, 30.5]), 'ValueError', TICKETS_], [practiced([700, 200, 70, 100000]), 'ValueError', TICKETS_], [practiced([0, 0, 0, 0]), 'ZeroDivisionError'], [practiced([700, 200, 70, 30], 1.2), 'ValueError', 'a soft share of 1.2 is no share'], [{ steps: [1, 99999] }, 'ValueError', 'a gap of 10 at most between the scores after the last number of steps'],
    [{ steps: [20000], rate: 1 }, 'ValueError', 'a gap of 10 at most between the scores after the last number of steps']])
    assert.throws(() => buildTrace({ ...data, ...changed }), named(name, message), JSON.stringify(changed).slice(0, 160));

  // Other inputs, on which the words fall another way, and what stands at the edge of the room.
  const smile = '\u{1f600}'.repeat(8);
  const two = other({ classes: ['spam', 'ham'], ...practiced([900, 100]) }), once = other({ steps: [1] }), wide = other({ classes: ['billings', 'shipping', 'accounts', smile], soft: 0.15, sure: [0.5, 0.6, 0.7, 0.8, 0.9, 0.99], steps: [1, 5000], rate: 1, gaps: [0, 10],
    ...practiced([99999, 0, 0, 99999]) }), narrow = other({ soft: 0.01, ...practiced([1000, 0, 0, 0]) });
  const end = (given_) => drawn(999, given_.of);
  const title = (given_) => end(given_).written[0].text;
  const lines = (given_) => [342, 364].map((y) => textsAt(end(given_), y)[0][0]);
  assert.deepEqual([two.traced.targets, two.traced.lowest, two.traced.gap, two.traced.practice, two.traced.table[0], two.traced.steps.map((row) => [row.gaps.shipped, row.gaps.rule]), two.words.includes('1 for spam, and 0 for the other class.'),
    two.words.includes('0.950 on the label, 0.050 on the other class. Against it the loss is lowest when the model is 95.0% sure'), lines(two), table(end(two)).filter((entry) => entry[2] === 240).map((entry) => entry[0]),
    table(end(two)).filter((entry) => entry[0].startsWith('target')).map((entry) => entry[0]), two.words.includes('The class ham is 10.0% of 1,000 tickets.')],
    [{ shipped: [1, 0], rule: [0.95, 0.05] }, 0.95, nine(Math.log(19)), { tickets: [900, 100], shares: [0.9, 0.1], shipped: [0.86, 0.14], answer: [0.9, 0.1], first: 0.99, last: 0.91 },
      { sure: 0.7, shipped: nine(-Math.log(0.7)), rule: nine(-0.95 * Math.log(0.7) - 0.05 * Math.log(0.3)) }, [3, 30, 300, 3000].map((steps) => [nine(gapAfter(1, 0, 2, steps, 0.5)), nine(gapAfter(0.95, 0.05, 2, steps, 0.5))]), true, true,
      ['practice: ham is 10.0% of 1,000 tickets; spread evenly, the targets give it 14.0% on average', 'practice: spread by the share of each class they give it 10.0%, and a ticket of the class spam has a target of 0.990'],
      ['sure:', '50.00%', '88.08%', '98.20%', '99.75%', '99.97%', '100.00%'], ['target as shipped: 1.000 on the label, 0.000 on the other class', 'target, softened: 0.950 on the label, 0.050 on the other class'], true],
    'with two classes the soft share of 0.1 leaves 0.95 for the label, the lowest loss is at a gap of the logarithm of 19, and equal scores mean 50.00% under the axis');
  assert.deepEqual([once.traced.steps, title(once), once.words.includes('So training has no place to stop: after 1 step the model is 35.47% sure.'), once.words.includes('There training comes to rest: after 1 step the model is 34.33% sure.'),
    table(end(once)).filter((entry) => entry[2] >= 270).map((entry) => [entry[0], entry[1], entry[2]]), boxes(end(once)).filter((box) => box[2] === 7 || box[2] === 3).map((box) => [box[2], box[4]])],
    [[{ steps: 1, shipped: nine(Math.exp(0.5) / (Math.exp(0.5) + 3)), rule: nine(Math.exp(0.45) / (Math.exp(0.45) + 3)), gaps: { shipped: 0.5, rule: 0.45 } }], 'after 1 step the model is 35.47% sure as shipped, and 34.33% with a softened target', true, true,
      [['35.47%', 250, 286], ['as shipped, sure of the label', 28, 286], ['34.33%', 250, 302], ['softened, sure of the label', 28, 302], ['steps of training', 28, 270], ['1', 250, 270]], [[3, INK], [7, RED], [3, INK], [7, GREEN]]],
    'with one number of steps the table has one column, and one step is said in the singular: after it the gap between the scores is 0.5 as shipped and 0.45 softened');
  assert.deepEqual([wide.traced.targets.rule, wide.traced.lowest, wide.traced.gap, wide.traced.steps.map((row) => [row.steps, percent(row.shipped, 2), percent(row.rule, 2), row.gaps.rule]), wide.traced.curve, wide.traced.practice, title(wide), lines(wide),
    Math.round(Math.max(...end(wide).written.map(rightOf))), boxes(end(wide)).filter((box) => box[2] === 2).length, narrow.traced.targets.rule, narrow.traced.lowest, narrow.traced.practice, lines(narrow)[0]],
    [[0.8875, 0.0375, 0.0375, 0.0375], 0.8875, nine(Math.log(0.8875 / 0.0375)), [[1, '47.54%', '43.82%', 0.85], [5000, percent(sureAt(gapAfter(1, 0, 4, 5000, 1)), 2), '88.75%', nine(Math.log(0.8875 / 0.0375))]],
      [{ gap: 0, shipped: nine(Math.log(4)), rule: nine(Math.log(4)) }, { gap: 10, shipped: nine(-Math.log(sureAt(10))), rule: nine(-0.8875 * Math.log(sureAt(10)) - 0.1125 * Math.log((1 - sureAt(10)) / 3)) }],
      { tickets: [99999, 0, 0, 99999], shares: [0.5, 0, 0, 0.5], shipped: [0.475, 0.025, 0.025, 0.475], answer: [0.5, 0, 0, 0.5], first: 0.95, last: 0.95 }, `after 5,000 steps the model is ${percent(sureAt(gapAfter(1, 0, 4, 5000, 1)), 2)} sure as shipped, and 88.75% with a softened target`,
      [`practice: ${smile} is 50.0% of 199,998 tickets; spread evenly, the targets give it 47.5% on average`, 'practice: spread by the share of each class they give it 50.0%, and a ticket of the class billings has a target of 0.950'], Math.round(420 + 64 * 6.3 * 1.1), 4,
      [0.9925, 0.0025, 0.0025, 0.0025], 0.9925, { tickets: [1000, 0, 0, 0], shares: [1, 0, 0, 0], shipped: [0.925, 0.025, 0.025, 0.025], answer: [1, 0, 0, 0], first: 1, last: 0.9 }, 'practice: other is 0.0% of 1,000 tickets; spread evenly, the targets give it 2.5% on average'],
    'what is at the edge of the room of the picture is drawn: names of eight characters, also outside the first plane, a soft share of 0.15 and of 0.01, six shares, 5,000 steps of one, two gaps, and 99,999 tickets of a class. One step of one from scores of zero opens a '
    + 'gap of 1 as shipped and of 0.85 with a soft share of 0.15; the practice variation keeps its own soft share of 0.1, so two classes with half of the tickets each get 0.475 of an even spread on average; and the widest text is the target as shipped in words, of 64 characters');
  for (const given_ of [two, once, wide, narrow]) {
    assert.ok(end(given_).written.every((entry) => rightOf(entry) <= W && entry.x >= 0), `every text of every other input is inside the picture: ${title(given_)}`);
    assert.deepEqual(meeting(end(given_)), [], 'no two texts of a line meet');
    for (const beat of given_.line.beats) assert.ok(/^[A-Z0-9]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
    assert.ok(boxes(end(given_)).every((box) => box[0] >= 76 && box[0] + box[2] <= 824.5 && box[1] >= 68 && box[1] + box[3] <= 230.5), 'no box is outside the axes');
  }
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['target', 'hard', 'slide', 'soft', 'rest', 'both', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.4, 4.4, 4.2, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((total, beat) => total + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A ticket of the class billing. As shipped its target is all on the label: 1 for billing, and 0 for each of the 3 other classes. The loss says how far what the model says is from the target.',
    'As shipped the loss is lower the surer the model is of the label: 0.3567 at 70.0%, 0.1625 at 85.0%, 0.0780 at 92.5%, 0.0202 at 98.0% and 0.0010 at 99.9%. It has no lowest point.',
    'So training has no place to stop: after 3 steps the model is 54.81% sure, after 30 steps 94.53%, after 300 steps 99.49% and after 3,000 steps 99.95%.',
    'The rule leaves a share of 0.1 of the target for all the classes: 0.925 on the label, 0.025 on each other class. Against it the loss is lowest when the model is 92.5% sure: 0.5026 at 70.0%, 0.3750 at 85.0%, 0.3488 at 92.5%, 0.3945 at 98.0% and 0.6014 at 99.9%.',
    'There training comes to rest: after 3 steps the model is 51.64% sure, after 30 steps 89.78%, after 300 steps 92.50% and after 3,000 steps 92.50%.',
    'As shipped a longer run always ends surer, whatever is true of the tickets. With a softened target the model is trained to be 92.5% sure and no more, however long the run.',
    'Practice variation: the classes are not equally common. The class other is 3.0% of 1,000 tickets. Spread evenly, the soft share makes the targets say 5.2% for it on average; spread by the share of each class, 3.0%.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  const targetLine = (name, wanted) => `the target of a billing ticket, ${`${name}:`.padEnd(11)} ${trace.classes.map((kind, place) => `${kind} ${wanted[place].toFixed(3)}`).join(', ')}\n`;
  assert.equal(output, `${targetLine('as shipped', trace.targets.shipped)}${targetLine('softened', trace.targets.rule)}\n${'sure of the label'.padEnd(19)}${'loss as shipped'.padStart(15)}${'loss, softened'.padStart(16)}\n${
    trace.table.map((row) => `${percent(row.sure).padEnd(19)}${row.shipped.toFixed(4).padStart(15)}${row.rule.toFixed(4).padStart(16)}\n`).join('')}\n${'steps of training'.padEnd(19)}${'sure as shipped'.padStart(15)}${'sure, softened'.padStart(16)}\n${
    trace.steps.map((row) => `${String(row.steps).padEnd(19)}${percent(row.shipped, 2).padStart(15)}${percent(row.rule, 2).padStart(16)}\n`).join('')}\nas shipped the loss falls as far as the table goes; softened, it is lowest at ${percent(trace.lowest)}\nafter ${
    trace.steps[3].steps} steps the model is ${percent(trace.steps[3].shipped, 2)} sure as shipped, and ${percent(trace.steps[3].rule, 2)} softened\nOK\n`);
  for (const printed of ['92.5%                       0.0780          0.3488\n', '3000                        99.95%          92.50%\n', 'after 3000 steps the model is 99.95% sure as shipped, and 92.50% softened\nOK\n']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, `${'class'.padEnd(10)}${'tickets'.padStart(8)}${'share'.padStart(8)}${'mean target'.padStart(13)}\n${
    trace.classes.map((kind, place) => `${kind.padEnd(10)}${String(trace.practice.tickets[place]).padStart(8)}${percent(trace.practice.shares[place]).padStart(8)}${percent(trace.practice.answer[place]).padStart(13)}\n`).join('')
  }other is ${percent(trace.practice.shares[3])} of the tickets, and the targets give it ${percent(trace.practice.answer[3])} on average\nOK\n`);
  assert.equal(practiceOutput.split('\n')[5], 'other is 3.0% of the tickets, and the targets give it 3.0% on average');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the axes stand from the start, the loss as shipped comes dot by dot and falls all the way, and a mark slides down it as training goes on', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), table(early), boxes(early), early.written.filter((entry) => entry.y > 310 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], wantedTable({}), wantedBoxes({}), 0], 'at first the heading and the two axes are there, with their losses and with how sure the model is');
  assert.deepEqual([boxes(early), table(early).slice(4).map((entry) => [entry[0], entry[1]])], [[[80, 72, 1, 154, TRACK], [80, 226, 740, 1, TRACK], [76, 226, 4, 1, TRACK], [76, 171, 4, 1, TRACK], [76, 116, 4, 1, TRACK], [80, 226, 1, 4, TRACK], [228, 226, 1, 4, TRACK],
    [376, 226, 1, 4, TRACK], [524, 226, 1, 4, TRACK], [672, 226, 1, 4, TRACK], [820, 226, 1, 4, TRACK]], [['sure:', 28], ['25.00%', 66], ['71.12%', 214], ['94.79%', 362], ['99.26%', 510], ['99.90%', 658], ['99.99%', 806]]],
    'equal scores mean 25.00%, a gap of 2 means 71.12%, and a gap of 10 means 99.99%: the axis of the gaps is told by how sure the model is');
  assert.deepEqual([[sureAt(0), sureAt(2), sureAt(4), sureAt(6), sureAt(8), sureAt(10)].map(PCT2), [0.55, 0.85, 1.05].map((seconds) => Math.round(scene(seconds).targetOld * 100)), textsAt(drawn(endOf('target')), 86), table(drawn(endOf('target'))), boxes(drawn(endOf('target')))],
    [TICKS.map((tick) => tick[1]), [0, 50, 90], [[TARGET_OLD, 420, RED]], wantedTable({ targetOld: 1 }), wantedBoxes({})], 'the target as shipped is said in red inside the axes');
  const some = drawn(at('hard', 1.5));
  assert.deepEqual([[0.35, 0.45, 1.5, 2.95, 3.05].map((seconds) => scene(at('hard', seconds)).oldDots), table(some), boxes(some), boxes(some).filter((box) => box[4] === RED).length, boxes(some).filter((box) => box[4] === RED).slice(0, 2), boxes(some).filter((box) => box[4] === RED)[42]],
    [[0, 2, 43, 100, 101], wantedTable({ targetOld: 1 }), wantedBoxes({ oldDots: 43 }), 43, [[79, six(Y(Math.log(4)) - 1), 2, 2, RED], [six(X(0.1) - 1), six(Y(expected.curve[1].shipped) - 1), 2, 2, RED]], [six(X(4.2) - 1), six(Y(expected.curve[42].shipped) - 1), 2, 2, RED]],
    'the dots of the loss as shipped come from the left, 43 of 101 after 1.1 seconds: the first stands at the logarithm of 4, where the model says a quarter for every class');
  const hard = drawn(endOf('hard'));
  assert.deepEqual([table(hard), boxes(hard), boxes(hard).filter((box) => box[4] === RED).map((box) => box[1]).every((y, place, all) => place === 0 || y > all[place - 1]), six(Y(expected.curve[100].shipped))],
    [wantedTable({ targetOld: 1 }), wantedBoxes({ oldDots: 101 }), true, six(226 - 110 * 0.000136190515)], 'every dot stands lower than the one before it, and the last one stands 0.015 above the axis: the loss as shipped has no lowest point');
  const sliding = drawn(at('slide', 1.7));
  const gone = scene(at('slide', 1.7)).oldGone;
  const full = { targetOld: 1, oldDots: 101 };
  assert.deepEqual([six(gone), table(sliding), boxes(sliding), boxes(sliding).filter((box) => box[2] === 3 || box[2] === 7), [0.4, 0.5, 1.2, 1.3, 2.0, 2.1, 3.6, 3.7].map((seconds) => Math.floor(scene(at('slide', seconds)).oldGone)),
    table(sliding).filter((entry) => entry[2] >= 270).map((entry) => entry[0])],
    [1.5625, wantedTable({ ...full, oldGone: gone }), wantedBoxes({ ...full, oldGone: gone }), [[six(X(1.29155745) - 1.5), six(Y(lossOld(1.29155745)) - 1.5), 3, 3, INK],
      [six(X(1.29155745 + (3.94815072 - 1.29155745) * 0.5625) - 3.5), six(Y(lossOld(1.29155745 + (3.94815072 - 1.29155745) * 0.5625)) - 3.5), 7, 7, RED]], [0, 0, 0, 1, 1, 2, 3, 4], ['54.81%', 'as shipped, sure of the label', 'steps of training', '3', '30', '300', '3,000']],
    'after 1.25 seconds of the step the mark has passed the 3 steps and slides on towards the 30: a small mark stays behind, and the table has how sure the model was there');
  const slid = drawn(endOf('slide'));
  assert.deepEqual([table(slid), boxes(slid), boxes(slid).filter((box) => box[2] === 7), table(slid).filter((entry) => entry[2] === 286).map((entry) => entry[0])],
    [wantedTable({ ...full, oldGone: 4 }), wantedBoxes({ ...full, oldGone: 4 }), [[six(X(8.69656014) - 3.5), six(Y(lossOld(8.69656014)) - 3.5), 7, 7, RED]], ['54.81%', '94.53%', '99.49%', '99.95%', 'as shipped, sure of the label']],
    'after 3,000 steps the mark stands at a gap of 8.7, and it would go on: the model is 99.95% sure');
  assert.deepEqual([28 + 5 * 6.3 * 1.1 < 66, 54 + 3 * 6.3 * 1.1 < 76, 806 + 6 * 6.3 * 1.1 < W, 420 + 63 * 6.3 * 1.1 < W, 28 + 29 * 6.3 * 1.1 < 250, 490 + 6 * 6.3 * 1.1 < W, 302 + 3 < 342 - 8, 80 + 74 * 10, 226 - 110 * 1.4, Math.log(4) < 1.4],
    [true, true, true, true, true, true, true, 820, 72, true], 'the word sure ends before the first share, a loss before its mark on the axis, and the name of a line of the table before its first column; the loss of a model that knows nothing is inside the axes');
});

test('the softened target has a line of its own with a lowest point, and its mark comes to rest there', () => {
  const full = { targetOld: 1, oldDots: 101, oldGone: 4 };
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('soft', seconds)).targetNew * 100)), textsAt(drawn(at('soft', 0.95)), 102), [0.95, 1.05, 2.0, 3.15, 3.25].map((seconds) => scene(at('soft', seconds)).newDots), table(drawn(at('soft', 2.0))), boxes(drawn(at('soft', 2.0)))],
    [[0, 50, 100], [[TARGET_NEW, 420, GREEN]], [0, 3, 46, 99, 101], wantedTable({ ...full, targetNew: 1 }), wantedBoxes({ ...full, newDots: 46 })], 'the softened target is said in green, and its line of dots comes from the left');
  const soft = drawn(endOf('soft'));
  const greens = boxes(soft).filter((box) => box[4] === GREEN && box[2] === 2).map((box) => box[1]);
  assert.deepEqual([table(soft), boxes(soft), greens.indexOf(Math.max(...greens)), six(Y(expected.curve[36].rule)), boxes(soft).filter((box) => box[4] === GREEN && box[2] === 1), table(soft).filter((entry) => entry[0].startsWith('lowest')),
    [3.45, 3.75, 4.05].map((seconds) => Math.round(scene(at('soft', seconds)).lowest * 100)), soft.rects.filter((rect) => rect.w === 1 && rect.color === GREEN).map((rect) => rect.alpha), Math.round(drawn(at('soft', 3.75)).rects.find((rect) => rect.w === 1 && rect.color === GREEN).alpha * 100)],
    [wantedTable({ ...full, targetNew: 1, lowest: 1 }), wantedBoxes({ ...full, newDots: 101, lowest: 1 }), 36, six(226 - 110 * 0.348784533), [[six(X(LOW)), six(Y(lossNew(LOW))), 1, six(226 - Y(lossNew(LOW))), GREEN]], [['lowest at 92.5%', six(X(LOW) + 6), 206, GREEN]], [0, 50, 100], [1], 50],
    'the lowest green dot is the one at a gap of 3.6, and a line stands from the lowest point down to the axis, at the gap of the logarithm of 37, with the share that the model says there');
  const resting = drawn(at('rest', 2.5));
  const gone = scene(at('rest', 2.5)).newGone;
  const before = { ...full, targetNew: 1, newDots: 101, lowest: 1 };
  assert.deepEqual([six(gone), table(resting), boxes(resting), boxes(resting).filter((box) => box[4] === GREEN && box[2] === 7), table(resting).filter((entry) => entry[2] === 302).map((entry) => entry[0])],
    [2.5625, wantedTable({ ...before, newGone: gone }), wantedBoxes({ ...before, newGone: gone }), [[six(X(3.27155102 + (3.61091709 - 3.27155102) * 0.5625) - 3.5), six(Y(lossNew(3.27155102 + (3.61091709 - 3.27155102) * 0.5625)) - 3.5), 7, 7, GREEN]],
      ['51.64%', '89.78%', 'softened, sure of the label']], 'between 30 and 300 steps the green mark is all but there: it moves from a gap of 3.27 to one of 3.61');
  const rest = drawn(endOf('rest'));
  const both = { ...before, newGone: 4 };
  assert.deepEqual([table(rest), boxes(rest), boxes(rest).filter((box) => box[2] === 7).map((box) => [box[0], box[4]]), table(rest).filter((entry) => entry[2] === 302).map((entry) => entry[0]), Math.round((X(3.61091791) - X(3.61091709)) * 1e6) / 1e6],
    [wantedTable(both), wantedBoxes(both), [[six(X(8.69656014) - 3.5), RED], [six(X(3.61091791) - 3.5), GREEN]], ['51.64%', '89.78%', '92.50%', '92.50%', 'softened, sure of the label'], 0.000061],
    'after 300 steps and after 3,000 the green mark stands at one place to within a thousandth of a dot, where the model is 92.50% sure, and the red mark stands far to the right');
  const told = drawn(endOf('both'));
  assert.deepEqual([results(drawn(at('both', 0.3))).length, Math.round(results(drawn(at('both', 0.65)))[0].alpha * 100), results(drawn(at('both', 1.9))).length, Math.round(results(drawn(at('both', 2.25)))[1].alpha * 100), results(told).map((entry) => [entry.text, entry.x, entry.y, entry.color]),
    told.written.filter((entry) => entry.color === AMBER).length, table(told), boxes(told)],
    [0, 50, 1, 50, [[OLD_LINE, 28, 386, RED], [NEW_LINE, 28, 404, GREEN]], 0, wantedTable(both), wantedBoxes(both)], 'then the two results come, the one as shipped in red and the one of the rule in green');
});

test('the practice variation has two lines in amber, with the share of the rarest class and what the targets give it on average both ways, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100)],
    [[[PRACTICE, 28, 342], [PRACTICE_SHARE, 28, 364]], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50], 'spread evenly the targets give the class other 5.2% on average, and spread by the share of each class 3.0%, which is its share of the tickets');
});

test('the steps come in order: the target as shipped, its loss, the mark that slides down it, the softened target with its loss, the mark that comes to rest, the two results, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.oldDots) && now.oldDots >= 0 && now.oldDots <= 101 && Number.isInteger(now.newDots) && now.newDots >= 0 && now.newDots <= 101 && now.oldGone >= 0 && now.oldGone <= 4 && now.newGone >= 0 && now.newGone <= 4, where_);
    assert.ok([now.targetOld, now.targetNew, now.lowest, now.oldLine, now.newLine, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.oldDots > 0) assert.equal(now.targetOld, 1, where_);
    if (now.oldGone > 0) assert.equal(now.oldDots, 101, where_);
    if (now.targetNew > 0) assert.equal(now.oldGone, 4, where_);
    if (now.newDots > 0) assert.equal(now.targetNew, 1, where_);
    if (now.lowest > 0) assert.equal(now.newDots, 101, where_);
    if (now.newGone > 0) assert.equal(now.lowest, 1, where_);
    if (now.oldLine > 0) assert.equal(now.newGone, 4, where_);
    if (now.newLine > 0) assert.equal(now.oldLine, 1, where_);
    if (now.practice > 0) assert.equal(now.newLine, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['target', 0.6, 'targetOld'], ['hard', 0.4, 'oldDots'], ['slide', 0.45, 'oldGone'], ['soft', 0.4, 'targetNew'], ['soft', 1.0, 'newDots'], ['soft', 3.5, 'lowest'], ['rest', 0.45, 'newGone'], ['both', 0.4, 'oldLine'], ['both', 2.0, 'newLine'],
    ['practice', 0.4, 'practice'], ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.05))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[2.95, 3.05].map((seconds) => scene(at('hard', seconds)).oldDots), [3.15, 3.25].map((seconds) => scene(at('soft', seconds)).newDots), [2.05, 3.6, 3.7].map((seconds) => six(scene(at('slide', seconds)).oldGone)), [2.05, 3.6, 3.7].map((seconds) => six(scene(at('rest', seconds)).newGone))],
    [[100, 101], [99, 101], [2, 3.9375, 4], [2, 3.9375, 4]], 'a line of 101 dots takes 2.6 seconds as shipped and 2.2 softened, and a mark takes 3.2 seconds for the four numbers of steps');
  // At every moment the picture agrees with itself: the axes, the dots, the marks, the table, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).length, results(picture).map((entry) => entry.y)],
      [now.practice > 0 ? 2 : 0, [...(now.oldLine > 0 ? [386] : []), ...(now.newLine > 0 ? [404] : []), ...(now.practiceLine > 0 ? [422] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y === 240 || entry.y >= 270 && entry.y <= 302).every((entry) => entry.alpha === 1) && picture.rects.filter((rect) => !(rect.w === 1 && rect.color === GREEN)).every((rect) => rect.alpha === 1),
      `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the axes, the two lines of dots with their marks, the lowest point, the table, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'target', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.targetOld, now.oldDots, now.oldGone, now.targetNew, now.newDots, now.lowest, now.newGone, now.oldLine, now.newLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [1, 101, 4, 1, 101, 1, 4, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const saidAll = written.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'loss', '0.0', '0.5', '1.0', 'sure:', '25.00%', '99.99%', TARGET_OLD, TARGET_NEW, 'lowest at 92.5%', 'steps of training', '3', '30', '300', '3,000', 'as shipped, sure of the label', 'softened, sure of the label', '54.81%', '99.95%', '51.64%', '92.50%',
    PRACTICE, PRACTICE_SHARE, OLD_LINE, NEW_LINE, PRACTICE_LINE, 'as shipped: all on the label', 'the rule: a soft share for all classes', 'practice']) assert.ok(saidAll.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it; the word loss with three losses, and the word sure with six shares; the two targets and the lowest point; five texts in each of the three lines of the table; two of the practice variation, three
  // results, and three labels of the key. Every box: two axes with three and six marks, 101 dots for each line, the line of the lowest point, four small marks and a mark for each way, and the three of the key.
  assert.deepEqual([last.written.length, 2 + 4 + 7 + 3 + 15 + 2 + 3 + 3, last.rects.length, 2 + 3 + 6 + 202 + 1 + 10 + 3], [39, 39, 227, 227]);
  const full = { targetOld: 1, oldDots: 101, oldGone: 4, targetNew: 1, newDots: 101, lowest: 1, newGone: 4 };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 342), textsAt(last, 364)], [wantedTable(full), wantedBoxes(full), [[PRACTICE, 28, AMBER]], [[PRACTICE_SHARE, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped: all on the label', 55, DIM], ['the rule: a soft share for all classes', 355, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 38 * 6.3 * 1.1 < 778, 55 + 28 * 6.3 * 1.1 < 330,
    last.written.every((entry) => entry.align === 'left')], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, scene(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
