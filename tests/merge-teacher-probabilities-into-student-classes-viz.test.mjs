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

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further inputs (alternate-inputs.json): a food delivery app, whose first
// ticket spreads its weight over three intents of delivery while its single largest intent is a refund, and a bank,
// whose first ticket spreads its weight over three intents of transfers while its single largest is fraud. Their
// traces (alternate-traces.json) are what the Python suite derives from the real functions. The tests below hold each
// to what the lesson's own tickets are held to, against what is found here apart from the model: every merged
// probability an exact sum of whole hundredths taken class by class, every one as shipped the largest of its class
// over the sum of the largest, the captions written from those numbers, and every bar, ring and text in its place.
import { createHash } from 'node:crypto';
import { frame } from './helpers/lesson-motion.mjs';
import { INTENT_MAX, CLASS_MAX, TEXT_MAX, TALLEST } from '../scenarios/merge-teacher-probabilities-into-student-classes/visuals/labelMergeModel.js';

const alternateInputs = read('../scenarios/merge-teacher-probabilities-into-student-classes/python/fixtures/alternate-inputs.json');
const alternateTraces = read('../scenarios/merge-teacher-probabilities-into-student-classes/python/fixtures/alternate-traces.json');
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's tickets");
const FURTHER_LABELS = ['a food delivery app', 'a bank'];
const further = () => alternateInputs.map((input, index) => replayOf(input, alternateTraces[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
// What drawScene draws at a moment, text measured as the lesson's own tests measure it, six pixels a character.
const drawnFor = (replay, seconds) => {
  const out = motionRecorder(W, H);
  const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? measureText : target[key]), set: (target, key, value) => { target[key] = value; return true; } });
  drawScene(ctx, replay.at(seconds));
  return out;
};
const framesOf = (replay, kind) => {
  const beat = beatIn(replay, kind);
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnFor(replay, t)]);
  return out;
};

