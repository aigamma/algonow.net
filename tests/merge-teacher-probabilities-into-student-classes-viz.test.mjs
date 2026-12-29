// The lesson animation must replay the real merge: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, merge, mergeByMax, top, softmax, addUp, mergeLogits, W, H } from '../scenarios/merge-teacher-probabilities-into-student-classes/visuals/labelMergeModel.js';
import { DROP, CLOSE_IN, COLOR, LEFT, GROUP_X, BAR_STEP, BAR_W, BASE, SCALE, PANEL_X, ROW_Y, TICKET_Y, TICKET_PITCH, RANDOM_Y, PRACTICE_Y, COMPARE_Y, PRACTICE_LINE, PRACTICE_STEPS, randomLine, shippedText, rightClassWrongShare } from '../scenarios/merge-teacher-probabilities-into-student-classes/visuals/labelMergeModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/merge-teacher-probabilities-into-student-classes/python/fixtures/tickets.json');
const expected = read('../scenarios/merge-teacher-probabilities-into-student-classes/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const labels = Object.keys(data.classOf);
const fineOf = (values) => Object.fromEntries(labels.map((label, index) => [label, values[index]]));
const four = (shares) => Object.values(shares).map((share) => share.toFixed(4));
const close = (a, b) => Math.abs(a - b) < 1e-9;

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const first = fineOf(data.tickets[0].probabilities);
  assert.deepEqual([four(merge(first, data.classOf)), four(mergeByMax(first, data.classOf))], [['0.6000', '0.3300', '0.0700'], ['0.3929', '0.5357', '0.0714']]);
  assert.deepEqual(Object.keys(merge(first, data.classOf)), ['billing', 'access', 'bug'], 'the classes come in the order their first intent appears');
  // Each merged probability is the sum over the intents of its class, taken class by class.
  for (const { probabilities } of data.tickets) {
    const fine = fineOf(probabilities);
    const merged = merge(fine, data.classOf);
    for (const [name, share] of Object.entries(merged)) {
      const wanted = labels.filter((label) => data.classOf[label] === name).reduce((sum, label) => sum + fine[label], 0);
      assert.ok(close(share, wanted), name);
    }
    assert.ok(close(Object.values(merged).reduce((sum, share) => sum + share, 0), 1));
  }
  assert.throws(() => merge({ ...first, other: 0 }, data.classOf), /the teacher label other has no student class/);
  assert.throws(() => merge({ refund: 0.22, invoice: 0.2, password: 0.3 }, data.classOf), /the teacher's probabilities add up to 0.720, not to 1/);
  assert.throws(() => merge({}, data.classOf), /add up to 0.000, not to 1/);
  assert.deepEqual([top({ billing: 0.2, access: 0.5, bug: 0.3 }), top({ billing: 0.4, access: 0.4, bug: 0.2 })], ['access', 'billing']);
  // The practice answer: the softmax of the merged logits is the merge of the softmax.
  const logits = fineOf(data.logits);
  const viaLogits = softmax(mergeLogits(logits, data.classOf));
  const viaShares = merge(softmax(logits), data.classOf);
  for (const name of Object.keys(viaShares)) assert.ok(close(viaLogits[name], viaShares[name]), name);
  assert.deepEqual(four(softmax(addUp(logits, data.classOf))), ['0.9916', '0.0074', '0.0010']);
  assert.throws(() => mergeLogits({ other: 1 }, data.classOf), /the teacher label other has no student class/);
  assert.equal(data.tickets.length, 4, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-five seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'first', 'rest', 'compare', 'tickets', 'random', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["The teacher's 9 probabilities for one ticket. Three intents belong to each of the student's classes: billing, access, and bug",
    'What shipped took the largest intent of each class, 0.22, 0.30, and 0.04, and scaled them to add up to one. That makes access the top class, with 0.54',
    'Billing has three intents that each got about a fifth: 0.22 plus 0.20 plus 0.18 is 0.60',
    'Access adds up to 0.33, and bug to 0.07. The teacher puts most of its weight on billing',
    'So the student is taught billing 0.60, where what shipped taught access 0.54',
    'On the 4 tickets, what shipped teaches the wrong class for 2, and is off by up to 20.7 points. Where the class is right, the probability can still be wrong: 0.69 for 0.55',
    'On 2,000 random teacher outputs, what shipped changes the top class for 360 of them: 18.0%',
    'so add up their exponentials, and take the logarithm of each sum']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const output = fs.readFileSync(new URL('../scenarios/merge-teacher-probabilities-into-student-classes/python/fixtures/expected-output.txt', import.meta.url), 'utf8');
  for (const printed of ['added up:   billing 0.60, access 0.33, bug 0.07   -> billing', 'as shipped: billing 0.39, access 0.54, bug 0.07   -> access   the wrong class', 'the wrong class for 2 of 4 tickets', 'off by up to 20.7 points']) assert.ok(output.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('what shipped marks the largest bar of each class, and the sums come class by class after it', () => {
  const shipped = beatOf('shipped');
  const marked = scene(shipped.start + shipped.duration - 0.01);
  assert.deepEqual(marked.fine.filter((bar) => bar.picked === 1).map((bar) => [bar.name, bar.share]), [['refund', '0.22'], ['password', '0.30'], ['crash', '0.04']]);
  assert.ok(marked.student.every((entry) => entry.shippedGrown === 1 && entry.addedGrown === 0), 'the amber bars stand alone first');
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    const added = at.student.map((entry) => entry.addedGrown);
    for (let index = 1; index < added.length; index += 1) assert.ok(added[index - 1] >= added[index], `the classes are added up in order at ${t}`);
    at.sums.forEach((entry, index) => assert.equal(entry.alpha, at.student[index].addedGrown, 'a sum is written while its bar grows'));
    if (added[0] > 0) assert.ok(at.student.every((entry) => entry.shippedGrown === 1), `what shipped is complete before the first sum at ${t}`);
    if (at.fine.some((bar) => bar.picked > 0)) assert.ok(at.fine.every((bar) => bar.shown === 1), `the nine bars are on show before any is marked at ${t}`);
    if (at.compare.alpha > 0) assert.ok(added.every((value) => value === 1), `the comparison waits for the three sums at ${t}`);
    if (at.tickets.some((entry) => entry.alpha > 0)) assert.equal(at.compare.alpha, 1);
    if (at.random.alpha > 0) assert.ok(at.tickets.every((entry) => entry.alpha === 1));
  }
  const first = beatOf('first');
  const during = scene(first.start + first.duration - 0.01);
  assert.deepEqual(during.student.map((entry) => entry.addedGrown), [1, 0, 0], 'billing is added up by itself');
  assert.deepEqual(during.sums[0], { name: 'billing', parts: ['0.22', '0.20', '0.18'], total: '0.6000', alpha: 1 });
});

test('the final scene holds the nine bars, the six bars of the student, the four tickets, and the counts', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual(end.fine.map((bar) => [bar.name, bar.class, bar.share, bar.group, bar.shown]), trace.intents.map((intent, index) => [intent.name, intent.class, trace.tickets[0].fine[index], Math.floor(index / 3), 1]));
  assert.deepEqual(end.student.map((entry) => [entry.name, entry.added, entry.shipped, entry.addedGrown, entry.shippedGrown]),
    [['billing', '0.6000', '0.3929', 1, 1], ['access', '0.3300', '0.5357', 1, 1], ['bug', '0.0700', '0.0714', 1, 1]]);
  assert.deepEqual(end.compare, { alpha: 1, topAdded: 'billing', topShipped: 'access' });
  assert.deepEqual(end.tickets.map((entry) => [entry.topAdded, entry.topShipped, entry.alpha]), [['billing', 'access', 1], ['access', 'access', 1], ['bug', 'access', 1], ['billing', 'billing', 1]]);
  assert.deepEqual(end.random, { alpha: 1, runs: 2000, flips: 360, percent: '18.0' });
  assert.equal(end.practice, 1);
});

test('the bars of the figure are the numbers of the first ticket', () => {
  const end = scene(timeline.duration);
  const sums = end.sums.map((entry) => entry.parts.reduce((total, part) => total + Number(part), 0));
  end.sums.forEach((entry, index) => assert.ok(close(sums[index], Number(entry.total)), `${entry.parts.join(' + ')} is ${entry.total}`));
  const largest = end.fine.filter((bar) => bar.picked === 1).map((bar) => Number(bar.share));
  const total = largest.reduce((sum, value) => sum + value, 0);
  end.student.forEach((entry, index) => assert.equal((largest[index] / total).toFixed(4), entry.shipped, 'an amber bar is the largest of its class, scaled'));
});

test('every sampled moment is consistent: nine bars, three classes, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.fine.length, at.student.length, at.tickets.length], [9, 3, 4]);
    const values = [...at.fine.flatMap((bar) => [bar.shown, bar.picked]), ...at.student.flatMap((entry) => [entry.addedGrown, entry.shippedGrown]), at.compare.alpha,
      ...at.tickets.map((entry) => entry.alpha), at.random.alpha, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
});

test('drawScene runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'stroke']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// The recorder of the moving figures, measuring text as the QA recorder does (six pixels a character).
const measureText = (text) => ({ width: String(text).length * 6 });
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? measureText : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  const now = scene(seconds);
  drawScene(ctx, now);
  return { ...out, scene: now };
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const framesIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]); return out; };
const seen = (frames, find) => frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
// A text that drops (or, with `below`, rises) DROP px into its place and settles there; gives when it was first seen.
const comesIn = (frames, find, rest, what, below = false) => {
  const items = seen(frames, find);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  rising(below ? values.map((y) => -y) : values, what);
  assert.ok(distinct(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values[values.length - 1], rest, 1e-9), `${what} comes ${DROP} px into place`);
  return items[0][0];
};
// A ring path that closes in on its box from CLOSE_IN px out, in its colour; gives when it was first seen.
const ringCloses = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6) && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6));
  const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  rising(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(distinct(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths[widths.length - 1], box[2], 1e-9), `the ring on ${what} is seen closing in`);
  return frames.find(([, drawn]) => own(drawn))[0];
};
const ticket = trace.tickets[0];
const shareOf = (index) => Number(ticket.fine[index]);
const barX = (index) => GROUP_X[Math.floor(index / 3)] + (index % 3) * BAR_STEP;
const heightOf = (index) => Math.max(1, shareOf(index) * SCALE);
const teacherBox = (index) => [barX(index) - 4, BASE - heightOf(index) - 18, BAR_W + 8, heightOf(index) + 21];
const studentBox = (group, row) => {
  const share = row === 'added' ? ticket.added[group] : ticket.shipped[group];
  const width = Math.max(2, Number(share) * 180);
  return [PANEL_X[group] - 3, ROW_Y[row] - 3, width + 8 + Number(share).toFixed(2).length * 6 + 6, 18];
};
const textBox = (x, y, text) => [x - 4, y - 11, text.length * 6 + 8, 15];
const groupEnds = (group) => [GROUP_X[group], GROUP_X[group] + 2 * BAR_STEP + BAR_W];
const largestOf = (group) => [0, 1, 2].map((k) => group * 3 + k).reduce((best, index) => (shareOf(index) > shareOf(best) ? index : best));