// What an input comes to, found here apart from the model, in whole hundredths: for each ticket the sum of each class,
// taken class by class over every intent of the class, and the largest of each class and the sum of the largest.
const studyOf = (input) => {
  const labels = Object.keys(input.classOf);
  const classes = [];
  for (const label of labels) if (!classes.includes(input.classOf[label])) classes.push(input.classOf[label]);
  const members = classes.map((name) => labels.flatMap((label, index) => (input.classOf[label] === name ? [index] : [])));
  const tickets = input.tickets.map(({ text, probabilities }) => {
    const cents = probabilities.map((value) => Math.round(value * 100));
    const sums = members.map((indices) => indices.reduce((total, index) => total + cents[index], 0));
    const largest = members.map((indices) => Math.max(...indices.map((index) => cents[index])));
    const total = largest.reduce((one, other) => one + other, 0);
    const firstOf = (values) => classes[values.indexOf(Math.max(...values))];
    return { text, cents, sums, largest, total, topAdded: firstOf(sums), topShipped: firstOf(largest),
      gaps: classes.map((name, group) => Math.abs(largest[group] / total - sums[group] / 100)) };
  });
  return { labels, classes, members, tickets, wrong: tickets.filter((entry) => entry.topAdded !== entry.topShipped).length,
    gap: Math.max(...tickets.flatMap((entry) => entry.gaps)) };
};
const hundredth = (part) => (part / 100).toFixed(2);
// A probability as shipped as the figure writes it: four decimals in the trace, two of them on the canvas and in the captions.
const written = (value) => Number(value.toFixed(4)).toFixed(2);
const shippedShare = (entry, group) => entry.largest[group] / entry.total;
// The captions' example: the first ticket where what shipped teaches the right class, with its probability, written
// with four decimals, more than 0.05 off the one added up.
const exampleOf = (s) => s.tickets.findIndex((entry) => {
  const group = s.classes.indexOf(entry.topAdded);
  return entry.topAdded === entry.topShipped && Math.abs(Number(shippedShare(entry, group).toFixed(4)) - Number((entry.sums[group] / 100).toFixed(4))) > 0.05;
});
const listOf = (names) => (names.length > 2 ? `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}` : names.join(' and '));
const grouped = (count) => count.toLocaleString('en-US');
const titled = (name) => `${name[0].toUpperCase()}${name.slice(1)}`;
// The eight captions, written here from the numbers alone.
const captionsFor = (input) => {
  const s = studyOf(input);
  const [first] = s.tickets;
  const top = s.classes.indexOf(first.topShipped);
  const same = s.tickets[exampleOf(s)];
  const sameGroup = s.classes.indexOf(same.topAdded);
  const { runs, flips } = input.random;
  return [
    `The teacher's 9 probabilities for one ticket. Three intents belong to each of the student's classes: ${listOf(s.classes)}.`,
    `What shipped took the largest intent of each class, ${listOf(first.largest.map(hundredth))}, and scaled them to add up to one. That makes ${first.topShipped} the top class, with ${written(shippedShare(first, top))}.`,
    `Add the probabilities up. ${titled(s.classes[0])} has three intents that each got about a fifth: ${s.members[0].map((index) => hundredth(first.cents[index])).join(' plus ')} is ${hundredth(first.sums[0])}.`,
    `${titled(s.classes[1])} adds up to ${hundredth(first.sums[1])}, and ${s.classes[2]} to ${hundredth(first.sums[2])}. The teacher puts most of its weight on ${first.topAdded}, spread over three intents.`,
    `So the student is taught ${first.topAdded} ${hundredth(first.sums[s.classes.indexOf(first.topAdded)])}, where what shipped taught ${first.topShipped} ${written(shippedShare(first, top))}. The weight of ${first.topAdded} was spread, and its largest piece was smaller than the one large piece of ${first.topShipped}.`,
    `On the 4 tickets, what shipped teaches the wrong class for ${s.wrong}, and is off by up to ${(100 * s.gap).toFixed(1)} points. Where the class is right, the probability can still be wrong: ${written(shippedShare(same, sameGroup))} for ${hundredth(same.sums[sameGroup])}.`,
    `On ${grouped(runs)} random teacher outputs, what shipped changes the top class for ${flips} of them: ${(100 * flips / runs).toFixed(1)}%.`,
    'Practice variation: a teacher that gives logits. Adding logits up would multiply the probabilities, so add up their exponentials, and take the logarithm of each sum.',
  ];
};
const BG = '#0d1119';
const PRACTICE_TEXT = 'practice: for a teacher that gives logits, add up their exponentials and take the logarithm of each sum';
const heightFor = (cents) => Math.max(1, (cents / 100) * SCALE);
const pickedOf = (s, entry) => s.members.map((indices) => indices.reduce((best, index) => (entry.cents[index] > entry.cents[best] ? index : best)));
const widthFor = (value) => Math.max(2, Number(value.toFixed(4)) * 180);
// Every text of the finished picture, written here from the numbers alone: what it says, where it stands, its color.
const finishedTextsFor = (input) => {
  const s = studyOf(input);
  const [first] = s.tickets;
  const picked = pickedOf(s, first);
  const out = [['nine probabilities from the teacher become three for the student', LEFT, 36, COLOR.ink], [`the teacher, for the ticket: ${first.text}`, LEFT, 58, COLOR.dim]];
  s.labels.forEach((label, index) => {
    const x = barX(index) + BAR_W / 2;
    out.push([hundredth(first.cents[index]), x, BASE - heightFor(first.cents[index]) - 6, picked.includes(index) ? COLOR.amber : COLOR.ink], [label, x, BASE + 14, COLOR.dim]);
  });
  s.classes.forEach((name, group) => {
    const [from, to] = groupEnds(group);
    out.push([name, (from + to) / 2, BASE + 38, COLOR.ink],
      [`${s.members[group].map((index) => hundredth(first.cents[index])).join(' + ')} = ${hundredth(first.sums[group])}`, (from + to) / 2, BASE + 56, COLOR.green]);
  });
  out.push(['the student', LEFT, 262, COLOR.dim], ['added up', LEFT, 283, COLOR.green], ['as shipped', LEFT, 303, COLOR.amber]);
  s.classes.forEach((name, group) => {
    out.push([name, PANEL_X[group], 262, COLOR.ink], [hundredth(first.sums[group]), PANEL_X[group] + widthFor(first.sums[group] / 100) + 8, 283, COLOR.green],
      [written(shippedShare(first, group)), PANEL_X[group] + widthFor(shippedShare(first, group)) + 8, 303, COLOR.amber]);
  });
  out.push([`the student is taught: ${first.topAdded}`, LEFT, COMPARE_Y, COLOR.green], [`as shipped it was taught: ${first.topShipped}`, 330, COMPARE_Y, COLOR.red]);
  s.tickets.forEach((entry, k) => {
    const y = TICKET_Y + k * TICKET_PITCH;
    out.push([entry.text, LEFT, y, COLOR.ink], [`${entry.topAdded} ${hundredth(entry.sums[s.classes.indexOf(entry.topAdded)])}`, 330, y, COLOR.green],
      [`as shipped: ${entry.topShipped} ${written(shippedShare(entry, s.classes.indexOf(entry.topShipped)))}`, 450, y, COLOR.amber]);
    if (entry.topAdded !== entry.topShipped) out.push(['the wrong class', 680, y, COLOR.red]);
  });
  const { runs, flips } = input.random;
  out.push([`${grouped(runs)} random teacher outputs: what shipped changes the top class for ${flips} of them (${(100 * flips / runs).toFixed(1)}%)`, LEFT, RANDOM_Y, COLOR.ink],
    [PRACTICE_TEXT, LEFT, PRACTICE_Y, COLOR.amber]);
  return out;
};
// The boxes and lines of the finished picture: the background, the nine bars of the teacher, the student's six bars,
// the amber outline on the largest bar of each group, and the line under each group.
const finishedShapesFor = (input) => {
  const s = studyOf(input);
  const [first] = s.tickets;
  const rects = [[0, 0, W, H, BG], ...s.labels.map((label, index) => [barX(index), BASE - heightFor(first.cents[index]), BAR_W, heightFor(first.cents[index]), COLOR.tint]),
    ...s.classes.flatMap((name, group) => [[PANEL_X[group], 273, widthFor(first.sums[group] / 100), 12, COLOR.green], [PANEL_X[group], 293, widthFor(shippedShare(first, group)), 12, COLOR.amber]])];
  const strokes = pickedOf(s, first).map((index) => [barX(index) - 2, BASE - heightFor(first.cents[index]) - 2, BAR_W + 4, heightFor(first.cents[index]) + 4, COLOR.amber]);
  const lines = s.classes.map((name, group) => [...groupEnds(group)]);
  return { rects, strokes, lines };
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.filter((item) => item.alpha > 0).map((item) => [item.text, item.x, item.y, item.color]).sort(byText);
  const want = [...wanted].sort(byText);
  assert.deepEqual(got.map(([text, , , color]) => [text, color]), want.map(([text, , , color]) => [text, color]), `${what}: the texts and their colors`);
  got.forEach(([text, x, y], index) => assert.ok(within(x, want[index][1], 1e-6) && within(y, want[index][2], 1e-6), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
  assert.ok(drawn.every((item) => item.alpha === 1), `${what}: every text is drawn solid`);
};
const byPlace = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3] || (a[4] < b[4] ? -1 : a[4] > b[4] ? 1 : 0);
const sameShapes = (drawn, wanted, what) => {
  for (const kind of ['rects', 'strokes']) {
    const got = drawn[kind].map((item) => [item.x, item.y, item.w, item.h, item.color]).sort(byPlace);
    const want = [...wanted[kind]].sort(byPlace);
    assert.equal(got.length, want.length, `${what}: ${want.length} ${kind}`);
    got.forEach((item, index) => assert.ok(item.slice(0, 4).every((value, at) => within(value, want[index][at], 1e-6)) && item[4] === want[index][4],
      `${what}: ${kind} ${JSON.stringify(item)} is ${JSON.stringify(want[index])}`));
    assert.ok(drawn[kind].every((item) => item.alpha === 1), `${what}: every one of the ${kind} solid`);
  }
  const lines = drawn.paths.map((item) => [item.kind, item.color, ...item.box]);
  assert.deepEqual(lines.map(([kind, color]) => [kind, color]), wanted.lines.map(() => ['stroke', COLOR.line]), `${what}: a line under each group, and no ring`);
  lines.forEach(([, , x0, y0, x1, y1], index) => assert.ok(within(x0, wanted.lines[index][0], 1e-9) && within(x1, wanted.lines[index][1], 1e-9) && within(y0, BASE + 22.5, 1e-9) && within(y1, BASE + 22.5, 1e-9), `${what}: the line of group ${index + 1}`));
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const boxOf = (item) => {
  const width = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - width / 2 : (item.align === 'right' ? item.x - width : item.x);
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the end of each step every text that is shown keeps on the canvas, inside the margin at 872 px, and no two touch.
const keepsApart = (replay, what) => {
  for (const beat of replay.timeline.beats) {
    const still = drawnFor(replay, beat.start + beat.duration - 1e-6).texts.filter((item) => item.alpha > 0).map(boxOf);
    for (const box of still) assert.ok(onCanvas(box) && box.right <= 872 + 1e-9, `${what}, end of ${beat.kind}: "${box.text}" on the canvas, inside the margin`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
  }
};
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (key === 'measureText' ? measureText
        : (Object.hasOwn(state, key) ? state[key] : (...args) => { calls.push(`${String(key)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); }))),
      set: (target, key, value) => { state[key] = value; calls.push(`${String(key)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
// The geometry of an input's first ticket, whose bars the figure draws, as the lesson's own tests measure it.
const geometryOf = (replay) => {
  const first = replay.trace.tickets[0];
  const shareOfBar = (index) => Number(first.fine[index]);
  const heightOfBar = (index) => Math.max(1, shareOfBar(index) * SCALE);
  return {
    first,
    heightOf: heightOfBar,
    teacherBox: (index) => [barX(index) - 4, BASE - heightOfBar(index) - 18, BAR_W + 8, heightOfBar(index) + 21],
    studentBox: (group, row) => {
      const share = row === 'added' ? first.added[group] : first.shipped[group];
      return [PANEL_X[group] - 3, ROW_Y[row] - 3, Math.max(2, Number(share) * 180) + 8 + Number(share).toFixed(2).length * 6 + 6, 18];
    },
    largestOf: (group) => [0, 1, 2].map((k) => group * 3 + k).reduce((best, index) => (shareOfBar(index) > shareOfBar(best) ? index : best)),
  };
};
// What the captions claim of an input, held to its numbers: the first class has three intents of about a fifth and
// most of the weight; what shipped teaches another class, whose one large piece is the largest intent of the ticket
// and at most 0.30, the others at most a third of it; and the example is the first ticket where the class is right
// and the probability clearly wrong, every earlier one being a wrong class or near enough.
const claimsHold = (input, built, label) => {
  const s = studyOf(input);
  const [first] = s.tickets;
  const pieces = (group) => s.members[group].map((index) => first.cents[index]);
  assert.ok(pieces(0).every((part) => part >= 17 && part <= 23), `${label}: three intents of ${s.classes[0]} that each got about a fifth`);
  assert.ok(first.sums[0] > 50 && first.topAdded === s.classes[0], `${label}: most of the weight on ${s.classes[0]}`);
  const group = s.classes.indexOf(first.topShipped);
  const [, second, most] = [...pieces(group)].sort((a, b) => a - b);
  assert.ok(group > 0 && most > Math.max(...pieces(0)) && 3 * second <= most && Math.max(...first.cents) <= 30, `${label}: the one large piece of ${first.topShipped}`);
  const same = rightClassWrongShare(built);
  assert.ok(same >= 0, label);
  const at = s.classes.indexOf(s.tickets[same].topAdded);
  assert.ok(s.tickets[same].topAdded === s.tickets[same].topShipped && s.tickets[same].gaps[at] > 0.05 - 1e-9, `${label}: ticket ${same + 1} has the right class and a probability clearly wrong`);
  s.tickets.slice(0, same).forEach((entry, k) => assert.ok(entry.topAdded !== entry.topShipped || entry.gaps[s.classes.indexOf(entry.topAdded)] <= 0.05 + 1e-9, `${label}: ticket ${k + 1} is no earlier example`));
};

const PUBLISHED = [
  "The teacher's 9 probabilities for one ticket. Three intents belong to each of the student's classes: billing, access, and bug.",
  "What shipped took the largest intent of each class, 0.22, 0.30, and 0.04, and scaled them to add up to one. That makes access the top class, with 0.54.",
  "Add the probabilities up. Billing has three intents that each got about a fifth: 0.22 plus 0.20 plus 0.18 is 0.60.",
  "Access adds up to 0.33, and bug to 0.07. The teacher puts most of its weight on billing, spread over three intents.",
  "So the student is taught billing 0.60, where what shipped taught access 0.54. The weight of billing was spread, and its largest piece was smaller than the one large piece of access.",
  "On the 4 tickets, what shipped teaches the wrong class for 2, and is off by up to 20.7 points. Where the class is right, the probability can still be wrong: 0.69 for 0.55.",
  "On 2,000 random teacher outputs, what shipped changes the top class for 360 of them: 18.0%.",
  "Practice variation: a teacher that gives logits. Adding logits up would multiply the probabilities, so add up their exponentials, and take the logarithm of each sum.",
];
const PUBLISHED_TEXTS = [
  ["nine probabilities from the teacher become three for the student",28,36,"#e9edf6"],
  ["the teacher, for the ticket: charged twice, and the invoice is wrong",28,58,"#9aa5bd"],
  ["0.22",96,106,"#f0b94b"],
  ["refund",96,192,"#9aa5bd"],
  ["0.20",174,112,"#e9edf6"],
  ["invoice",174,192,"#9aa5bd"],
  ["0.18",252,118,"#e9edf6"],
  ["dispute",252,192,"#9aa5bd"],
  ["0.30",371,82,"#f0b94b"],
  ["password",371,192,"#9aa5bd"],
  ["0.02",449,166,"#e9edf6"],
  ["sso",449,192,"#9aa5bd"],
  ["0.01",527,169,"#e9edf6"],
  ["locked",527,192,"#9aa5bd"],
  ["0.04",646,160,"#f0b94b"],
  ["crash",646,192,"#9aa5bd"],
  ["0.02",724,166,"#e9edf6"],
  ["slow",724,192,"#9aa5bd"],
  ["0.01",802,169,"#e9edf6"],
  ["data loss",802,192,"#9aa5bd"],
  ["billing",174,216,"#e9edf6"],
  ["0.22 + 0.20 + 0.18 = 0.60",174,234,"#62d98a"],
  ["access",449,216,"#e9edf6"],
  ["0.30 + 0.02 + 0.01 = 0.33",449,234,"#62d98a"],
  ["bug",724,216,"#e9edf6"],
  ["0.04 + 0.02 + 0.01 = 0.07",724,234,"#62d98a"],
  ["the student",28,262,"#9aa5bd"],
  ["added up",28,283,"#62d98a"],
  ["as shipped",28,303,"#f0b94b"],
  ["billing",150,262,"#e9edf6"],
  ["0.60",266,283,"#62d98a"],
  ["0.39",228.72,303,"#f0b94b"],
  ["access",400,262,"#e9edf6"],
  ["0.33",467.4,283,"#62d98a"],
  ["0.54",504.43,303,"#f0b94b"],
  ["bug",650,262,"#e9edf6"],
  ["0.07",670.6,283,"#62d98a"],
  ["0.07",670.85,303,"#f0b94b"],
  ["the student is taught: billing",28,328,"#62d98a"],
  ["as shipped it was taught: access",330,328,"#e2606c"],
  ["charged twice, and the invoice is wrong",28,356,"#e9edf6"],
  ["billing 0.60",330,356,"#62d98a"],
  ["as shipped: access 0.54",450,356,"#f0b94b"],
  ["the wrong class",680,356,"#e2606c"],
  ["cannot sign in after the reset",28,372,"#e9edf6"],
  ["access 0.95",330,372,"#62d98a"],
  ["as shipped: access 0.95",450,372,"#f0b94b"],
  ["the app freezes and then loses my draft",28,388,"#e9edf6"],
  ["bug 0.64",330,388,"#62d98a"],
  ["as shipped: access 0.52",450,388,"#f0b94b"],
  ["the wrong class",680,388,"#e2606c"],
  ["refund for the outage last week",28,404,"#e9edf6"],
  ["billing 0.55",330,404,"#62d98a"],
  ["as shipped: billing 0.69",450,404,"#f0b94b"],
  ["2,000 random teacher outputs: what shipped changes the top class for 360 of them (18.0%)",28,436,"#e9edf6"],
  ["practice: for a teacher that gives logits, add up their exponentials and take the logarithm of each sum",28,458,"#f0b94b"],
];
const PUBLISHED_DIGEST = '8b7cf484e1e6e3a5ede43594abf7008c8db7ab80a9f273d833e82356e8dedf5d';
const FURTHER_CAPTIONS = [
  [
    "The teacher's 9 probabilities for one ticket. Three intents belong to each of the student's classes: delivery, payment, and account.",
    "What shipped took the largest intent of each class, 0.23, 0.29, and 0.03, and scaled them to add up to one. That makes payment the top class, with 0.53.",
    "Add the probabilities up. Delivery has three intents that each got about a fifth: 0.23 plus 0.19 plus 0.17 is 0.59.",
    "Payment adds up to 0.34, and account to 0.07. The teacher puts most of its weight on delivery, spread over three intents.",
    "So the student is taught delivery 0.59, where what shipped taught payment 0.53. The weight of delivery was spread, and its largest piece was smaller than the one large piece of payment.",
    "On the 4 tickets, what shipped teaches the wrong class for 1, and is off by up to 18.7 points. Where the class is right, the probability can still be wrong: 0.66 for 0.51.",
    "On 1,000 random teacher outputs, what shipped changes the top class for 208 of them: 20.8%.",
    "Practice variation: a teacher that gives logits. Adding logits up would multiply the probabilities, so add up their exponentials, and take the logarithm of each sum.",
  ],
  [
    "The teacher's 9 probabilities for one ticket. Three intents belong to each of the student's classes: transfers, cards, and security.",
    "What shipped took the largest intent of each class, 0.21, 0.04, and 0.28, and scaled them to add up to one. That makes security the top class, with 0.53.",
    "Add the probabilities up. Transfers has three intents that each got about a fifth: 0.21 plus 0.17 plus 0.20 is 0.58.",
    "Cards adds up to 0.09, and security to 0.33. The teacher puts most of its weight on transfers, spread over three intents.",
    "So the student is taught transfers 0.58, where what shipped taught security 0.53. The weight of transfers was spread, and its largest piece was smaller than the one large piece of security.",
    "On the 4 tickets, what shipped teaches the wrong class for 2, and is off by up to 19.8 points. Where the class is right, the probability can still be wrong: 0.62 for 0.52.",
    "On 5,000 random teacher outputs, what shipped changes the top class for 887 of them: 17.7%.",
    "Practice variation: a teacher that gives logits. Adding logits up would multiply the probabilities, so add up their exponentials, and take the logarithm of each sum.",
  ],
];
const REFUSALS = {
  "null in place of the input":
    "the input is an object of exactly classOf, tickets, logits and random",
  "a list in place of the input":
    "the input is an object of exactly classOf, tickets, logits and random",
  "the input without the random outputs":
    "the input is an object of exactly classOf, tickets, logits and random",
  "the input with a note beside its four parts":
    "the input is an object of exactly classOf, tickets, logits and random",
  "the input with a note in place of the random outputs":
    "the input is an object of exactly classOf, tickets, logits and random",
  "eight intents":
    "the teacher has nine intents, each named in small letters, its words one space apart, at most 12 characters: nine bars stand for them, each with its name under it",
  "ten intents":
    "the teacher has nine intents, each named in small letters, its words one space apart, at most 12 characters: nine bars stand for them, each with its name under it",
  "an intent of 13 characters":
    "the teacher has nine intents, each named in small letters, its words one space apart, at most 12 characters: nine bars stand for them, each with its name under it",
  "an intent named with a capital letter":
    "the teacher has nine intents, each named in small letters, its words one space apart, at most 12 characters: nine bars stand for them, each with its name under it",
  "an intent named with two spaces":
    "the teacher has nine intents, each named in small letters, its words one space apart, at most 12 characters: nine bars stand for them, each with its name under it",
  "an intent named with a digit":
    "the teacher has nine intents, each named in small letters, its words one space apart, at most 12 characters: nine bars stand for them, each with its name under it",
  "an intent with a space at its end":
    "the teacher has nine intents, each named in small letters, its words one space apart, at most 12 characters: nine bars stand for them, each with its name under it",
  "an intent with an empty name":
    "the teacher has nine intents, each named in small letters, its words one space apart, at most 12 characters: nine bars stand for them, each with its name under it",
  "null in place of the classes of the intents":
    "the teacher has nine intents, each named in small letters, its words one space apart, at most 12 characters: nine bars stand for them, each with its name under it",
  "a list in place of the classes of the intents":
    "the teacher has nine intents, each named in small letters, its words one space apart, at most 12 characters: nine bars stand for them, each with its name under it",
  "a class of 13 characters":
    "the classes of the intents are [\"billing issue\",\"billing issue\",\"billing issue\",\"access\",\"access\",\"access\",\"bug\",\"bug\",\"bug\"]: three classes of three intents each, the intents of a class one after another, each class named in small letters, its words one space apart, at most 12 characters and not constructor: the bars stand in three groups of three, and the captions say three intents belong to each class",
  "a class named constructor":
    "the classes of the intents are [\"constructor\",\"constructor\",\"constructor\",\"access\",\"access\",\"access\",\"bug\",\"bug\",\"bug\"]: three classes of three intents each, the intents of a class one after another, each class named in small letters, its words one space apart, at most 12 characters and not constructor: the bars stand in three groups of three, and the captions say three intents belong to each class",
  "a class named with a capital letter":
    "the classes of the intents are [\"Billing\",\"Billing\",\"Billing\",\"access\",\"access\",\"access\",\"bug\",\"bug\",\"bug\"]: three classes of three intents each, the intents of a class one after another, each class named in small letters, its words one space apart, at most 12 characters and not constructor: the bars stand in three groups of three, and the captions say three intents belong to each class",
  "a class named with a dash":
    "the classes of the intents are [\"billing\",\"billing\",\"billing\",\"log-in\",\"log-in\",\"log-in\",\"bug\",\"bug\",\"bug\"]: three classes of three intents each, the intents of a class one after another, each class named in small letters, its words one space apart, at most 12 characters and not constructor: the bars stand in three groups of three, and the captions say three intents belong to each class",
  "two classes":
    "the classes of the intents are [\"billing\",\"billing\",\"billing\",\"access\",\"access\",\"access\",\"access\",\"access\",\"access\"]: three classes of three intents each, the intents of a class one after another, each class named in small letters, its words one space apart, at most 12 characters and not constructor: the bars stand in three groups of three, and the captions say three intents belong to each class",
  "four classes":
    "the classes of the intents are [\"billing\",\"billing\",\"billing\",\"access\",\"access\",\"access\",\"bug\",\"bug\",\"data\"]: three classes of three intents each, the intents of a class one after another, each class named in small letters, its words one space apart, at most 12 characters and not constructor: the bars stand in three groups of three, and the captions say three intents belong to each class",
  "the intents of a class not one after another":
    "the classes of the intents are [\"billing\",\"billing\",\"access\",\"billing\",\"access\",\"access\",\"bug\",\"bug\",\"bug\"]: three classes of three intents each, the intents of a class one after another, each class named in small letters, its words one space apart, at most 12 characters and not constructor: the bars stand in three groups of three, and the captions say three intents belong to each class",
  "a class of four intents and one of two":
    "the classes of the intents are [\"billing\",\"billing\",\"billing\",\"billing\",\"access\",\"access\",\"bug\",\"bug\",\"bug\"]: three classes of three intents each, the intents of a class one after another, each class named in small letters, its words one space apart, at most 12 characters and not constructor: the bars stand in three groups of three, and the captions say three intents belong to each class",
  "a class that is a number":
    "the classes of the intents are [\"billing\",\"billing\",\"billing\",\"access\",\"access\",\"access\",7,\"bug\",\"bug\"]: three classes of three intents each, the intents of a class one after another, each class named in small letters, its words one space apart, at most 12 characters and not constructor: the bars stand in three groups of three, and the captions say three intents belong to each class",
  "a class that is null":
    "the classes of the intents are [\"billing\",\"billing\",\"billing\",\"access\",\"access\",\"access\",null,\"bug\",\"bug\"]: three classes of three intents each, the intents of a class one after another, each class named in small letters, its words one space apart, at most 12 characters and not constructor: the bars stand in three groups of three, and the captions say three intents belong to each class",
  "the third class null for each of its intents":
    "the classes of the intents are [\"billing\",\"billing\",\"billing\",\"access\",\"access\",\"access\",null,null,null]: three classes of three intents each, the intents of a class one after another, each class named in small letters, its words one space apart, at most 12 characters and not constructor: the bars stand in three groups of three, and the captions say three intents belong to each class",
  "three tickets":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "five tickets":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "five tickets, two of them the same":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "a ticket of 47 characters":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "two tickets with the same text":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "a ticket with two spaces in its text":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "a ticket with a quote mark in its text":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "a ticket with a colon in its text":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "a ticket that starts with a space":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "an empty ticket":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "a ticket whose text is a number":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "a ticket whose text is a list":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "a ticket with a note beside its text and probabilities":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "a ticket without its text":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "null in place of a ticket":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "null in place of the tickets":
    "the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , . ' ? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row",
  "probabilities of 0.615 and 0.085":
    "the probabilities of ticket 2 are [0.01,0.01,0,0.615,0.085,0.25,0.02,0.01,0]: nine, one for each intent, each a whole number of hundredths from 0 to 1, adding up to 1: the figure writes them with two decimals, and its sums add up what it writes",
  "probabilities of 0.6151 and 0.0849, adding up to 1":
    "the probabilities of ticket 2 are [0.01,0.01,0,0.6151,0.0849,0.25,0.02,0.01,0]: nine, one for each intent, each a whole number of hundredths from 0 to 1, adding up to 1: the figure writes them with two decimals, and its sums add up what it writes",
  "probabilities adding up to 0.99":
    "the probabilities of ticket 2 are [0.01,0.01,0,0.61,0.08,0.25,0.02,0.01,0]: nine, one for each intent, each a whole number of hundredths from 0 to 1, adding up to 1: the figure writes them with two decimals, and its sums add up what it writes",
  "probabilities adding up to 1.01":
    "the probabilities of ticket 2 are [0.01,0.01,0,0.63,0.08,0.25,0.02,0.01,0]: nine, one for each intent, each a whole number of hundredths from 0 to 1, adding up to 1: the figure writes them with two decimals, and its sums add up what it writes",
  "eight probabilities":
    "the probabilities of ticket 2 are [0.01,0.01,0,0.62,0.08,0.25,0.02,0.01]: nine, one for each intent, each a whole number of hundredths from 0 to 1, adding up to 1: the figure writes them with two decimals, and its sums add up what it writes",
  "a probability below 0":
    "the probabilities of ticket 2 are [-0.01,0.03,0,0.62,0.08,0.25,0.02,0.01,0]: nine, one for each intent, each a whole number of hundredths from 0 to 1, adding up to 1: the figure writes them with two decimals, and its sums add up what it writes",
  "a probability written -0.0":
    "the probabilities of ticket 2 are [0.01,0.01,-0.0,0.62,0.08,0.25,0.02,0.01,0]: nine, one for each intent, each a whole number of hundredths from 0 to 1, adding up to 1: the figure writes them with two decimals, and its sums add up what it writes",
  "a probability that is a text":
    "the probabilities of ticket 2 are [0.01,0.01,0,\"0.62\",0.08,0.25,0.02,0.01,0]: nine, one for each intent, each a whole number of hundredths from 0 to 1, adding up to 1: the figure writes them with two decimals, and its sums add up what it writes",
  "a probability that is true":
    "the probabilities of ticket 2 are [0.01,0.01,0,true,0.08,0.25,0.02,0.01,0]: nine, one for each intent, each a whole number of hundredths from 0 to 1, adding up to 1: the figure writes them with two decimals, and its sums add up what it writes",
  "null in place of the probabilities":
    "the probabilities of ticket 2 are null: nine, one for each intent, each a whole number of hundredths from 0 to 1, adding up to 1: the figure writes them with two decimals, and its sums add up what it writes",
  "a largest intent of 0.31 in the first ticket":
    "the first ticket gives an intent 0.31: at most 0.30, as the ring that closes in on a taller bar would run into the line of the ticket above the bars",
  "an intent of the first class at 0.16 in the first ticket":
    "the first ticket gives the intents of billing 0.16, 0.21, 0.23: each from 0.17 to 0.23, as the captions say that each got about a fifth, and that most of the weight went to billing",
  "an intent of the first class at 0.24 in the first ticket":
    "the first ticket gives the intents of billing 0.24, 0.19, 0.17: each from 0.17 to 0.23, as the captions say that each got about a fifth, and that most of the weight went to billing",
  "the largest intent of the first ticket in the first class":
    "the largest intent of the first ticket is one of billing: it has to be one of another class, as the captions say that what shipped taught another class than the one where the weight went",
  "a largest intent of the first class as large as that of access":
    "the largest intent of the first ticket is one of billing: it has to be one of another class, as the captions say that what shipped taught another class than the one where the weight went",
  "a second piece of access more than a third of the largest":
    "the first ticket gives the intents of access 0.25, 0.09, 0.01: next to the largest each is at most a third of it, as the captions call that the one large piece of access",
  "two pieces of 0.24 in access":
    "the first ticket gives the intents of access 0.24, 0.24, 0.01: next to the largest each is at most a third of it, as the captions call that the one large piece of access",
  "two classes with the same sum in a ticket":
    "ticket 2 gives two classes the same top share, added up or as shipped: the figure names one top class for each ticket",
  "two classes with the same largest intent in a ticket":
    "ticket 3 gives two classes the same top share, added up or as shipped: the figure names one top class for each ticket",
  "no ticket with the right class and a probability more than 0.05 off":
    "no ticket gets the right class from what shipped with a probability more than 0.05 off: the captions show one, where the class is right and the probability still wrong",
  "the one ticket with the right class only just 0.05 off: 0.5102 for 0.5600":
    "no ticket gets the right class from what shipped with a probability more than 0.05 off: the captions show one, where the class is right and the probability still wrong",
  "eight logits":
    "the logits of the practice are [2.1,2,1.9,2.4,-0.3,-1,0.4,-0.3]: nine numbers from -20 to 20, one for each intent",
  "a logit of 20.5":
    "the logits of the practice are [20.5,2,1.9,2.4,-0.3,-1,0.4,-0.3,-1]: nine numbers from -20 to 20, one for each intent",
  "a logit of -20.5":
    "the logits of the practice are [2.1,2,1.9,2.4,-0.3,-1,0.4,-0.3,-20.5]: nine numbers from -20 to 20, one for each intent",
  "a logit that is a text":
    "the logits of the practice are [\"2.1\",2,1.9,2.4,-0.3,-1,0.4,-0.3,-1]: nine numbers from -20 to 20, one for each intent",
  "a logit that is true":
    "the logits of the practice are [true,2,1.9,2.4,-0.3,-1,0.4,-0.3,-1]: nine numbers from -20 to 20, one for each intent",
  "null in place of the logits":
    "the logits of the practice are null: nine numbers from -20 to 20, one for each intent",
  "a seed of -1":
    "the random outputs are {\"seed\":-1,\"runs\":2000,\"alpha\":1,\"flips\":360}: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma",
  "a seed of 2,147,483,648":
    "the random outputs are {\"seed\":2147483648,\"runs\":2000,\"alpha\":1,\"flips\":360}: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma",
  "a seed of 1601.5":
    "the random outputs are {\"seed\":1601.5,\"runs\":2000,\"alpha\":1,\"flips\":360}: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma",
  "99 runs":
    "the random outputs are {\"seed\":1601,\"runs\":99,\"alpha\":1,\"flips\":18}: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma",
  "5,001 runs":
    "the random outputs are {\"seed\":1601,\"runs\":5001,\"alpha\":1,\"flips\":360}: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma",
  "runs that are a text":
    "the random outputs are {\"seed\":1601,\"runs\":\"2000\",\"alpha\":1,\"flips\":360}: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma",
  "alpha 2":
    "the random outputs are {\"seed\":1601,\"runs\":2000,\"alpha\":2,\"flips\":360}: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma",
  "1,000 of 5,000 runs changed":
    "the random outputs are {\"seed\":1601,\"runs\":5000,\"alpha\":1,\"flips\":1000}: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma",
  "more of them changed than there are runs":
    "the random outputs are {\"seed\":1601,\"runs\":100,\"alpha\":1,\"flips\":101}: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma",
  "a count changed below 0":
    "the random outputs are {\"seed\":1601,\"runs\":2000,\"alpha\":1,\"flips\":-1}: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma",
  "a count changed of 360.5":
    "the random outputs are {\"seed\":1601,\"runs\":2000,\"alpha\":1,\"flips\":360.5}: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma",
  "the random outputs without alpha":
    "the random outputs are {\"seed\":1601,\"runs\":2000,\"flips\":360}: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma",
  "the random outputs with a note":
    "the random outputs are {\"seed\":1601,\"runs\":2000,\"alpha\":1,\"flips\":360,\"note\":\"x\"}: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma",
  "null in place of the random outputs":
    "the random outputs are null: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma",
  "a probability as shipped of exactly 0.125":
    "a probability as shipped is 0.1250, exactly halfway at two decimals: JavaScript writes it rounded up, and Python to the even digit",
  "a probability as shipped of 14/64, halfway at four decimals":
    "the trace holds 0.21875000000000003, so near halfway at four decimals that JavaScript and Python could write it apart",
  "a merged logit of 2.10005":
    "the trace holds 2.10005, so near halfway at four decimals that JavaScript and Python could write it apart",
  "a share of the merged logits of 0.60005":
    "the trace holds 0.60005, so near halfway at four decimals that JavaScript and Python could write it apart",
  "a share of the added logits of 0.60005":
    "the trace holds 0.60005, so near halfway at four decimals that JavaScript and Python could write it apart",
  "a largest gap of 22.25 points":
    "a caption states 22.25 with one decimal, exactly halfway: JavaScript writes it rounded up, and Python to the even digit",
  "18.25% of the random outputs changed":
    "a caption states 18.25 with one decimal, exactly halfway: JavaScript writes it rounded up, and Python to the even digit",
  "a largest gap of 20.45 points, which its four decimals would write 20.4":
    "the largest gap is 20.455 points, and the caption, which writes it from the four decimals 0.2045, would state 20.4: not the gap rounded",
};

test('the further inputs replay what the Python solution traces, and every merged probability is an exact sum taken class by class', () => {
  assert.equal(alternateInputs.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    const { trace: built, data: input, label } = replay;
    assert.deepEqual(built, replay.stored, `${label}: the trace is the Python suite's`);
    const s = studyOf(input);
    assert.deepEqual(built.classes, s.classes, `${label}: the classes, in the order their first intent comes`);
    assert.deepEqual(built.intents, s.labels.map((name) => ({ name, class: input.classOf[name] })));
    built.tickets.forEach((entry, k) => {
      const found = s.tickets[k];
      const what = `${label}, ticket ${k + 1}`;
      assert.deepEqual(entry.fine, found.cents.map(hundredth), `${what}: the nine probabilities`);
      assert.deepEqual(entry.added, found.sums.map((part) => (part / 100).toFixed(4)), `${what}: each class added up`);
      assert.deepEqual(entry.shipped, s.classes.map((name, group) => shippedShare(found, group).toFixed(4)), `${what}: the largest of each class, scaled`);
      assert.deepEqual([entry.topAdded, entry.topShipped], [found.topAdded, found.topShipped], what);
      // Every probability as shipped, written with two decimals from its four, is the probability rounded.
      s.classes.forEach((name, group) => assert.ok(Math.abs(Number(written(shippedShare(found, group))) - shippedShare(found, group)) <= 0.005 + 1e-9, `${what}: ${name}`));
    });
    assert.equal(built.wrong, s.wrong, label);
    assert.equal(built.gap, s.gap.toFixed(4), label);
    assert.equal((100 * Number(built.gap)).toFixed(1), (100 * s.gap).toFixed(1), `${label}: the gap in points, written from its four decimals, is the gap rounded`);
    assert.deepEqual(built.random, { runs: input.random.runs, flips: input.random.flips, percent: (100 * input.random.flips / input.random.runs).toFixed(1) }, label);
    // The practice: the logarithm of each class's sum of exponentials, the softmax of those, which is the merge of the
    // softmax, and the softmax of the logits added up, each found here over the intents of a class.
    const exps = input.logits.map(Math.exp);
    const total = exps.reduce((one, other) => one + other, 0);
    const classSums = s.members.map((indices) => indices.reduce((sum, index) => sum + exps[index], 0));
    assert.deepEqual(built.practice.logits, classSums.map((value) => Math.log(value).toFixed(4)), label);
    assert.deepEqual(built.practice.shares, classSums.map((value) => (value / total).toFixed(4)), label);
    const added = s.members.map((indices) => indices.reduce((sum, index) => sum + input.logits[index], 0));
    const addedTotal = added.reduce((sum, value) => sum + Math.exp(value), 0);
    assert.deepEqual(built.practice.addedUp, added.map((value) => (Math.exp(value) / addedTotal).toFixed(4)), label);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another set of tickets than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ trace: built }) => [built.classes.join(), built.intents.map((intent) => intent.name).join(), built.tickets.map((entry) => entry.text).join('|'),
    built.tickets[0].fine.join(), built.tickets.map((entry) => entry.topShipped).join(), built.gap, built.random.runs, built.random.flips, built.practice.logits.join()];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.trace, replay.label);
  // The delivery app teaches the wrong class for one ticket and is off by up to 18.7 points; the bank for two and 19.8.
  assert.deepEqual(further().map(({ trace: built }) => [built.classes, built.tickets[0].topShipped, built.wrong, built.gap, built.random, rightClassWrongShare(built)]), [
    [['delivery', 'payment', 'account'], 'payment', 1, '0.1873', { runs: 1000, flips: 208, percent: '20.8' }, 2],
    [['transfers', 'cards', 'security'], 'security', 2, '0.1983', { runs: 5000, flips: 887, percent: '17.7' }, 3],
  ]);
  // Their single largest intents: a refund of 0.29 beside delivery's 0.23, 0.19 and 0.17; fraud of 0.28 beside 0.21, 0.17 and 0.20.
  assert.deepEqual(alternateInputs.map((input) => input.tickets[0].probabilities.slice(0, 3)), [[0.23, 0.19, 0.17], [0.21, 0.17, 0.2]]);
  assert.deepEqual(further().map(({ trace: built }) => { const index = built.tickets[0].fine.indexOf([...built.tickets[0].fine].sort().at(-1)); return [built.intents[index].name, built.tickets[0].fine[index]]; }),
    [['refund', '0.29'], ['fraud', '0.28']]);
});

test('each further input states what was measured in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], replay.label);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions are those its numbers give`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]));
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers]);
  });
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), captionsFor(data), "the lesson's own captions are those its numbers give");
});

test('each further input: the nine bars grow up from the base one after another, each value riding its bar, and each line grows as its group comes in, the class name rising into place', () => {
  for (const replay of further()) {
    const { trace: built, label } = replay;
    const g = geometryOf(replay);
    const frames = framesOf(replay, 'intro');
    const firsts = built.intents.map((intent, index) => {
      const own = (drawn) => drawn.rects.find((rect) => rect.color === COLOR.tint && within(rect.x, barX(index)) && rect.w === BAR_W && rect.alpha > 0);
      const shown = frames.map(([t, drawn]) => [t, drawn, own(drawn)]).filter(([, , rect]) => rect);
      const heights = shown.map(([, , rect]) => rect.h);
      rising(heights, `${label}: the ${intent.name} bar`);
      assert.ok(distinct(heights) >= 4 && within(heights[0], 1, 0.5) && within(heights.at(-1), g.heightOf(index), 1e-9), `${label}: the ${intent.name} bar grows to ${g.first.fine[index]}`);
      for (const [, drawn, rect] of shown) {
        assert.ok(within(rect.y + rect.h, BASE, 1e-9), `${label}: the ${intent.name} bar stands on the base`);
        assert.ok(drawn.texts.some((item) => item.text === g.first.fine[index] && within(item.x, barX(index) + BAR_W / 2) && within(item.y, rect.y - 6, 1e-9)), `${label}: the value of ${intent.name} rides its bar`);
        assert.ok(drawn.texts.some((item) => item.text === intent.name && within(item.x, barX(index) + BAR_W / 2) && within(item.y, BASE + 14, 1e-9)), `${label}: the name ${intent.name} under its bar`);
      }
      return shown[0][0];
    });
    rising(firsts, `${label}: one bar after another`);
    assert.equal(distinct(firsts), 9);
    built.classes.forEach((name, group) => {
      const [from, to] = groupEnds(group);
      const reach = frames.map(([, drawn]) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === COLOR.line && within(item.box[0], from) && within(item.box[1], BASE + 22.5))).filter(Boolean).map((item) => item.box[2]);
      rising(reach, `${label}: the line of ${name}`);
      assert.ok(distinct(reach) >= 5 && within(reach.at(-1), to, 1e-9), `${label}: the line of ${name} grows across its group`);
      const named = comesIn(frames, (item) => item.text === name && within(item.x, (from + to) / 2), BASE + 38, `${label}: the class name ${name}`, true);
      assert.ok(named > firsts[group * 3 + 2] - 1e-9, `${label}: ${name} comes in with the last bar of its group`);
    });
  }
});