test('the nine bars grow up from the base one after another, each value riding its bar, and each line grows as its group comes in, the class name rising into place', () => {
  const frames = framesIn(beatOf('intro'));
  const firsts = trace.intents.map((intent, index) => {
    const own = (drawn) => drawn.rects.find((rect) => rect.color === COLOR.tint && within(rect.x, barX(index)) && rect.w === BAR_W && rect.alpha > 0);
    const shown = frames.map(([t, drawn]) => [t, drawn, own(drawn)]).filter(([, , rect]) => rect);
    const heights = shown.map(([, , rect]) => rect.h);
    rising(heights, `the ${intent.name} bar`);
    assert.ok(distinct(heights) >= 4 && within(heights[0], 1, 0.5) && within(heights[heights.length - 1], heightOf(index), 1e-9), `the ${intent.name} bar grows to ${ticket.fine[index]}`);
    for (const [, drawn, rect] of shown) {
      assert.ok(within(rect.y + rect.h, BASE, 1e-9), `the ${intent.name} bar stands on the base`);
      assert.ok(drawn.texts.some((item) => item.text === ticket.fine[index] && within(item.x, barX(index) + BAR_W / 2) && within(item.y, rect.y - 6, 1e-9)), `the value of ${intent.name} rides its bar`);
    }
    return shown[0][0];
  });
  rising(firsts, 'one bar after another');
  assert.equal(distinct(firsts), trace.intents.length);
  trace.classes.forEach((name, group) => {
    const [from, to] = groupEnds(group);
    const reach = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.line && within(item.box[0], from) && within(item.box[1], BASE + 22.5))).filter(Boolean).map((item) => item.box[2]);
    rising(reach, `the line of ${name}`);
    assert.ok(distinct(reach) >= 5 && within(reach[reach.length - 1], to, 1e-9), `the line of ${name} grows across its group`);
    const named = comesIn(frames, (item) => item.text === name && within(item.x, (from + to) / 2), BASE + 38, `the class name ${name}`, true);
    assert.ok(named > firsts[group * 3 + 2] - 1e-9, `${name} comes in with the last bar of its group`);
  });
});