test('each further input: what shipped closes an amber outline on the largest bar of each group, one group after another, the labels drop in as the amber bars grow, and a ring closes on the top class as shipped', () => {
  for (const replay of further()) {
    const { trace: built, label } = replay;
    const g = geometryOf(replay);
    const frames = framesOf(replay, 'shipped');
    const firsts = built.classes.map((name, group) => {
      const index = g.largestOf(group);
      const box = [barX(index) - 2, BASE - g.heightOf(index) - 2, BAR_W + 4, g.heightOf(index) + 4];
      const own = (drawn) => drawn.strokes.find((item) => item.color === COLOR.amber && item.alpha > 0 && within(item.x + item.w / 2, box[0] + box[2] / 2, 1e-6) && within(item.y + item.h / 2, box[1] + box[3] / 2, 1e-6));
      const widths = frames.map(([, drawn]) => own(drawn)).filter(Boolean).map((item) => item.w);
      rising(widths.map((w) => -w), `${label}: the outline on ${built.intents[index].name}`);
      assert.ok(distinct(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-9), `${label}: the outline closes in on ${built.intents[index].name}`);
      assert.ok(frames.every(([, drawn]) => drawn.strokes.filter((item) => item.alpha > 0).every((item) => [0, 1, 2].some((k) => within(item.x + item.w / 2, barX(g.largestOf(k)) + BAR_W / 2, 1e-6)))), `${label}: an outline only on the largest bar of a group`);
      return frames.find(([, drawn]) => own(drawn))[0];
    });
    assert.deepEqual(built.classes.map((name, group) => built.intents[g.largestOf(group)].name), label === 'a food delivery app' ? ['late', 'refund', 'login'] : ['pending', 'declined', 'fraud']);
    rising(firsts, `${label}: one group after another`);
    assert.equal(distinct(firsts), 3);
    const head = comesIn(frames, (item) => item.text === 'the student' && within(item.x, LEFT), 262, `${label}: the student label`);
    comesIn(frames, (item) => item.text === 'as shipped' && within(item.x, LEFT), ROW_Y.shipped + 10, `${label}: the as shipped label`);
    assert.ok(head > Math.max(...firsts), `${label}: the labels come after the outlines`);
    const names = built.classes.map((name, group) => comesIn(frames, (item) => item.text === name && within(item.x, PANEL_X[group]), 262, `${label}: the student's ${name}`));
    rising(names, `${label}: with their bars, one after another`);
    assert.equal(distinct(names), 3, `${label}: the three classes of the student come in at three moments`);
    ringCloses(frames, COLOR.amber, g.studentBox(built.classes.indexOf(g.first.topShipped), 'shipped'), `${label}: the amber bar of ${g.first.topShipped}`);
  }
});

test('each further input: what shipped marks the largest bar of each class, and the sums come class by class after it', () => {
  for (const replay of further()) {
    const { trace: built, label } = replay;
    const g = geometryOf(replay);
    const shipped = beatIn(replay, 'shipped');
    const marked = replay.at(shipped.start + shipped.duration - 0.01);
    assert.deepEqual(marked.fine.filter((bar) => bar.picked === 1).map((bar) => bar.name), built.classes.map((name, group) => built.intents[g.largestOf(group)].name), label);
    assert.ok(marked.student.every((entry) => entry.shippedGrown === 1 && entry.addedGrown === 0), `${label}: the amber bars stand alone first`);
    for (let t = 0; t <= replay.timeline.duration; t += 0.05) {
      const at = replay.at(t);
      const added = at.student.map((entry) => entry.addedGrown);
      for (let index = 1; index < added.length; index += 1) assert.ok(added[index - 1] >= added[index], `${label}: the classes are added up in order at ${t}`);
      at.sums.forEach((entry, index) => assert.equal(entry.alpha, at.student[index].addedGrown, 'a sum is written while its bar grows'));
      if (added[0] > 0) assert.ok(at.student.every((entry) => entry.shippedGrown === 1), `${label}: what shipped is complete before the first sum at ${t}`);
      if (at.fine.some((bar) => bar.picked > 0)) assert.ok(at.fine.every((bar) => bar.shown === 1), `${label}: the nine bars are on show before any is marked at ${t}`);
      if (at.compare.alpha > 0) assert.ok(added.every((value) => value === 1), `${label}: the comparison waits for the three sums at ${t}`);
      if (at.tickets.some((entry) => entry.alpha > 0)) assert.equal(at.compare.alpha, 1);
      if (at.random.alpha > 0) assert.ok(at.tickets.every((entry) => entry.alpha === 1));
    }
    const first = beatIn(replay, 'first');
    const during = replay.at(first.start + first.duration - 0.01);
    assert.deepEqual(during.student.map((entry) => entry.addedGrown), [1, 0, 0], `${label}: ${built.classes[0]} is added up by itself`);
    assert.deepEqual(during.sums[0], { name: built.classes[0], parts: g.first.fine.slice(0, 3), total: g.first.added[0], alpha: 1 }, label);
  }
});

test('each further input: each class is added up with a green ring closing on each of its bars in turn while its sum drops in, and then a ring marks the first class, where most of the weight went', () => {
  for (const replay of further()) {
    const { trace: built, label } = replay;
    const g = geometryOf(replay);
    const sums = built.classes.map((name, group) => {
      const frames = framesOf(replay, group === 0 ? 'first' : 'rest');
      const rings = [0, 1, 2].map((k) => ringCloses(frames, COLOR.green, g.teacherBox(group * 3 + k), `${label}: the ${built.intents[group * 3 + k].name} bar`));
      rising(rings, `${label}: the bars of ${name} one after another`);
      assert.equal(distinct(rings), 3);
      const parts = [0, 1, 2].map((k) => g.first.fine[group * 3 + k]);
      const [from, to] = groupEnds(group);
      const sum = comesIn(frames, (item) => item.text === `${parts.join(' + ')} = ${Number(g.first.added[group]).toFixed(2)}` && within(item.x, (from + to) / 2), BASE + 56, `${label}: the sum of ${name}`);
      assert.ok(within(sum, rings[0], 1e-9), `${label}: the sum of ${name} starts with its first ring`);
      return [sum, rings[2]];
    });
    // Each class is added up after the one before it is done: its first ring comes after the last ring of the one before.
    sums.slice(1).forEach(([start], group) => assert.ok(start > sums[group][1], `${label}: ${built.classes[group + 1]} is added up after ${built.classes[group]}`));
    comesIn(framesOf(replay, 'first'), (item) => item.text === 'added up' && within(item.x, LEFT), ROW_Y.added + 10, `${label}: the added up label`);
    assert.equal(g.first.topAdded, built.classes[0]);
    ringCloses(framesOf(replay, 'rest'), COLOR.green, g.studentBox(0, 'added'), `${label}: the green bar of ${built.classes[0]}`);
  }
});