test('what shipped closes an amber outline on the largest bar of each group, one group after another, the labels drop in as the amber bars grow, and a ring closes on access, the top class', () => {
  const frames = framesIn(beatOf('shipped'));
  const firsts = trace.classes.map((name, group) => {
    const index = largestOf(group);
    const box = [barX(index) - 2, BASE - heightOf(index) - 2, BAR_W + 4, heightOf(index) + 4];
    const own = (drawn) => drawn.strokes.find((item) => item.color === COLOR.amber && item.alpha > 0 && within(item.x + item.w / 2, box[0] + box[2] / 2, 1e-6) && within(item.y + item.h / 2, box[1] + box[3] / 2, 1e-6));
    const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.w);
    rising(widths.map((w) => -w), `the outline on ${trace.intents[index].name}`);
    assert.ok(distinct(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths[widths.length - 1], box[2], 1e-9), `the outline closes in on ${trace.intents[index].name}`);
    return frames.find(([, drawn]) => own(drawn))[0];
  });
  assert.deepEqual(trace.classes.map((name, group) => trace.intents[largestOf(group)].name), ['refund', 'password', 'crash']);
  rising(firsts, 'one group after another');
  assert.equal(distinct(firsts), 3);
  const head = comesIn(frames, (item) => item.text === 'the student' && within(item.x, LEFT), 262, 'the student label');
  comesIn(frames, (item) => item.text === 'as shipped' && within(item.x, LEFT), ROW_Y.shipped + 10, 'the as shipped label');
  assert.ok(head > Math.max(...firsts), 'the labels come after the outlines');
  const names = trace.classes.map((name, group) => comesIn(frames, (item) => item.text === name && within(item.x, PANEL_X[group]), 262, `the student's ${name}`));
  rising(names, 'with their bars, one after another');
  assert.equal(ticket.topShipped, 'access');
  ringCloses(frames, COLOR.amber, studentBox(trace.classes.indexOf('access'), 'shipped'), 'the amber bar of access');
});