test('each further input: the comparison drops in, and rings mark the two answers and then the largest piece of each of the two classes', () => {
  for (const replay of further()) {
    const { trace: built, label } = replay;
    const g = geometryOf(replay);
    const frames = framesOf(replay, 'compare');
    const shippedTop = built.classes.indexOf(g.first.topShipped);
    const lines = [comesIn(frames, (item) => item.text === `the student is taught: ${g.first.topAdded}` && within(item.x, LEFT), COMPARE_Y, `${label}: the green line`),
      comesIn(frames, (item) => item.text === `as shipped it was taught: ${g.first.topShipped}` && within(item.x, 330), COMPARE_Y, `${label}: the red line`)];
    const order = [
      ringCloses(frames, COLOR.green, g.studentBox(0, 'added'), `${label}: ${g.first.topAdded} added up`),
      ringCloses(frames, COLOR.amber, g.studentBox(shippedTop, 'shipped'), `${label}: ${g.first.topShipped} as shipped`),
      ringCloses(frames, COLOR.ink, g.teacherBox(g.largestOf(0)), `${label}: the largest piece of ${g.first.topAdded}`),
      ringCloses(frames, COLOR.ink, g.teacherBox(g.largestOf(shippedTop)), `${label}: the one large piece of ${g.first.topShipped}`),
    ];
    rising([...lines.slice(0, 1), ...order], `${label}: the lines first, then the answers, then the pieces`);
    assert.equal(distinct(order), 4);
    assert.ok(Number(g.first.fine[g.largestOf(0)]) < Number(g.first.fine[g.largestOf(shippedTop)]), `${label}: the largest piece of ${g.first.topAdded} is smaller`);
  }
});

test('each further input: the four tickets rise in one after another, a red ring closes on each wrong class as its row lands, and an amber ring on the right class with the wrong probability', () => {
  for (const replay of further()) {
    const { trace: built, label } = replay;
    const frames = framesOf(replay, 'tickets');
    const firsts = built.tickets.map((entry, k) => {
      const y = TICKET_Y + k * TICKET_PITCH;
      // A row rises DROP px into its place, and the rows are 16 px apart: within DROP of its place a text is of its own row.
      const row = (item) => item.y >= y - 1e-9 && item.y <= y + DROP + 1e-9;
      const first = comesIn(frames, (item) => item.text === entry.text && within(item.x, LEFT) && row(item), y, `${label}: ticket ${k + 1}`, true);
      comesIn(frames, (item) => item.text === `${entry.topAdded} ${Number(entry.added[built.classes.indexOf(entry.topAdded)]).toFixed(2)}` && within(item.x, 330) && row(item), y, `${label}: the class of ticket ${k + 1}`, true);
      comesIn(frames, (item) => item.text === shippedText({ classes: built.classes }, entry) && within(item.x, 450) && row(item), y, `${label}: what shipped for ticket ${k + 1}`, true);
      return first;
    });
    rising(firsts, `${label}: one ticket after another`);
    assert.equal(distinct(firsts), 4);
    const wrong = built.tickets.map((entry, k) => k).filter((k) => built.tickets[k].topAdded !== built.tickets[k].topShipped);
    assert.deepEqual(wrong, label === 'a food delivery app' ? [0] : [0, 2]);
    for (const k of wrong) {
      const ringed = ringCloses(frames, COLOR.red, textBox(680, TICKET_Y + k * TICKET_PITCH, 'the wrong class'), `${label}: the wrong class of ticket ${k + 1}`);
      assert.ok(ringed > firsts[k] + 0.4 - 1e-9, `${label}: the ring waits for ticket ${k + 1} to land`);
    }
    assert.ok(frames.every(([, drawn]) => drawn.paths.filter((item) => item.kind === 'stroke' && item.color === COLOR.red && item.alpha > 0).every((item) => wrong.some((k) => within((item.box[1] + item.box[3]) / 2, TICKET_Y + k * TICKET_PITCH - 3.5, 1e-6)))), `${label}: red rings only on wrong classes`);
    const same = rightClassWrongShare(built);
    const text = shippedText({ classes: built.classes }, built.tickets[same]);
    assert.equal(text, label === 'a food delivery app' ? 'as shipped: payment 0.66' : 'as shipped: transfers 0.62');
    ringCloses(frames, COLOR.amber, textBox(450, TICKET_Y + same * TICKET_PITCH, text), `${label}: the right class with the wrong probability`);
  }
});

test('each further input: the random count rises in, rings mark the outputs and then those whose top class changed, and the practice line rises in under amber rings on its two steps', () => {
  for (const replay of further()) {
    const { trace: built, label } = replay;
    const frames = framesOf(replay, 'random');
    const line = randomLine(built.random);
    assert.equal(line, label === 'a food delivery app' ? '1,000 random teacher outputs: what shipped changes the top class for 208 of them (20.8%)' : '5,000 random teacher outputs: what shipped changes the top class for 887 of them (17.7%)');
    comesIn(frames, (item) => item.text === line, RANDOM_Y, `${label}: the random count`, true);
    const lead = `${built.random.runs.toLocaleString('en-US')} random teacher outputs`;
    const runs = ringCloses(frames, COLOR.ink, textBox(LEFT, RANDOM_Y, lead), `${label}: the outputs`);
    const part = `${built.random.flips} of them (${built.random.percent}%)`;
    const flips = ringCloses(frames, COLOR.red, textBox(LEFT + line.indexOf(part) * 6, RANDOM_Y, part), `${label}: the ones that changed`);
    assert.ok(runs < flips, `${label}: the outputs first, then the ones that changed`);
    const practice = framesOf(replay, 'practice');
    comesIn(practice, (item) => item.text === PRACTICE_TEXT, PRACTICE_Y, `${label}: the practice line`, true);
    const steps = ['add up their exponentials', 'take the logarithm of each sum'].map((step) => ringCloses(practice, COLOR.amber, textBox(LEFT + PRACTICE_TEXT.indexOf(step) * 6, PRACTICE_Y, step), `${label}: "${step}"`));
    rising(steps, `${label}: first add up, then take the logarithm`);
    assert.equal(distinct(steps), 2);
  }
});

test('each further input: every sampled moment is consistent, nine bars, three classes, values in range, and steps that only add', () => {
  for (const replay of further()) {
    let before = null;
    for (let t = 0; t <= replay.timeline.duration; t += 0.2) {
      const at = replay.at(t);
      assert.ok(at.caption.length > 20, `${replay.label}: caption at ${t}`);
      assert.deepEqual([at.fine.length, at.student.length, at.tickets.length, at.classes.length], [9, 3, 4, 3]);
      const values = [...at.fine.flatMap((bar) => [bar.shown, bar.picked]), ...at.student.flatMap((entry) => [entry.addedGrown, entry.shippedGrown]), at.compare.alpha,
        ...at.tickets.map((entry) => entry.alpha), at.random.alpha, at.practice];
      for (const value of values) assert.ok(value >= 0 && value <= 1);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${replay.label}: nothing is taken back at ${t}`));
      before = values;
    }
  }
});

test('each further input: every step ends on its own picture, with no ring, every bar, line, outline and text in place, and every text that is shown on the canvas and apart from the others', () => {
  for (const replay of further()) {
    const { trace: built, label } = replay;
    const g = geometryOf(replay);
    const tops = built.intents.map((intent, index) => BASE - g.heightOf(index) - 6);
    const rests = [36, 58, ...tops, BASE + 14, BASE + 38, BASE + 56, 262, ROW_Y.added + 10, ROW_Y.shipped + 10, COMPARE_Y,
      ...built.tickets.map((entry, k) => TICKET_Y + k * TICKET_PITCH), RANDOM_Y, PRACTICE_Y];
    for (const beat of replay.timeline.beats) {
      const drawn = drawnFor(replay, beat.start + beat.duration - 1e-6);
      const what = `${label}, end of ${beat.kind}`;
      assert.equal(drawn.paths.filter((item) => item.kind === 'stroke' && item.color !== COLOR.line && item.alpha > 0).length, 0, `${what}: no ring`);
      for (const item of drawn.texts) assert.ok(rests.some((y) => within(item.y, y, 1e-9)) && item.alpha === 1, `${what}: "${item.text}" in place`);
      for (const rect of drawn.rects.filter((item) => item.color === COLOR.tint)) {
        const index = built.intents.findIndex((intent, k) => within(rect.x, barX(k)));
        assert.ok(index >= 0 && within(rect.h, g.heightOf(index), 1e-9), `${what}: a teacher bar whole`);
      }
      for (const line of drawn.paths.filter((item) => item.color === COLOR.line)) assert.ok([0, 1, 2].some((group) => within(line.box[2], groupEnds(group)[1], 1e-9)), `${what}: a group line whole`);
      for (const box of drawn.strokes) assert.ok([0, 1, 2].some((group) => within(box.w, BAR_W + 4, 1e-9) && within(box.h, g.heightOf(g.largestOf(group)) + 4, 1e-9)), `${what}: an outline at its own size`);
    }
    keepsApart(replay, label);
  }
});

test('each further input finishes on its nine bars, the bars of the student, its four tickets and its counts, every text in its place', () => {
  for (const replay of further()) {
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(replay.data), replay.label);
    sameShapes(end, finishedShapesFor(replay.data), replay.label);
    const at = replay.at(replay.timeline.duration);
    assert.deepEqual([at.finished, at.compare.alpha, at.random.alpha, at.practice, at.rings.every((ring) => ring.gone === 1)], [true, 1, 1, 1, true], `${replay.label}: every ring has faded`);
    assert.ok(at.fine.every((bar) => bar.shown === 1) && at.student.every((entry) => entry.addedGrown === 1 && entry.shippedGrown === 1) && at.tickets.every((entry) => entry.alpha === 1), replay.label);
  }
  sameTexts(frame(W, H, scene, drawScene, timeline.duration).texts, finishedTextsFor(data), "the lesson's tickets");
  sameShapes(frame(W, H, scene, drawScene, timeline.duration), finishedShapesFor(data), "the lesson's tickets");
});

// The inputs at the edges of the limits. edited() is the lesson's input with changes made: a change sets the value at a
// path of names and places, or with gone takes the name away. withIntents() and withClasses() give the intents or their
// classes other names, in order.
const gone = Symbol('gone');
const lesson = () => structuredClone(data);
const changed = (input, changes) => {
  for (const [path, value] of changes) {
    const holder = path.slice(0, -1).reduce((inner, part) => inner[part], input);
    if (value === gone) delete holder[path.at(-1)];
    else holder[path.at(-1)] = value;
  }
  return input;
};
const edited = (...changes) => changed(lesson(), changes);
const withIntents = (names) => {
  const input = lesson();
  input.classOf = Object.fromEntries(Object.values(input.classOf).map((name, index) => [names[index], name]));
  return input;
};
const withClasses = (names) => {
  const input = lesson();
  input.classOf = Object.fromEntries(Object.keys(input.classOf).map((label, index) => [label, names[index]]));
  return input;
};
const P = (k, ...rest) => ['tickets', k, 'probabilities', ...rest];
const C = (label) => ['classOf', label];
const first = (values) => edited([P(0), values]);
const LABELS = Object.keys(data.classOf);
const CLASSES = Object.values(data.classOf);
const LOGITS = data.logits;
const SEED_LARGEST = 2147483647;
const WIDE_INTENTS = ['refund asked', 'invoice typo', 'charge twice', 'new password', 'single login', 'account lock', 'app crashing', 'very slow ui', 'lost my data'];
const WIDE_CLASSES = ['money issues', 'account help', 'app problems'];
const WIDE_TEXTS = ['charged twice, and the invoice is wrong again!', 'cannot sign in after the reset, and it is late',
  'the app freezes and then loses my draft again!', 'refund for the outage last week, all of it now'];
const WIDEST = {
  classOf: Object.fromEntries(WIDE_INTENTS.map((label, index) => [label, WIDE_CLASSES[Math.floor(index / 3)]])),
  tickets: WIDE_TEXTS.map((text, k) => ({ text, probabilities: data.tickets[k].probabilities })),
  logits: LOGITS,
  random: { seed: SEED_LARGEST, runs: 5000, alpha: 1.0, flips: 999 },
};
const LIMIT_CASES = [
  ["the lesson's tickets", lesson()],
  ["the lesson's tickets with the seed, the runs and the count written 1601.0, 2000.0 and 360.0", edited([['random', 'seed'], 1601.0], [['random', 'runs'], 2000.0], [['random', 'flips'], 360.0])],
  ['two intents of 12 characters side by side', withIntents([...LABELS.slice(0, 7), 'very slow ui', 'lost my data'])],
  ['every name at its longest: intents and classes of 12 characters, and tickets of 46', WIDEST],
  ['a ticket that is certain, its probabilities written as the whole numbers 0 and 1', edited([P(1), [0, 0, 0, 1, 0, 0, 0, 0, 0]])],
  ['a first ticket at the edges: intents of 0.17 and 0.23, and a largest intent of 0.30', first([0.23, 0.17, 0.17, 0.3, 0.05, 0.02, 0.02, 0.02, 0.02])],
  ['a piece of 0.10 beside the large piece of 0.30, a third of it', first([0.2, 0.2, 0.17, 0.3, 0.1, 0.01, 0.01, 0.0, 0.01])],
  ['the largest intent of the first ticket in the third class', first([0.22, 0.2, 0.18, 0.04, 0.02, 0.01, 0.3, 0.02, 0.01])],
  ['the fewest runs, none of them changed, and a seed of 0', edited([['random'], { seed: 0, runs: 100, alpha: 1.0, flips: 0 }])],
  ['the most runs and the most of them changed, with the largest seed', edited([['random'], { seed: SEED_LARGEST, runs: 5000, alpha: 1.0, flips: 999 }])],
  ['logits of 20 and -20', edited([['logits'], [20, -20, 0, 0, 0, 0, 0, 0, 20]])],
  ['an intent named constructor', withIntents([...LABELS.slice(0, 3), 'constructor', ...LABELS.slice(4)])],
  ['a ticket of 46 characters with an apostrophe, a comma, a question mark and a dash', edited([['tickets', 2, 'text'], "can't sign in, is it the reset? help - please!"])],
  ['a ticket that starts with a dash', edited([['tickets', 1, 'text'], '- cannot sign in after the reset'])],
  ['an example only just more than 0.05 off: 0.6301 for 0.5800', edited([P(3), [0.04, 0.02, 0.16, 0.02, 0.07, 0.11, 0.12, 0.0, 0.46]])],
  ['null in place of the input', null],
  ['a list in place of the input', []],
  ['the input without the random outputs', edited([['random'], gone])],
  ['the input with a note beside its four parts', edited([['note'], 'x'])],
  ['the input with a note in place of the random outputs', edited([['random'], gone], [['note'], 'x'])],
  ['eight intents', edited([C('data loss'), gone])],
  ['ten intents', edited([C('other'), 'bug'])],
  ['an intent of 13 characters', withIntents([...LABELS.slice(0, 8), 'data was lost'])],
  ['an intent named with a capital letter', withIntents([...LABELS.slice(0, 4), 'SSO', ...LABELS.slice(5)])],
  ['an intent named with two spaces', withIntents([...LABELS.slice(0, 8), 'data  loss'])],
  ['an intent named with a digit', withIntents([...LABELS.slice(0, 6), 'error 404', ...LABELS.slice(7)])],
  ['an intent with a space at its end', withIntents([...LABELS.slice(0, 7), 'slow ', LABELS[8]])],
  ['an intent with an empty name', withIntents([...LABELS.slice(0, 8), ''])],
  ['null in place of the classes of the intents', edited([['classOf'], null])],
  ['a list in place of the classes of the intents', edited([['classOf'], LABELS])],
  ['a class of 13 characters', withClasses([...Array(3).fill('billing issue'), ...CLASSES.slice(3)])],
  ['a class named constructor', withClasses([...Array(3).fill('constructor'), ...CLASSES.slice(3)])],
  ['a class named with a capital letter', withClasses([...Array(3).fill('Billing'), ...CLASSES.slice(3)])],
  ['a class named with a dash', withClasses([...CLASSES.slice(0, 3), ...Array(3).fill('log-in'), ...CLASSES.slice(6)])],
  ['two classes', withClasses([...CLASSES.slice(0, 3), ...Array(6).fill('access')])],
  ['four classes', edited([C('data loss'), 'data'])],
  ['the intents of a class not one after another', edited([C('dispute'), 'access'], [C('password'), 'billing'])],
  ['a class of four intents and one of two', edited([C('password'), 'billing'])],
  ['a class that is a number', edited([C('crash'), 7])],
  ['a class that is null', edited([C('crash'), null])],
  ['the third class null for each of its intents', edited([C('crash'), null], [C('slow'), null], [C('data loss'), null])],
  ['three tickets', edited([['tickets'], lesson().tickets.slice(0, 3)])],
  ['five tickets', edited([['tickets'], [...lesson().tickets, { text: 'one more ticket', probabilities: data.tickets[3].probabilities }]])],
  ['five tickets, two of them the same', edited([['tickets'], [...lesson().tickets, structuredClone(data.tickets[0])]])],
  ['a ticket of 47 characters', edited([['tickets', 1, 'text'], 'cannot sign in after the reset, and it is later'])],
  ['two tickets with the same text', edited([['tickets', 1, 'text'], data.tickets[0].text])],
  ['a ticket with two spaces in its text', edited([['tickets', 1, 'text'], 'cannot sign in  after the reset'])],
  ['a ticket with a quote mark in its text', edited([['tickets', 1, 'text'], 'cannot sign in after the "reset"'])],
  ['a ticket with a colon in its text', edited([['tickets', 1, 'text'], 'cannot sign in: after the reset'])],
  ['a ticket that starts with a space', edited([['tickets', 1, 'text'], ' cannot sign in after the reset'])],
  ['an empty ticket', edited([['tickets', 1, 'text'], ''])],
  ['a ticket whose text is a number', edited([['tickets', 1, 'text'], 7])],
  ['a ticket whose text is a list', edited([['tickets', 1, 'text'], ['cannot sign in after the reset']])],
  ['a ticket with a note beside its text and probabilities', edited([['tickets', 1, 'note'], 'x'])],
  ['a ticket without its text', edited([['tickets', 1, 'text'], gone])],
  ['null in place of a ticket', edited([['tickets', 1], null])],
  ['null in place of the tickets', edited([['tickets'], null])],
  ['probabilities of 0.615 and 0.085', edited([P(1, 3), 0.615], [P(1, 4), 0.085])],
  ['probabilities of 0.6151 and 0.0849, adding up to 1', edited([P(1, 3), 0.6151], [P(1, 4), 0.0849])],
  ['probabilities adding up to 0.99', edited([P(1, 3), 0.61])],
  ['probabilities adding up to 1.01', edited([P(1, 3), 0.63])],
  ['eight probabilities', edited([P(1), data.tickets[1].probabilities.slice(0, 8)])],
  ['a probability below 0', edited([P(1, 0), -0.01], [P(1, 1), 0.03])],
  ['a probability written -0.0', edited([P(1, 2), -0.0])],
  ['a probability that is a text', edited([P(1, 3), '0.62'])],
  ['a probability that is true', edited([P(1, 3), true])],
  ['null in place of the probabilities', edited([P(1), null])],
  ['a largest intent of 0.31 in the first ticket', first([0.22, 0.2, 0.18, 0.31, 0.01, 0.01, 0.04, 0.02, 0.01])],
  ['an intent of the first class at 0.16 in the first ticket', first([0.16, 0.21, 0.23, 0.3, 0.02, 0.01, 0.04, 0.02, 0.01])],
  ['an intent of the first class at 0.24 in the first ticket', first([0.24, 0.19, 0.17, 0.3, 0.02, 0.01, 0.04, 0.02, 0.01])],
  ['the largest intent of the first ticket in the first class', first([0.23, 0.2, 0.17, 0.22, 0.05, 0.06, 0.04, 0.02, 0.01])],
  ['a largest intent of the first class as large as that of access', first([0.23, 0.2, 0.17, 0.23, 0.05, 0.05, 0.04, 0.02, 0.01])],
  ['a second piece of access more than a third of the largest', first([0.22, 0.2, 0.18, 0.25, 0.09, 0.01, 0.03, 0.01, 0.01])],
  ['two pieces of 0.24 in access', first([0.17, 0.17, 0.17, 0.24, 0.24, 0.01, 0.0, 0.0, 0.0])],
  ['two classes with the same sum in a ticket', edited([P(1), [0.02, 0.01, 0.01, 0.4, 0.04, 0.04, 0.3, 0.1, 0.08]])],
  ['two classes with the same largest intent in a ticket', edited([P(2, 6), 0.28], [P(2, 7), 0.16])],
  ['no ticket with the right class and a probability more than 0.05 off', edited([P(3), [0.9, 0.01, 0.01, 0.02, 0.01, 0.01, 0.02, 0.01, 0.01]])],
  ['the one ticket with the right class only just 0.05 off: 0.5102 for 0.5600', edited([P(3), [0.25, 0.16, 0.15, 0.08, 0.01, 0.12, 0.01, 0.1, 0.12]])],
  ['eight logits', edited([['logits'], LOGITS.slice(0, 8)])],
  ['a logit of 20.5', edited([['logits', 0], 20.5])],
  ['a logit of -20.5', edited([['logits', 8], -20.5])],
  ['a logit that is a text', edited([['logits', 0], '2.1'])],
  ['a logit that is true', edited([['logits', 0], true])],
  ['null in place of the logits', edited([['logits'], null])],
  ['a seed of -1', edited([['random', 'seed'], -1])],
  ['a seed of 2,147,483,648', edited([['random', 'seed'], SEED_LARGEST + 1])],
  ['a seed of 1601.5', edited([['random', 'seed'], 1601.5])],
  ['99 runs', edited([['random', 'runs'], 99], [['random', 'flips'], 18])],
  ['5,001 runs', edited([['random', 'runs'], 5001])],
  ['runs that are a text', edited([['random', 'runs'], '2000'])],
  ['alpha 2', edited([['random', 'alpha'], 2.0])],
  ['1,000 of 5,000 runs changed', edited([['random', 'runs'], 5000], [['random', 'flips'], 1000])],
  ['more of them changed than there are runs', edited([['random', 'runs'], 100], [['random', 'flips'], 101])],
  ['a count changed below 0', edited([['random', 'flips'], -1])],
  ['a count changed of 360.5', edited([['random', 'flips'], 360.5])],
  ['the random outputs without alpha', edited([['random', 'alpha'], gone])],
  ['the random outputs with a note', edited([['random', 'note'], 'x'])],
  ['null in place of the random outputs', edited([['random'], null])],
  ['a probability as shipped of exactly 0.125', edited([P(1), [0.05, 0.05, 0.05, 0.3, 0.25, 0.15, 0.05, 0.05, 0.05]])],
  ['a probability as shipped of 14/64, halfway at four decimals', edited([P(1), [0.14, 0.1, 0.06, 0.3, 0.1, 0.05, 0.2, 0.03, 0.02]])],
  ['a merged logit of 2.10005', edited([['logits'], [1.0014377113318902, 1.0014377113318902, 1.0014377113318902, ...LOGITS.slice(3)]])],
  ['a share of the merged logits of 0.60005', edited([['logits'], [1.9971100628827878, 1.9971100628827878, 1.9971100628827878, ...LOGITS.slice(3)]])],
  ['a share of the added logits of 0.60005', edited([['logits'], [1.632601456825592, 0.0, 0.0, ...LOGITS.slice(3)]])],
  ['a largest gap of 22.25 points', first([0.17, 0.17, 0.2, 0.22, 0.01, 0.01, 0.21, 0.01, 0.0])],
  ['18.25% of the random outputs changed', edited([['random', 'runs'], 400], [['random', 'flips'], 73])],
  ['a largest gap of 20.45 points, which its four decimals would write 20.4', first([0.17, 0.17, 0.17, 0.25, 0.0, 0.0, 0.13, 0.11, 0.0])],
];
const KEYS = [
  ['fields', /^the input is an object of exactly classOf, tickets, logits and random$/],
  ['intents', /^the teacher has nine intents, each named in small letters, its words one space apart, at most 12 characters: nine bars stand for them, each with its name under it$/],
  ['classes', /^the classes of the intents are .+: three classes of three intents each, the intents of a class one after another, each class named in small letters, its words one space apart, at most 12 characters and not constructor: the bars stand in three groups of three, and the captions say three intents belong to each class$/s],
  ['tickets', /^the tickets are a list of four, each a text and probabilities, the texts different, each of words of letters, digits and , \. ' \? ! - one space apart, at most 46 characters: the table has a row for each of four, and a text runs up to the class of its row$/],
  ['probabilities', /^the probabilities of ticket [1-4] are .+: nine, one for each intent, each a whole number of hundredths from 0 to 1, adding up to 1: the figure writes them with two decimals, and its sums add up what it writes$/s],
  ['tallest', /^the first ticket gives an intent \d\.\d\d: at most 0\.30, as the ring that closes in on a taller bar would run into the line of the ticket above the bars$/],
  ['spread', /^the first ticket gives the intents of [a-z ]+ \d\.\d\d, \d\.\d\d, \d\.\d\d: each from 0\.17 to 0\.23, as the captions say that each got about a fifth, and that most of the weight went to [a-z ]+$/],
  ['another', /^the largest intent of the first ticket is one of [a-z ]+: it has to be one of another class, as the captions say that what shipped taught another class than the one where the weight went$/],
  ['piece', /^the first ticket gives the intents of [a-z ]+ \d\.\d\d, \d\.\d\d, \d\.\d\d: next to the largest each is at most a third of it, as the captions call that the one large piece of [a-z ]+$/],
  ['ties', /^ticket [1-4] gives two classes the same top share, added up or as shipped: the figure names one top class for each ticket$/],
  ['example', /^no ticket gets the right class from what shipped with a probability more than 0\.05 off: the captions show one, where the class is right and the probability still wrong$/],
  ['logits', /^the logits of the practice are .+: nine numbers from -20 to 20, one for each intent$/s],
  ['random', /^the random outputs are .+: a seed, a whole number from 0 to 2,147,483,647, from 100 to 5,000 runs, alpha 1, so that they are drawn evenly, and the count that changed a whole number up to the runs and below 1,000, as the captions write it without a comma$/s],
  ['printing', /^(a probability as shipped is 0\.\d{4}, exactly halfway at two decimals: JavaScript writes it rounded up, and Python to the even digit|the trace holds -?[\d.e-]+, so near halfway at four decimals that JavaScript and Python could write it apart|a caption states [\d.]+ with one decimal, exactly halfway: JavaScript writes it rounded up, and Python to the even digit)$/],
  ['rounding', /^the largest gap is [\d.]+ points, and the caption, which writes it from the four decimals 0\.\d{4}, would state [\d.]+: not the gap rounded$/],
  ['captions pace', /^a caption would be read at [\d.]+ characters a second, more than the 60 the captions keep to$/],
];
const keyOf = (text) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(text));
  assert.equal(found.length, 1, `one limit names: ${text}`);
  return found[0][0];
};
const LIMIT_PREFIX = 'these tickets cannot be drawn truthfully: ';

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(([name]) => name)).size], [106, 106]);
  const refused = {};
  const drawn = [];
  for (const [name, input] of LIMIT_CASES) {
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(LIMIT_PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(LIMIT_PREFIX.length);
      continue;
    }
    drawn.push(name);
    // An input drawn at an edge is traced as it is found here, its captions say what its numbers hold, it finishes on the
    // texts and shapes they give, and it keeps every text on the canvas, inside the margin, and apart, at the end of each step.
    const s = studyOf(input);
    assert.deepEqual([built.classes, built.tickets.map((entry) => [entry.fine, entry.added, entry.shipped, entry.topAdded, entry.topShipped]), built.wrong, built.gap],
      [s.classes, s.tickets.map((entry) => [entry.cents.map(hundredth), entry.sums.map((part) => (part / 100).toFixed(4)), s.classes.map((n, group) => shippedShare(entry, group).toFixed(4)), entry.topAdded, entry.topShipped]),
        s.wrong, s.gap.toFixed(4)], name);
    const replay = replayOf(input, null, name);
    claimsHold(input, built, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the numbers hold`);
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(input), name);
    sameShapes(end, finishedShapesFor(input), name);
    keepsApart(replay, name);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 15, 'fifteen inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  const named = Object.fromEntries(LIMIT_CASES);
  // JSON's 2000.0 is the number 2000: the same tickets as the lesson's.
  assert.deepEqual(buildTrace(named["the lesson's tickets with the seed, the runs and the count written 1601.0, 2000.0 and 360.0"]), trace);
  // A ring closes in from 6 px outside its box and is drawn 1.5 px wide: on a bar of 0.30 its top edge, at 63.25 px,
  // keeps clear of the line of the ticket above the bars, whose letters reach down to 60.31 px; on 0.31 it reaches 60.25.
  const ringTop = (cents) => BASE - heightFor(cents) - 18 - CLOSE_IN - 0.75;
  assert.ok(within(ringTop(TALLEST), 63.25, 1e-9) && within(ringTop(TALLEST + 1), 60.25, 1e-9) && within(58 + 0.22 * 10.5, 60.31, 1e-9));
  // Two names of 12 characters, centered under bars 78 px apart, keep 2.4 px apart, and two of 13 would touch; a class
  // of 12 characters and its share end at 437.1 px, 12.9 px before what shipped at 450; a ticket of 46 characters ends
  // at 317.8 px, 12.2 px before its class at 330.
  assert.ok(within(BAR_STEP - INTENT_MAX * 6.3, 2.4, 1e-9) && BAR_STEP - (INTENT_MAX + 1) * 6.3 < 0);
  assert.ok(within(330 + (CLASS_MAX + 5) * 6.3, 437.1, 1e-9) && within(LEFT + TEXT_MAX * 6.3, 317.8, 1e-9));
  // An intent named constructor is an own name of the classes' object, not the one every object inherits.
  assert.equal(named['an intent named constructor'].classOf.constructor, 'access');
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through, and with every name at its longest the texts keep apart', () => {
  // Every intent and class at 12 characters and every ticket at 46: the comparison, which says the two top classes of
  // the first ticket twice each, is the fastest caption, at 46.1 characters a second. Every number a caption says is
  // written with a fixed number of digits, but for the counts, which reach 5,000 runs and 999 that changed.
  const widest = LIMIT_CASES.find(([name]) => name === 'every name at its longest: intents and classes of 12 characters, and tickets of 46')[1];
  const replay = replayOf(widest, null, 'the widest');
  const paces = replay.timeline.beats.map((beat) => [beat.kind, beat.caption.length / beat.duration]);
  const [fastest, pace] = paces.reduce((best, item) => (item[1] > best[1] ? item : best));
  assert.equal(fastest, 'compare');
  assert.ok(within(pace, 46.14, 0.005) && pace < 50, `${pace.toFixed(2)} characters a second at most`);
  keepsApart(replay, 'the widest');
  const end = drawnFor(replay, replay.timeline.duration);
  sameTexts(end.texts, finishedTextsFor(widest), 'the widest');
  const right = Math.max(...end.texts.map((item) => boxOf(item).right));
  assert.ok(right <= 872, `the texts end by ${right.toFixed(1)} px`);
});