test('each class is added up with a green ring closing on each of its bars in turn while its sum drops in, and then a ring marks billing, where most of the weight went', () => {
  trace.classes.forEach((name, group) => {
    const frames = framesIn(beatOf(group === 0 ? 'first' : 'rest'));
    const rings = [0, 1, 2].map((k) => ringCloses(frames, COLOR.green, teacherBox(group * 3 + k), `the ${trace.intents[group * 3 + k].name} bar`));
    rising(rings, `the bars of ${name} one after another`);
    assert.equal(distinct(rings), 3);
    const parts = [0, 1, 2].map((k) => ticket.fine[group * 3 + k]);
    const [from, to] = groupEnds(group);
    const sum = comesIn(frames, (item) => item.text === `${parts.join(' + ')} = ${Number(ticket.added[group]).toFixed(2)}` && within(item.x, (from + to) / 2), BASE + 56, `the sum of ${name}`);
    assert.ok(within(sum, rings[0], 1e-9), `the sum of ${name} starts with its first ring`);
  });
  comesIn(framesIn(beatOf('first')), (item) => item.text === 'added up' && within(item.x, LEFT), ROW_Y.added + 10, 'the added up label');
  assert.equal(ticket.topAdded, 'billing');
  ringCloses(framesIn(beatOf('rest')), COLOR.green, studentBox(0, 'added'), 'the green bar of billing');
});

test('the comparison drops in, and rings mark the two answers and then the largest piece of each class', () => {
  const frames = framesIn(beatOf('compare'));
  const lines = [comesIn(frames, (item) => item.text === 'the student is taught: billing', COMPARE_Y, 'the green line'), comesIn(frames, (item) => item.text === 'as shipped it was taught: access', COMPARE_Y, 'the red line')];
  const order = [
    ringCloses(frames, COLOR.green, studentBox(0, 'added'), 'billing added up, 0.60'),
    ringCloses(frames, COLOR.amber, studentBox(1, 'shipped'), 'access as shipped, 0.54'),
    ringCloses(frames, COLOR.ink, teacherBox(largestOf(0)), 'refund, the largest piece of billing'),
    ringCloses(frames, COLOR.ink, teacherBox(largestOf(1)), 'password, the one large piece of access'),
  ];
  rising([...lines.slice(0, 1), ...order], 'the lines first, then the answers, then the pieces');
  assert.equal(distinct(order), 4);
  assert.ok(shareOf(largestOf(0)) < shareOf(largestOf(1)), 'the largest piece of billing is smaller than that of access');
});

test('the four tickets rise in one after another, a red ring closes on each wrong class as its row lands, and an amber ring on the right class with the wrong probability', () => {
  const frames = framesIn(beatOf('tickets'));
  const firsts = trace.tickets.map((entry, k) => {
    const y = TICKET_Y + k * TICKET_PITCH;
    const first = comesIn(frames, (item) => item.text === entry.text && within(item.x, LEFT), y, `ticket ${k + 1}`, true);
    comesIn(frames, (item) => item.text === shippedText({ classes: trace.classes }, entry) && within(item.x, 450), y, `what shipped for ticket ${k + 1}`, true);
    return first;
  });
  rising(firsts, 'one ticket after another');
  assert.equal(distinct(firsts), 4);
  const wrong = trace.tickets.map((entry, k) => k).filter((k) => trace.tickets[k].topAdded !== trace.tickets[k].topShipped);
  assert.deepEqual(wrong, [0, 2]);
  for (const k of wrong) {
    const ringed = ringCloses(frames, COLOR.red, textBox(680, TICKET_Y + k * TICKET_PITCH, 'the wrong class'), `the wrong class of ticket ${k + 1}`);
    assert.ok(ringed > firsts[k] + 0.4 - 1e-9, `the ring waits for ticket ${k + 1} to land`);
  }
  const same = rightClassWrongShare(trace);
  assert.equal(same, 3);
  assert.equal(shippedText({ classes: trace.classes }, trace.tickets[same]), 'as shipped: billing 0.69');
  ringCloses(frames, COLOR.amber, textBox(450, TICKET_Y + same * TICKET_PITCH, 'as shipped: billing 0.69'), 'the right class with the wrong probability');
});

test('the random count rises in, and rings mark the two thousand outputs and then the 360 whose top class changed', () => {
  const frames = framesIn(beatOf('random'));
  const line = randomLine(trace.random);
  comesIn(frames, (item) => item.text === line, RANDOM_Y, 'the random count', true);
  const runs = ringCloses(frames, COLOR.ink, textBox(LEFT, RANDOM_Y, '2,000 random teacher outputs'), 'the two thousand outputs');
  const part = '360 of them (18.0%)';
  const flips = ringCloses(frames, COLOR.red, textBox(LEFT + line.indexOf(part) * 6, RANDOM_Y, part), 'the 360 that changed');
  assert.ok(runs < flips, 'the outputs first, then the ones that changed');
});

test('the practice line rises in, and amber rings mark its two steps in order', () => {
  const frames = framesIn(beatOf('practice'));
  comesIn(frames, (item) => item.text === PRACTICE_LINE, PRACTICE_Y, 'the practice line', true);
  const steps = PRACTICE_STEPS.map((part) => ringCloses(frames, COLOR.amber, textBox(LEFT + PRACTICE_LINE.indexOf(part) * 6, PRACTICE_Y, part), `"${part}"`));
  assert.deepEqual(PRACTICE_STEPS, ['add up their exponentials', 'take the logarithm of each sum']);
  rising(steps, 'first add up, then take the logarithm');
  assert.equal(distinct(steps), 2);
});

test('every step ends on its own picture: no ring, every bar, line, outline and text in place', () => {
  const tops = trace.intents.map((intent, index) => BASE - heightOf(index) - 6);
  const rests = [36, 58, ...tops, BASE + 14, BASE + 38, BASE + 56, 262, ROW_Y.added + 10, ROW_Y.shipped + 10, COMPARE_Y,
    ...trace.tickets.map((entry, k) => TICKET_Y + k * TICKET_PITCH), RANDOM_Y, PRACTICE_Y];
  for (const beat of timeline.beats) {
    const drawn = drawnAt(beat.start + beat.duration - 1e-6);
    assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.color !== COLOR.line && item.alpha > 0).length, 0, `no ring at the end of ${beat.kind}`);
    for (const item of drawn.texts) assert.ok(rests.some((y) => within(item.y, y, 1e-9)), `"${item.text}" in place at the end of ${beat.kind}`);
    for (const rect of drawn.rects.filter((item) => item.color === COLOR.tint)) {
      const index = trace.intents.findIndex((intent, k) => within(rect.x, barX(k)));
      assert.ok(index >= 0 && within(rect.h, heightOf(index), 1e-9), `a teacher bar whole at the end of ${beat.kind}`);
    }
    for (const line of drawn.paths.filter((item) => item.color === COLOR.line)) assert.ok([0, 1, 2].some((group) => within(line.box[2], groupEnds(group)[1], 1e-9)), `a group line whole at the end of ${beat.kind}`);
    for (const box of drawn.strokes) assert.ok([0, 1, 2].some((group) => within(box.w, BAR_W + 4, 1e-9) && within(box.h, heightOf(largestOf(group)) + 4, 1e-9)), `an outline at its own size at the end of ${beat.kind}`);
  }
});
