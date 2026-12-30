// The lesson animation must replay the real splits: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, pyRound, splitByRow, splitByCustomer, customersOf, leaked, splitByHash, sides, moved, W, H } from '../scenarios/split-by-group-to-prevent-leakage/visuals/groupSplitModel.js';
import { DROP, CLOSE_IN, LEFT, TRAIN_X, CHIP_W, CHIP_H, PITCH, GROUP_GAP, FILE_Y, SHIPPED_Y, GROUPS_Y, RESULT_Y, COLOR } from '../scenarios/split-by-group-to-prevent-leakage/visuals/groupSplitModel.js';
import { near as within, motionRecorder } from './helpers/lesson-motion.mjs';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/split-by-group-to-prevent-leakage/python/fixtures/tickets.json');
const expected = read('../scenarios/split-by-group-to-prevent-leakage/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { tickets, share } = data;
const ids = (rows) => rows.map((ticket) => ticket.id);
const customerOf = Object.fromEntries(tickets.map((ticket) => [ticket.id, ticket.customer]));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const shipped = splitByRow(tickets, share, data.shuffledTickets);
  assert.deepEqual(ids(shipped.valid), ['t04', 't02', 't07', 't09']);
  assert.deepEqual(ids(leaked(shipped.train, shipped.valid)), ['t04', 't02', 't07', 't09']);
  const byCustomer = splitByCustomer(tickets, share, data.shuffledCustomers);
  assert.deepEqual(ids(byCustomer.valid), ['t12', 't04', 't09', 't14']);
  assert.deepEqual(leaked(byCustomer.train, byCustomer.valid), []);
  assert.deepEqual(byCustomer.walk.map((step) => [step.customer, step.size, step.fits, step.held]),
    [['fig', 1, true, 1], ['acme', 5, false, 1], ['birch', 4, false, 1], ['cedar', 3, true, 4], ['elm', 1, false, 4], ['dune', 2, false, 4]]);
  assert.deepEqual([...customersOf(byCustomer.valid)].sort(), ['cedar', 'fig']);
  assert.deepEqual([2.5, 3.5, 2.25, 4, 4.8, 0.5, 1.5].map(pyRound), [2, 4, 2, 4, 5, 0, 2], 'a half goes to the even number, as in Python');
  const two = tickets.filter((ticket) => ticket.customer === 'acme' || ticket.customer === 'birch');
  assert.throws(() => splitByCustomer(two, 0.25, ['acme', 'birch']), /one side of the split is empty/, 'neither customer fits a target of 2');
  assert.throws(() => splitByCustomer(tickets, 1, data.shuffledCustomers), /one side of the split is empty/);
  const { numbers, arrived } = data.practice;
  const hashed = splitByHash(tickets, share, numbers);
  assert.deepEqual(ids(hashed.valid), ['t05', 't12', 't13']);
  assert.deepEqual(splitByHash(tickets, 0.07, numbers).valid, [], 'fig has the number 7, and 7 is not under 7');
  assert.deepEqual(moved(sides(hashed), sides(splitByHash(tickets.concat(arrived), share, numbers))), []);
  assert.deepEqual(moved(sides(byCustomer), sides(splitByCustomer(tickets.concat(arrived), share, data.practice.shuffledCustomers))), ['cedar', 'dune']);
  assert.equal(tickets.length, 16, 'the input is not changed');
  assert.deepEqual(ids(tickets), [...Array(16).keys()].map((index) => `t${String(index + 1).padStart(2, '0')}`));
});

test('the timeline is a reading pace and complete: no beat under three seconds, about half a minute in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shipped', 'leak', 'groups', 'walk', 'result', 'practice']);
});

test('captions state the measured results', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['16 labeled tickets from 6 customers, in the order they arrived', '4 of them are to be held out for validation',
    'What shipped shuffled the tickets and cut off the first 4 for validation: tickets from cedar, birch, acme and cedar. The other 12 are the training set',
    'All 4 are from customers that are also in train: acme, birch and cedar',
    'Now shuffle the customers, not the tickets: fig, acme, birch, cedar, elm, dune',
    'One is held out whole while it still fits within 4 tickets: fig fits, acme and birch do not, cedar fits and fills it. Everyone else goes to train',
    'Validation holds 4 tickets from cedar and fig, and train holds 12 from the other 4 customers. No customer is on both sides, so 0 of 4 leak',
    'nobody changes sides when new customers arrive, where this seeded shuffle moves 2 of the 6: cedar and dune']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the tickets appear in file order, and what shipped sets the shuffled tickets down one at a time', () => {
  const intro = beatOf('intro');
  let previous = 0;
  for (let t = intro.start; t < intro.start + intro.duration; t += 0.05) {
    const at = scene(t);
    const shown = at.file.filter((ticket) => ticket.shown);
    assert.ok(shown.length >= previous && shown.length - previous <= 1, `at ${t}`);
    assert.deepEqual(ids(shown), ids(tickets).slice(0, shown.length), 'in file order');
    assert.ok([...at.shipped.valid, ...at.shipped.train].every((ticket) => !ticket.shown) && at.groups.every((group) => !group.shown));
    previous = shown.length;
  }
  assert.equal(previous, 16);
  const shipped = beatOf('shipped');
  const placed = [];
  previous = 0;
  for (let t = shipped.start; t < shipped.start + shipped.duration; t += 0.05) {
    const at = scene(t);
    const down = [...at.shipped.valid, ...at.shipped.train].filter((ticket) => ticket.shown);
    assert.ok(down.length >= previous && down.length - previous <= 1, `at ${t}`);
    assert.deepEqual(ids(down), data.shuffledTickets.slice(0, down.length), 'in shuffled order, validation first');
    const marked = at.file.filter((ticket) => ticket.placing);
    assert.ok(marked.length <= 1);
    if (marked.length) {
      assert.equal(marked[0].id, down[down.length - 1].id, 'the ticket being set down is marked in the file');
      if (placed[placed.length - 1] !== marked[0].id) placed.push(marked[0].id);
    }
    assert.ok(at.shipped.valid.every((ticket) => ticket.leaked === 0) && at.shipped.lineAlpha === 0, 'the leak waits for its own step');
    previous = down.length;
  }
  assert.equal(previous, 16);
  assert.deepEqual(placed, data.shuffledTickets, 'every ticket is set down once');
});

test('each leaked ticket is marked in turn, together with the train tickets of its customer', () => {
  const leak = beatOf('leak');
  for (let t = leak.start; t < leak.start + leak.duration; t += 0.05) {
    const at = scene(t);
    const marks = at.shipped.valid.map((ticket) => ticket.leaked);
    for (let index = 1; index < marks.length; index += 1) assert.ok(marks[index - 1] >= marks[index], `in order at ${t}`);
    for (const ticket of at.shipped.train) {
      const sameCustomer = at.shipped.valid.filter((held) => held.customer === ticket.customer).map((held) => held.leaked);
      assert.equal(ticket.shared, Math.max(0, ...sameCustomer), `${ticket.id} follows the held-out tickets of ${ticket.customer}`);
    }
    if (at.shipped.lineAlpha > 0) assert.ok(marks.every((mark) => mark === 1), 'the count follows the last mark');
  }
  const done = scene(leak.start + leak.duration - 0.01);
  assert.deepEqual(done.shipped.valid.map((ticket) => [ticket.customer, ticket.leaked]), [['cedar', 1], ['birch', 1], ['acme', 1], ['cedar', 1]]);
  assert.deepEqual(done.shipped.train.filter((ticket) => ticket.shared === 1).map((ticket) => ticket.customer).sort(), ['acme', 'acme', 'acme', 'acme', 'birch', 'birch', 'birch', 'cedar']);
  assert.deepEqual(done.shipped.train.filter((ticket) => ticket.shared === 0).map((ticket) => ticket.customer).sort(), ['dune', 'dune', 'elm', 'fig']);
  assert.deepEqual([done.shipped.leakedCount, done.shipped.lineAlpha], [4, 1]);
});

test('the customers appear in shuffled order, each whole, and the walk gives its verdicts in turn', () => {
  const groups = beatOf('groups');
  let previous = 0;
  for (let t = groups.start; t < groups.start + groups.duration; t += 0.05) {
    const at = scene(t);
    const shown = at.groups.filter((group) => group.shown);
    assert.ok(shown.length >= previous && shown.length - previous <= 1, `at ${t}`);
    assert.deepEqual(shown.map((group) => group.customer), data.shuffledCustomers.slice(0, shown.length));
    assert.ok(at.groups.every((group) => group.verdict === 0), 'the walk waits for its own step');
    previous = shown.length;
  }
  assert.equal(previous, 6);
  const walk = beatOf('walk');
  for (let t = walk.start; t < walk.start + walk.duration; t += 0.05) {
    const verdicts = scene(t).groups.map((group) => group.verdict);
    for (let index = 1; index < verdicts.length; index += 1) assert.ok(verdicts[index - 1] >= verdicts[index], `in order at ${t}`);
    assert.equal(scene(t).result.alpha, 0, 'the result waits for its own step');
  }
  const done = scene(walk.start + walk.duration - 0.01);
  assert.deepEqual(done.groups.map((group) => [group.customer, group.tickets.length, group.fits, group.held, group.verdict]),
    [['fig', 1, true, 1, 1], ['acme', 5, false, 1, 1], ['birch', 4, false, 1, 1], ['cedar', 3, true, 4, 1], ['elm', 1, false, 4, 1], ['dune', 2, false, 4, 1]]);
  for (const group of done.groups) assert.ok(group.tickets.every((id) => customerOf[id] === group.customer), 'a group holds the tickets of one customer');
  assert.deepEqual(done.groups.flatMap((group) => group.tickets).sort(), ids(tickets), 'every ticket is in exactly one group');
});

test('the final scene holds every row, both counts, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.ok(end.file.every((ticket) => ticket.shown && !ticket.placing));
  assert.ok([...end.shipped.valid, ...end.shipped.train].every((ticket) => ticket.shown));
  assert.deepEqual(ids(end.result.valid), ['t12', 't04', 't09', 't14']);
  assert.deepEqual(end.result.valid.map((ticket) => ticket.customer), ['fig', 'cedar', 'cedar', 'cedar']);
  assert.equal(end.result.train.length, 12);
  const held = new Set(end.result.valid.map((ticket) => ticket.customer));
  assert.ok(end.result.train.every((ticket) => !held.has(ticket.customer)), 'no customer is drawn on both sides of the result');
  assert.deepEqual([end.result.leakedCount, end.result.alpha, end.result.lineAlpha, end.shipped.leakedCount, end.shipped.lineAlpha, end.practice], [0, 1, 1, 4, 1, 1]);
  assert.deepEqual(end.practiceTrace.movedBySeed, ['cedar', 'dune']);
  assert.equal(end.target, 4);
});

test('every sampled moment is consistent: sixteen tickets a row, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.equal(at.file.length, 16);
    assert.equal(at.shipped.valid.length + at.shipped.train.length, 16);
    assert.equal(at.groups.reduce((sum, group) => sum + group.tickets.length, 0), 16);
    const values = [at.file.filter((ticket) => ticket.shown).length / 16, [...at.shipped.valid, ...at.shipped.train].filter((ticket) => ticket.shown).length / 16,
      ...at.shipped.valid.map((ticket) => ticket.leaked), at.shipped.lineAlpha, at.groups.filter((group) => group.shown).length / 6,
      ...at.groups.map((group) => group.verdict), at.result.alpha, at.result.lineAlpha, at.practice];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    if (at.groups.some((group) => group.shown)) assert.equal(at.shipped.lineAlpha, 1, `the split by customer follows the leak at ${t}`);
    if (at.practice > 0) assert.equal(at.result.lineAlpha, 1, `at ${t}`);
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
  for (const needed of ['fillRect', 'fillText', 'strokeRect', 'setLineDash']) assert.ok(calls.has(needed), needed);
});

// ---------------------------------------------------------------- motion

// What is drawn at a moment, with each outline marked dashed or solid.
const drawnAt = (seconds) => {
  const out = motionRecorder(W, H);
  let dashed = false;
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => {
      if (key === 'setLineDash') return (pattern) => { dashed = pattern.length > 0; };
      if (key === 'strokeRect') return (...args) => { target.strokeRect(...args); out.strokes[out.strokes.length - 1].dashed = dashed; };
      return target[key];
    },
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, scene(seconds));
  return out;
};
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const visible = (drawn) => drawn.texts.filter((item) => item.alpha > 0);
const span = (from, to) => { const out = []; for (let t = from; t <= to + 1e-9; t += 0.02) out.push(t); return out; };
const moments = (beat) => span(beat.start, beat.start + beat.duration - 1e-6);
const fileX = (id) => LEFT + ids(tickets).indexOf(id) * PITCH;
// Where each ticket stands in the row of groups: the customers in shuffled order, each whole, its tickets in file order.
const groupX = {};
{
  let x = LEFT;
  for (const step of trace.byCustomer.walk) {
    tickets.filter((ticket) => ticket.customer === step.customer).forEach((ticket, place) => { groupX[ticket.id] = x + place * PITCH; });
    x += step.size * PITCH + GROUP_GAP;
  }
}
// The shares of a straight way from (x0, y0) to (x1, y1) at which a ticket's name is drawn, strictly past its start.
const sharesOf = (drawn, customer, [x0, y0], [x1, y1]) => visible(drawn).filter((item) => item.text === customer).map((item) => {
  const share = (item.y - 15 - y0) / (y1 - y0);
  return share > 1e-9 && share <= 1 + 1e-9 && within(item.x - 8, x0 + (x1 - x0) * share, 1e-6) ? share : null;
}).filter((share) => share !== null);
// How much wider than a ticket at (x, y) an outline around it is, for each outline of that color around it.
const widerBy = (drawn, x, y, color, dashed) => drawn.strokes.filter((item) => item.color === color && Boolean(item.dashed) === dashed
  && within(item.x + item.w / 2, x + CHIP_W / 2, 1e-6) && within(item.y + item.h / 2, y + CHIP_H / 2, 1e-6)).map((item) => (item.w - (CHIP_W - 1)) / 2);
const closingIn = (values, what) => {
  rising(values.map((value) => -value), what);
  assert.ok(distinct(values) >= 5 && within(values[0], CLOSE_IN, 1) && within(values[values.length - 1], 0), `${what} is seen closing in onto the ticket`);
};

test('the tickets of the file drop in one after another', () => {
  ids(tickets).forEach((id, place) => {
    const ys = [];
    for (const t of moments(beatOf('intro'))) {
      const box = drawnAt(t).rects.find((item) => item.color === COLOR.cell && within(item.x, LEFT + place * PITCH) && item.y <= FILE_Y + 1e-9 && item.y >= FILE_Y - DROP - 1e-9);
      if (box) ys.push(box.y);
    }
    rising(ys, id);
    assert.ok(distinct(ys) >= 5 && within(ys[ys.length - 1], FILE_Y), `${id} is seen dropping into place`);
  });
});

test('what shipped sets each shuffled ticket down by flying it from its place in the file to its place on its side, one after another', () => {
  const firsts = [];
  data.shuffledTickets.forEach((id, order) => {
    const valid = order < trace.target;
    const to = [valid ? LEFT + order * PITCH : TRAIN_X + (order - trace.target) * PITCH, SHIPPED_Y];
    const shares = [];
    let first = Infinity;
    for (const t of moments(beatOf('shipped'))) {
      const found = sharesOf(drawnAt(t), customerOf[id], [fileX(id), FILE_Y], to).filter((share) => share < 1 - 1e-9 || scene(t).file.find((ticket) => ticket.id === id).placing === false);
      if (found.length) { shares.push(Math.max(...found)); first = Math.min(first, t); }
    }
    rising(shares, id);
    assert.ok(distinct(shares) >= 5 && shares[0] < 0.25 && within(shares[shares.length - 1], 1), `${id} is seen flying from the file to ${valid ? 'validation' : 'train'}`);
    firsts.push(first);
  });
  rising(firsts, 'the order the tickets are set down in');
  assert.equal(new Set(firsts).size, firsts.length, 'one at a time');
});

test('a red outline closes in on each leaked ticket in turn, and a dashed one on each train ticket of the same customer at the same time', () => {
  const leak = beatOf('leak');
  const leakedAt = {};
  trace.shipped.valid.forEach((id, place) => {
    const widths = [];
    let first = Infinity;
    for (const t of moments(leak)) {
      const found = widerBy(drawnAt(t), LEFT + place * PITCH, SHIPPED_Y, COLOR.red, false);
      if (found.length) { widths.push(found[0]); first = Math.min(first, t); }
    }
    closingIn(widths, `the outline of held-out ${id} (${customerOf[id]})`);
    leakedAt[customerOf[id]] = Math.min(leakedAt[customerOf[id]] ?? Infinity, first);
  });
  trace.shipped.train.forEach((id, place) => {
    const widths = [];
    let first = Infinity;
    for (const t of moments(leak)) {
      const drawn = drawnAt(t);
      assert.equal(widerBy(drawn, TRAIN_X + place * PITCH, SHIPPED_Y, COLOR.red, false).length, 0, `a train ticket is never outlined solid red`);
      const found = widerBy(drawn, TRAIN_X + place * PITCH, SHIPPED_Y, COLOR.red, true);
      if (found.length) { widths.push(Math.min(...found)); first = Math.min(first, t); }
    }
    if (!(customerOf[id] in leakedAt)) return assert.equal(widths.length, 0, `${id} of ${customerOf[id]}, who has no held-out ticket, is not outlined`);
    closingIn(widths, `the dashed outline of train ${id} (${customerOf[id]})`);
    assert.ok(within(first, leakedAt[customerOf[id]]), `${id} is outlined with the first held-out ticket of ${customerOf[id]}`);
  });
});

test('each customer\'s tickets fly together out of the file into its group, the customers in shuffled order', () => {
  const firsts = [];
  for (const step of trace.byCustomer.walk) {
    let first = Infinity;
    for (const ticket of tickets.filter((each) => each.customer === step.customer)) {
      const shares = [];
      for (const t of moments(beatOf('groups'))) {
        const found = sharesOf(drawnAt(t), step.customer, [fileX(ticket.id), FILE_Y], [groupX[ticket.id], GROUPS_Y]);
        if (found.length) { shares.push(Math.max(...found)); first = Math.min(first, t); }
      }
      rising(shares, ticket.id);
      assert.ok(distinct(shares) >= 5 && shares[0] < 0.25 && within(shares[shares.length - 1], 1), `${ticket.id} is seen flying from the file into the group of ${step.customer}`);
    }
    firsts.push(first);
  }
  rising(firsts, 'the order of the groups');
  assert.equal(new Set(firsts).size, firsts.length, 'one customer at a time, all its tickets together');
});

test('the walk closes a green outline in on every ticket of a customer it holds, and none on the others; the verdicts drop in, in turn', () => {
  const firsts = [];
  for (const step of trace.byCustomer.walk) {
    const mine = tickets.filter((each) => each.customer === step.customer);
    for (const ticket of mine) {
      const widths = [];
      for (const t of moments(beatOf('walk'))) {
        const found = widerBy(drawnAt(t), groupX[ticket.id], GROUPS_Y, COLOR.green, false);
        if (found.length) widths.push(found[0]);
      }
      if (step.fits) closingIn(widths, `the green outline of ${ticket.id} (${step.customer}, held)`);
      else assert.equal(widths.length, 0, `${ticket.id} of ${step.customer}, sent to train, gets no green outline`);
    }
    const ys = [];
    let first = Infinity;
    for (const t of moments(beatOf('walk'))) {
      const item = visible(drawnAt(t)).find((each) => each.text === (step.fits ? 'held' : 'train') && within(each.x, groupX[mine[0].id] + 2));
      if (item) { ys.push(item.y); first = Math.min(first, t); }
    }
    rising(ys, `${step.customer}: its verdict`);
    assert.ok(distinct(ys) >= 5 && within(ys[ys.length - 1], GROUPS_Y + 38), `${step.customer}: "${step.fits ? 'held' : 'train'}" drops into place`);
    firsts.push(first);
  }
  rising(firsts, 'the order of the verdicts');
});

test('the result\'s tickets fly down from their groups to their sides, the held ones to validation in green', () => {
  [['valid', LEFT], ['train', TRAIN_X]].forEach(([side, x0]) => {
    trace.byCustomer[side].forEach((id, place) => {
      const to = [x0 + place * PITCH, RESULT_Y];
      const shares = [];
      for (const t of moments(beatOf('result'))) {
        const found = sharesOf(drawnAt(t), customerOf[id], [groupX[id], GROUPS_Y], to);
        if (found.length) shares.push(Math.max(...found));
      }
      rising(shares, id);
      assert.ok(distinct(shares) >= 5 && shares[0] < 0.25 && within(shares[shares.length - 1], 1), `${id} is seen flying from its group to ${side}`);
      const end = drawnAt(beatOf('result').start + beatOf('result').duration - 1e-6);
      assert.equal(widerBy(end, to[0], RESULT_Y, COLOR.green, false).length, side === 'valid' ? 1 : 0, `${id} ends ${side === 'valid' ? 'outlined in green' : 'without a green outline'}`);
    });
  });
});

test('the counts of the two splits and the practice line drop into place', () => {
  for (const [kind, prefix, rest] of [['leak', '4 of 4 validation tickets', SHIPPED_Y + 40], ['result', '0 of 4 validation tickets', RESULT_Y + 40], ['practice', 'practice: a hash of each name', RESULT_Y + 62]]) {
    const ys = [];
    for (const t of moments(beatOf(kind))) { const item = visible(drawnAt(t)).find((each) => each.text.startsWith(prefix)); if (item) ys.push(item.y); }
    rising(ys, prefix);
    assert.ok(distinct(ys) >= 5 && within(ys[ys.length - 1], rest), `"${prefix}" drops into place`);
  }
});

// @@FURTHER@@
// After each rest the figure replays further files of tickets (alternate-inputs.json), each traced by the Python suite
// in alternate-traces.json. These tests hold each further input to what the lesson's own tickets are held to, and the
// model to the limits it states.
import { ROW_TO } from '../scenarios/split-by-group-to-prevent-leakage/visuals/groupSplitModel.js';

// A further input the model turns away fails the tests of the further inputs, not the loading of this suite.
const runOf = (input, label, stored) => {
  let built;
  try { built = buildTrace(input); } catch (error) { return { label, data: input, stored, error }; }
  return { label, data: input, trace: built, stored: stored ?? built, timeline: buildTimeline(built) };
};
const alternateTraces = read('../scenarios/split-by-group-to-prevent-leakage/python/fixtures/alternate-traces.json');
const alternates = read('../scenarios/split-by-group-to-prevent-leakage/python/fixtures/alternate-inputs.json').map((input, index) => runOf(input, `input ${index + 2}`, alternateTraces[index]));
const lessonRun = runOf(data, "the lesson's own tickets", expected);
const sceneFor = (run, seconds) => sceneAt(run.timeline, run.trace, run.data, seconds);
const beatIn = (run, kind) => run.timeline.beats.find((beat) => beat.kind === kind);
// What is drawn at a moment of a run, with each outline marked dashed or solid, as drawnAt records the lesson's own.
const drawnFor = (run, seconds) => {
  const out = motionRecorder(W, H);
  let dashed = false;
  const ctx = new Proxy(out.ctx, {
    get: (target, key) => {
      if (key === 'setLineDash') return (pattern) => { dashed = pattern.length > 0; };
      if (key === 'strokeRect') return (...args) => { target.strokeRect(...args); out.strokes[out.strokes.length - 1].dashed = dashed; };
      return target[key];
    },
    set: (target, key, value) => { target[key] = value; return true; },
  });
  drawScene(ctx, sceneFor(run, seconds));
  return out;
};
const ownerOf = (stored) => Object.fromEntries(stored.tickets);
const fileXIn = (stored, id) => LEFT + stored.tickets.findIndex(([each]) => each === id) * PITCH;
// Where each ticket stands in the row of groups: the customers in shuffled order, each whole, its tickets in file order.
const groupPlaces = (stored) => {
  const places = {};
  let x = LEFT;
  for (const step of stored.byCustomer.walk) {
    stored.tickets.filter(([, customer]) => customer === step.customer).forEach(([id], place) => { places[id] = x + place * PITCH; });
    x += step.size * PITCH + GROUP_GAP;
  }
  return places;
};

// The captions, written again from Python's trace alone.
const inWords = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
const walkSaid = (walk, target) => {
  const filler = walk.findIndex((step) => step.held === target);
  const before = filler < 0 ? walk : walk.slice(0, filler);
  const clauses = before.reduce((runs, step) => {
    if (runs.length && runs[runs.length - 1].fits === step.fits) runs[runs.length - 1].names.push(step.customer);
    else runs.push({ fits: step.fits, names: [step.customer] });
    return runs;
  }, []).map(({ fits, names }) => `${inWords(names)} ${fits ? (names.length > 1 ? 'fit' : 'fits') : (names.length > 1 ? 'do not' : 'does not')}`);
  return [...clauses, ...(filler < 0 ? [] : [`${walk[filler].customer} fits and fills it`])].join(', ');
};
const captionsFrom = (stored) => {
  const owner = ownerOf(stored);
  const names = [...new Set(stored.tickets.map(([, customer]) => customer))];
  const held = [...new Set(stored.byCustomer.valid.map((id) => owner[id]))].sort();
  const { target, shipped, byCustomer, practice } = stored;
  return [
    `${stored.tickets.length} labeled tickets from ${names.length} customers, in the order they arrived. Each box is one ticket, marked with its customer. ${target} of them are to be held out for validation.`,
    `What shipped shuffled the tickets and cut off the first ${target} for validation: tickets from ${inWords(shipped.valid.map((id) => owner[id]))}. The other ${shipped.train.length} are the training set.`,
    `${shipped.leaked.length === target ? `All ${target}` : `${shipped.leaked.length} of those ${target}`} are from customers that are also in train: ${inWords(shipped.both)}. A model can score well on them by remembering the customer, and that says nothing about a new one.`,
    `Now shuffle the customers, not the tickets: ${byCustomer.order.join(', ')}. Every customer keeps all of its tickets together.`,
    `Walk the customers in that order. One is held out whole while it still fits within ${target} tickets: ${walkSaid(byCustomer.walk, target)}. Everyone else goes to train.`,
    `Validation holds ${byCustomer.valid.length} tickets from ${inWords(held)}, and train holds ${byCustomer.train.length} from the other ${names.length - held.length} customers. No customer is on both sides, so ${byCustomer.leaked.length} of ${byCustomer.valid.length} leak.`,
    `Practice variation: decide each customer alone, from a hash of its name. Then nobody changes sides when new customers arrive, where this seeded shuffle moves ${practice.movedBySeed.length} of the ${names.length}: ${inWords(practice.movedBySeed)}.`,
  ];
};
// The lesson's own captions, as it published them.
const PUBLISHED = [
  '16 labeled tickets from 6 customers, in the order they arrived. Each box is one ticket, marked with its customer. 4 of them are to be held out for validation.',
  'What shipped shuffled the tickets and cut off the first 4 for validation: tickets from cedar, birch, acme and cedar. The other 12 are the training set.',
  'All 4 are from customers that are also in train: acme, birch and cedar. A model can score well on them by remembering the customer, and that says nothing about a new one.',
  'Now shuffle the customers, not the tickets: fig, acme, birch, cedar, elm, dune. Every customer keeps all of its tickets together.',
  'Walk the customers in that order. One is held out whole while it still fits within 4 tickets: fig fits, acme and birch do not, cedar fits and fills it. Everyone else goes to train.',
  'Validation holds 4 tickets from cedar and fig, and train holds 12 from the other 4 customers. No customer is on both sides, so 0 of 4 leak.',
  'Practice variation: decide each customer alone, from a hash of its name. Then nobody changes sides when new customers arrive, where this seeded shuffle moves 2 of the 6: cedar and dune.',
];
// Every text of the finished picture, in the order it is drawn, written again from Python's trace alone.
const restingFrom = (stored) => {
  const owner = ownerOf(stored);
  const places = groupPlaces(stored);
  const row = (list, x0, y) => list.map((id, place) => [owner[id], x0 + place * PITCH + 8, y + 15]);
  return [
    ['split train and validation by customer, so that no customer is on both sides', LEFT, 36],
    [`${stored.tickets.length} tickets in the order they arrived`, LEFT, FILE_Y - 9],
    ...row(stored.tickets.map(([id]) => id), LEFT, FILE_Y),
    ['what shipped: validation', LEFT, SHIPPED_Y - 9], ['train', TRAIN_X, SHIPPED_Y - 9],
    ...row(stored.shipped.valid, LEFT, SHIPPED_Y), ...row(stored.shipped.train, TRAIN_X, SHIPPED_Y),
    [`${stored.shipped.leaked.length} of ${stored.shipped.valid.length} validation tickets are from customers that are also in train`, LEFT, SHIPPED_Y + 40],
    ['split by customer: the customers in shuffled order, each one whole', LEFT, GROUPS_Y - 9],
    ...stored.byCustomer.walk.flatMap((step) => {
      const mine = stored.tickets.filter(([, customer]) => customer === step.customer).map(([id]) => id);
      return [...mine.map((id) => [step.customer, places[id] + 8, GROUPS_Y + 15]), [step.fits ? 'held' : 'train', places[mine[0]] + 2, GROUPS_Y + 38]];
    }),
    ['by customer: validation', LEFT, RESULT_Y - 9], ['train', TRAIN_X, RESULT_Y - 9],
    ...row(stored.byCustomer.valid, LEFT, RESULT_Y), ...row(stored.byCustomer.train, TRAIN_X, RESULT_Y),
    [`0 of ${stored.byCustomer.valid.length} validation tickets are from customers that are also in train`, LEFT, RESULT_Y + 40],
    [`practice: a hash of each name decides its side, so new customers move nobody (this shuffle moves ${stored.practice.movedBySeed.length})`, LEFT, RESULT_Y + 62],
    ['held out, and its customer is also in train', LEFT + 30, 433], ['a train ticket of such a customer', 486, 433],
    ['held out with every other ticket of its customer', LEFT + 30, 457], ['each box is one ticket, marked with its customer', 486, 457],
  ];
};
const restingTexts = (run) => drawnFor(run, run.timeline.duration).texts.filter((item) => item.alpha > 0).map((item) => {
  assert.equal(item.alpha, 1, `${run.label}: "${item.text}" is drawn whole at the end`);
  return [item.text, item.x, item.y];
});

test('the further inputs replay what the Python solution does, and their captions say what each file gives', () => {
  assert.equal(alternates.length, 2);
  for (const run of alternates) {
    assert.equal(run.error, undefined, `${run.label} is drawn`);
    assert.deepEqual(run.trace, run.stored, `${run.label}: the trace is Python's`);
    assert.deepEqual(run.timeline.beats.map((beat) => beat.caption), captionsFrom(run.stored), `${run.label}: the captions say what Python's trace says`);
  }
  assert.deepEqual(alternates.map((run) => run.timeline.beats.map((beat) => beat.caption)), [[
    '14 labeled tickets from 5 customers, in the order they arrived. Each box is one ticket, marked with its customer. 3 of them are to be held out for validation.',
    'What shipped shuffled the tickets and cut off the first 3 for validation: tickets from lark, moss and kite. The other 11 are the training set.',
    '2 of those 3 are from customers that are also in train: kite and moss. A model can score well on them by remembering the customer, and that says nothing about a new one.',
    'Now shuffle the customers, not the tickets: reed, lark, pine, kite, moss. Every customer keeps all of its tickets together.',
    'Walk the customers in that order. One is held out whole while it still fits within 3 tickets: reed fits, lark fits and fills it. Everyone else goes to train.',
    'Validation holds 3 tickets from lark and reed, and train holds 11 from the other 3 customers. No customer is on both sides, so 0 of 3 leak.',
    'Practice variation: decide each customer alone, from a hash of its name. Then nobody changes sides when new customers arrive, where this seeded shuffle moves 3 of the 5: lark, pine and reed.',
  ], [
    '15 labeled tickets from 4 customers, in the order they arrived. Each box is one ticket, marked with its customer. 4 of them are to be held out for validation.',
    'What shipped shuffled the tickets and cut off the first 4 for validation: tickets from quay, opal, quay and opal. The other 11 are the training set.',
    'All 4 are from customers that are also in train: opal and quay. A model can score well on them by remembering the customer, and that says nothing about a new one.',
    'Now shuffle the customers, not the tickets: opal, wren, quay, vale. Every customer keeps all of its tickets together.',
    'Walk the customers in that order. One is held out whole while it still fits within 4 tickets: opal does not, wren fits, quay and vale do not. Everyone else goes to train.',
    'Validation holds 3 tickets from wren, and train holds 12 from the other 3 customers. No customer is on both sides, so 0 of 3 leak.',
    'Practice variation: decide each customer alone, from a hash of its name. Then nobody changes sides when new customers arrive, where this seeded shuffle moves 1 of the 4: wren.',
  ]]);
  // The splits again, from the port's own functions and the orders the fixture gives.
  for (const run of alternates) {
    const { tickets: rows, share: part } = run.data;
    const byRow = splitByRow(rows, part, run.data.shuffledTickets);
    assert.deepEqual([ids(byRow.valid), ids(leaked(byRow.train, byRow.valid))], [run.stored.shipped.valid, run.stored.shipped.leaked], run.label);
    const byCustomer = splitByCustomer(rows, part, run.data.shuffledCustomers);
    assert.deepEqual([ids(byCustomer.valid), leaked(byCustomer.train, byCustomer.valid)], [run.stored.byCustomer.valid, []], run.label);
    const { numbers, arrived } = run.data.practice;
    assert.deepEqual(moved(sides(splitByHash(rows, part, numbers)), sides(splitByHash(rows.concat(arrived), part, numbers))), [], `${run.label}: a hash moves nobody`);
  }
});

test("the further inputs leave the lesson's own captions and finished picture as it published them", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.deepEqual(captionsFrom(expected), PUBLISHED, "and Python's trace alone gives them");
  for (const run of [lessonRun, ...alternates]) assert.deepEqual(restingTexts(run), restingFrom(run.stored), `${run.label}: the finished picture is Python's trace, every text in its place`);
  // The rows of the result, as each input leaves them: the customers held out, then those in train.
  assert.deepEqual([lessonRun, ...alternates].map((run) => [run.stored.byCustomer.valid.map((id) => ownerOf(run.stored)[id]).join(' '), run.stored.byCustomer.train.length]),
    [['fig cedar cedar cedar', 12], ['reed reed lark', 11], ['wren wren wren', 12]]);
});

test("the further inputs differ from the lesson's own wherever a caption or a picture could slide back to it", () => {
  const featuresOf = (run) => {
    const stored = run.stored;
    const owner = ownerOf(stored);
    return [stored.tickets.length, stored.byCustomer.walk.length, stored.target, stored.shipped.leaked.length, stored.shipped.both.length,
      stored.byCustomer.walk.map((step) => step.fits), stored.byCustomer.walk.findIndex((step) => step.held === stored.target),
      new Set(stored.byCustomer.valid.map((id) => owner[id])).size, stored.byCustomer.valid.length, stored.practice.movedBySeed.length];
  };
  const [own, ...others] = [lessonRun, ...alternates].map(featuresOf);
  assert.deepEqual(own, [16, 6, 4, 4, 3, [true, false, false, true, false, false], 3, 2, 4, 2]);
  assert.deepEqual(others, [
    [14, 5, 3, 2, 2, [true, true, false, false, false], 1, 2, 3, 3],
    [15, 4, 4, 4, 2, [false, true, false, false], -1, 1, 3, 1],
  ]);
  // How many tickets and customers, how many are held out, how many leak and from how many customers, the verdicts of
  // the walk and the step that fills validation, the customers and tickets held out, and how many the shuffle moves:
  // each differs from the lesson's in at least one further input, so a caption or a row that slid back to the lesson's
  // own would show. Input 2 holds out a ticket that does not leak and fills validation with two customers in a row;
  // input 3 starts the walk with a customer that does not fit and never fills validation, which holds 3 of its 4.
  own.forEach((value, index) => assert.ok(others.some((features) => JSON.stringify(features[index]) !== JSON.stringify(value)), `feature ${index}`));
});

const refusal = (input) => { try { buildTrace(input); return null; } catch (error) { return error.message; } };
const because = (why) => `these tickets cannot be drawn truthfully: ${why}`;
const throws = (input, why, what) => assert.equal(refusal(input), because(why), what);
const fits = (input, what) => assert.equal(refusal(input), null, what);
const edit = (input, change) => { const out = structuredClone(input); change(out); return out; };
const [second, third] = alternates.map((run) => run.data);
// The numbers sha256 gives the names these cases use, as the Python suite's copy of them checks.
const NUMBERS = { ...data.practice.numbers, ...second.practice.numbers, ...third.practice.numbers, opals: 66, alder: 65, aspen: 18, hazel: 64, larch: 19, maple: 16, rowan: 95 };
const tid = (number) => `t${String(number).padStart(2, '0')}`;
// A file of tickets from its customers in the order they arrived, with the orders random.Random(seed).shuffle gives its
// tickets (by number), its customers, and every customer once more with those that arrive later.
const file = (rows, part, seed, order, customers, arrives, later) => {
  const filed = rows.split(' ').map((customer, index) => ({ id: tid(index + 1), customer, label: 'bug' }));
  const arrived = arrives.split(' ').map((customer, index) => ({ id: tid(filed.length + index + 1), customer, label: 'bug' }));
  return { tickets: filed, share: part, seed, shuffledTickets: order.map(tid), shuffledCustomers: customers,
    practice: { arrived, shuffledCustomers: later, numbers: Object.fromEntries([...later].sort().map((name) => [name, NUMBERS[name]])) } };
};
const reseed = (input, seed, order, customers, later) => edit(input, (out) => {
  Object.assign(out, { seed, shuffledTickets: order.map(tid), shuffledCustomers: customers });
  out.practice.shuffledCustomers = later;
});
// A customer renamed in every place: it keeps its place in every sorted order, so its orders keep their places too.
const renamed = (input, from, to) => edit(input, (out) => {
  const swap = (name) => (name === from ? to : name);
  out.tickets.forEach((ticket) => { ticket.customer = swap(ticket.customer); });
  out.shuffledCustomers = out.shuffledCustomers.map(swap);
  out.practice.shuffledCustomers = out.practice.shuffledCustomers.map(swap);
  out.practice.numbers = Object.fromEntries(Object.entries(out.practice.numbers).map(([name, number]) => [swap(name), name === from ? NUMBERS[to] : number]));
});
const LONGEST = file('aspen cedar hazel maple maple maple alder birch birch cedar cedar cedar birch cedar cedar', 0.2, 933399,
  [8, 1, 12, 11, 4, 6, 15, 7, 5, 2, 14, 3, 10, 9, 13], ['cedar', 'alder', 'birch', 'aspen', 'maple', 'hazel'], 'rowan larch', ['maple', 'aspen', 'larch', 'cedar', 'rowan', 'alder', 'hazel', 'birch']);
const EDGES = [
  ['a customer of five letters', renamed(third, 'opal', 'opals')],
  ['a share of 0.3 of 15 tickets, 4.5 rounded to 4', edit(third, (out) => { out.share = 0.3; })],
  ['a share of 0.28 of 16 tickets, 4.48 rounded to 4', edit(data, (out) => { out.share = 0.28; })],
  ['a share of 0.22 of 16 tickets, 3.52 rounded to 4: twelve train tickets', edit(data, (out) => { out.share = 0.22; })],
  ['a share of 0.18 of 14 tickets, 2.52 rounded to 3', edit(second, (out) => { out.share = 0.18; })],
  ['validation of two tickets', file('kite kite lark kite moss moss pine moss moss kite pine lark kite pine', 0.2, 0,
    [2, 11, 10, 6, 12, 3, 4, 8, 9, 5, 1, 13, 7, 14], ['moss', 'kite', 'lark', 'pine'], 'sage tern sage', ['sage', 'moss', 'lark', 'kite', 'tern', 'pine'])],
  ['two other customers, three in all', file('vale vale opal vale quay quay quay vale quay vale quay opal vale vale opal', 0.25, 0,
    [2, 11, 10, 6, 12, 3, 4, 8, 9, 5, 1, 15, 13, 7, 14], ['opal', 'vale', 'quay'], 'sage tern sage', ['sage', 'quay', 'opal', 'vale', 'tern'])],
  ['the longest captions', LONGEST],
  ['two customers in a row that fit, and three held out', file('reed reed lark reed moss moss kite moss moss reed moss pine reed kite', 0.25, 2,
    [10, 4, 7, 13, 11, 8, 9, 5, 3, 6, 12, 2, 1, 14], ['moss', 'lark', 'pine', 'reed', 'kite'], 'sage tern sage', ['moss', 'pine', 'lark', 'reed', 'sage', 'kite', 'tern'])],
];

test('the further inputs: refuseInput() and refuse() turn away tickets the captions cannot state truthfully or the canvas has no room for, each limit at its edge', () => {
  for (const run of [lessonRun, ...alternates]) fits(run.data, run.label);
  for (const [label, input] of EDGES) {
    fits(input, label);
    assert.equal(buildTrace(input).shipped.valid.length, buildTrace(input).target, `${label}: what shipped holds out as many as its captions say`);
    assert.deepEqual(buildTimeline(buildTrace(input)).beats.map((beat) => beat.caption), captionsFrom(buildTrace(input)), `${label}: the captions say what its trace says`);
  }
  // The wordings no further input reaches: two customers in a row that fit, and three customers held out.
  assert.deepEqual(buildTimeline(buildTrace(EDGES[EDGES.length - 1][1])).beats.slice(4, 6).map((beat) => beat.caption), [
    'Walk the customers in that order. One is held out whole while it still fits within 4 tickets: moss does not, lark and pine fit, reed does not, kite fits and fills it. Everyone else goes to train.',
    'Validation holds 4 tickets from kite, lark and pine, and train holds 10 from the other 2 customers. No customer is on both sides, so 0 of 4 leak.',
  ]);
  const opal = (name) => (out) => out.tickets.forEach((ticket) => { if (ticket.customer === 'opal') ticket.customer = name; });
  // Each customer written inside its box, and an id of its own for every ticket.
  throws(edit(third, opal('harbor')), 'ticket 0 is from "harbor": the figure writes each customer inside its box, in one to five small letters');
  throws(edit(third, opal('Opal')), 'ticket 0 is from "Opal": the figure writes each customer inside its box, in one to five small letters');
  throws(edit(third, (out) => { out.tickets[1].id = 't01'; }), 'the id "t01" is not one ticket\'s own: every ticket, and every one that arrives later, needs an id of its own');
  throws(edit(third, (out) => { out.practice.arrived[0].id = 't01'; }), 'the id "t01" is not one ticket\'s own: every ticket, and every one that arrives later, needs an id of its own');
  throws(edit(third, (out) => { out.tickets[0].id = ''; }), 'the id "" is not one ticket\'s own: every ticket, and every one that arrives later, needs an id of its own');
  // Sixteen tickets and six customers at most, as many as the steps have time for.
  throws(edit(third, (out) => {
    out.tickets.push({ id: 't16', customer: 'vale', label: 'access' }, { id: 't17', customer: 'vale', label: 'access' });
    out.practice.arrived.forEach((ticket, index) => { ticket.id = tid(18 + index); });
  }), 'these are 17 tickets: the figure sets down sixteen at most, as many as its step of what shipped has time for');
  throws(edit(data, (out) => { out.tickets[15].customer = 'gum'; }), 'these tickets are from 7 customers: the figure gathers six at most, as many as its step of groups has time for');
  // A share that holds out three or four.
  throws(edit(third, (out) => { out.share = 1; }), 'the share 1 is not a part between 0 and 1');
  throws(edit(third, (out) => { out.share = 0; }), 'the share 0 is not a part between 0 and 1');
  throws(edit(third, (out) => { out.share = '0.25'; }), 'the share 0.25 is not a part between 0 and 1');
  throws(edit(data, (out) => { out.share = 0.29; }), 'a share of 0.29 of 16 tickets holds out 5: four fit in validation, before the train column at 268');
  throws(edit(third, (out) => { out.share = 0.33; }), 'a share of 0.33 of 15 tickets holds out 5: four fit in validation, before the train column at 268');
  throws(edit(second, (out) => { out.share = 0.17; }), 'a share of 0.17 of 14 tickets holds out 2: two that leak would be "All 2", and the figure holds out three or four');
  // Orders of every ticket and every customer once, tickets that arrive later from new customers, and a number for each.
  const order = third.shuffledTickets;
  throws(edit(third, (out) => { out.shuffledTickets = [order[0], order[0], ...order.slice(2)]; }), 'the shuffled tickets are not an order of the 15 tickets, each once');
  throws(edit(third, (out) => { out.shuffledTickets = order.slice(0, -1); }), 'the shuffled tickets are not an order of the 15 tickets, each once');
  throws(edit(third, (out) => { out.shuffledCustomers = [out.shuffledCustomers[0], ...out.shuffledCustomers.slice(0, 1), ...out.shuffledCustomers.slice(2)]; }), 'the shuffled customers are not an order of the 4 customers, each once');
  throws(edit(third, (out) => { out.practice.arrived = []; }), 'no tickets arrive later: the practice moves customers when new ones arrive');
  throws(edit(third, (out) => { out.practice.arrived[0].customer = 'opal'; }), 'ticket t16 arrives from opal, who is already in the file: the captions say new customers arrive');
  throws(edit(third, (out) => { out.practice.shuffledCustomers = out.practice.shuffledCustomers.filter((name) => name !== 'zinc'); }), "the practice's shuffled customers are not an order of the 6 customers, each once");
  throws(edit(third, (out) => { out.practice.numbers.opal = 100; }), 'customer opal has the number 100: a hash gives each customer a whole number from 0 to 99');
  throws(edit(third, (out) => { out.practice.numbers.opal = 7.5; }), 'customer opal has the number 7.5: a hash gives each customer a whole number from 0 to 99');
  throws(edit(third, (out) => { out.practice.numbers.opal = -1; }), 'customer opal has the number -1: a hash gives each customer a whole number from 0 to 99');
  throws(edit(third, (out) => { delete out.practice.numbers.yew; }), 'the practice numbers 5 customers: a hash numbers each of the 6 once');
  // What the splits give: two or more that leak, from two or more customers; two or more held out and two or more left.
  throws(file('kite kite lark kite moss pine pine moss moss kite pine lark moss lark', 0.25, 24, [5, 8, 9, 13, 1, 6, 2, 14, 11, 4, 3, 10, 7, 12],
    ['lark', 'kite', 'moss', 'pine'], 'sage tern sage', ['sage', 'moss', 'kite', 'lark', 'pine', 'tern']), 'what shipped holds out 4 tickets, and only 0 of them leak: the captions count two or more');
  throws(file('kite kite lark kite moss moss pine moss moss kite moss lark kite pine', 0.2, 47, [3, 12, 13, 1, 11, 4, 10, 5, 14, 8, 9, 7, 2, 6],
    ['pine', 'lark', 'kite', 'moss'], 'sage tern sage', ['sage', 'lark', 'tern', 'pine', 'kite', 'moss']), 'what shipped holds out 3 tickets, and only 1 of them leak: the captions count two or more');
  throws(reseed(second, 52, [3, 14, 10, 4, 11, 2, 13, 7, 6, 8, 9, 12, 1, 5], ['pine', 'lark', 'reed', 'kite', 'moss'], ['sage', 'tern', 'lark', 'pine', 'reed', 'kite', 'moss']),
    'the tickets of what shipped that leak are all from moss: the captions name customers on both sides, two or more');
  throws(file('moss kite lark kite moss pine moss moss kite moss pine kite pine', 0.2, 2, [10, 4, 7, 13, 11, 8, 9, 5, 3, 6, 12, 2, 1],
    ['lark', 'moss', 'pine', 'kite'], 'sage tern sage', ['moss', 'pine', 'lark', 'sage', 'tern', 'kite']), 'split by customer, validation holds 1 ticket: the captions count two or more');
  throws(file('moss moss lark moss moss moss moss moss moss moss moss pine moss pine', 0.2, 1, [14, 11, 1, 13, 7, 6, 4, 9, 8, 12, 5, 2, 10, 3],
    ['moss', 'pine', 'lark'], 'sage tern sage', ['pine', 'sage', 'tern', 'lark', 'moss']), 'split by customer, train holds 1 customer: the captions count the other customers, two or more');
  // Rows of train tickets that end by 892, and a shuffle that moves someone when the new customers arrive.
  throws(edit(data, (out) => { out.share = 0.21; }), 'the 13 train tickets of what shipped reach 900 px: a row ends by 892');
  throws(file('opal vale opal wren quay opal opal quay quay vale wren opal vale wren quay opal', 0.25, 1, [3, 11, 1, 15, 7, 6, 4, 9, 8, 12, 16, 2, 13, 14, 10, 5],
    ['wren', 'opal', 'vale', 'quay'], 'sage tern sage', ['sage', 'tern', 'wren', 'opal', 'vale', 'quay']), 'split by customer, the 13 train tickets reach 900 px: a row ends by 892');
  throws(reseed(third, 5, [3, 4, 14, 13, 15, 2, 7, 8, 1, 9, 11, 6, 12, 5, 10], ['opal', 'quay', 'wren', 'vale'], ['quay', 'opal', 'wren', 'zinc', 'vale', 'yew']),
    'with seed 5 the shuffle moves no customer when the new ones arrive: the captions name those it moves');
  assert.equal(ROW_TO, 892);
});

// Text boxes as drawn, measured at 0.62 em a character, and the tests that find texts touching or off the canvas.
const textBoxes = (drawn) => drawn.texts.filter((item) => item.alpha >= 0.6).map((item) => {
  const px = Number(/([\d.]+)px/.exec(item.font)[1]);
  const width = item.text.length * 0.62 * px;
  const left = item.align === 'center' ? item.x - width / 2 : item.align === 'right' ? item.x - width : item.x;
  return { text: item.text, left, right: left + width, top: item.y - 0.78 * px, bottom: item.y + 0.22 * px };
});
const touching = (drawn) => {
  const all = textBoxes(drawn);
  return all.flatMap((one, index) => all.slice(index + 1)
    .filter((other) => Math.min(one.right, other.right) > Math.max(one.left, other.left) + 1e-9 && Math.min(one.bottom, other.bottom) > Math.max(one.top, other.top) + 1e-9)
    .map((other) => `${one.text} / ${other.text}`));
};
const offCanvas = (drawn) => textBoxes(drawn).filter((item) => item.left < -1e-9 || item.right > W + 1e-9 || item.top < 0 || item.bottom > H).map((item) => item.text);
const restingMoments = (run) => [...run.timeline.beats.map((beat) => beat.start + beat.duration - 0.01), run.timeline.duration];

test("each further input: its timeline is the lesson's, every caption the limits allow reads at sixty characters a second or less, and every text stays on the canvas and apart from the others", () => {
  for (const run of alternates) {
    assert.deepEqual(run.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), run.label);
    assert.deepEqual(run.timeline.markers, timeline.markers, run.label);
    assert.equal(run.timeline.duration, timeline.duration, run.label);
  }
  let fastest = ['', '', 0];
  for (const run of [lessonRun, ...alternates, ...EDGES.map(([label, input]) => runOf(input, label))]) {
    for (const beat of run.timeline.beats) {
      const pace = beat.caption.length / beat.duration;
      assert.ok(pace <= 60, `${run.label}, ${beat.kind}: ${pace.toFixed(1)} characters a second`);
      if (pace > fastest[2]) fastest = [run.label, beat.kind, pace];
    }
    for (const t of restingMoments(run)) {
      const drawn = drawnFor(run, t);
      assert.deepEqual(offCanvas(drawn), [], `${run.label} at ${t.toFixed(2)}`);
      assert.deepEqual(touching(drawn), [], `${run.label} at ${t.toFixed(2)}`);
    }
  }
  // A walk of six customers of five letters that alternate between fitting and not is the longest caption a step can
  // have under the limits: 219 characters in its five seconds.
  assert.deepEqual([fastest[0], fastest[1], fastest[2].toFixed(1)], ['the longest captions', 'walk', '43.8']);
  assert.deepEqual(buildTimeline(buildTrace(LONGEST)).beats.map((beat) => beat.caption.length), [158, 145, 171, 135, 219, 148, 200]);
});

test('each further input: every sampled moment is consistent, the file and what shipped add one ticket at a time, and each leak is marked in the order of the tickets that leak', () => {
  for (const run of alternates) {
    const { stored } = run;
    const count = stored.tickets.length;
    const customers = stored.byCustomer.walk.length;
    let before = null;
    let filed = 0;
    let down = 0;
    const placed = [];
    for (let t = 0; t <= run.timeline.duration + 1e-9; t += 0.05) {
      const at = sceneFor(run, t);
      assert.deepEqual([at.file.length, at.shipped.valid.length + at.shipped.train.length, at.groups.reduce((sum, group) => sum + group.tickets.length, 0)], [count, count, count], run.label);
      const values = [at.file.filter((ticket) => ticket.shown).length / count, [...at.shipped.valid, ...at.shipped.train].filter((ticket) => ticket.shown).length / count,
        ...at.shipped.valid.map((ticket) => ticket.leaked), at.shipped.lineAlpha, at.groups.filter((group) => group.shown).length / customers,
        ...at.groups.map((group) => group.verdict), at.result.alpha, at.result.lineAlpha, at.practice];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${run.label} at ${t.toFixed(2)}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${run.label}: nothing is taken back at ${t.toFixed(2)}`));
      before = values;
      const shownFile = at.file.filter((ticket) => ticket.shown);
      assert.ok(shownFile.length - filed <= 1 && shownFile.every((ticket, place) => ticket.id === stored.tickets[place][0]), `${run.label}: the file drops in in order, one at a time`);
      filed = shownFile.length;
      const setDown = [...at.shipped.valid, ...at.shipped.train].filter((ticket) => ticket.shown);
      assert.ok(setDown.length - down <= 1 && setDown.every((ticket, place) => ticket.id === run.data.shuffledTickets[place]), `${run.label}: what shipped sets the shuffled tickets down in order, one at a time`);
      down = setDown.length;
      const marked = at.file.filter((ticket) => ticket.placing);
      assert.ok(marked.length <= 1 && (!marked.length || (at.beat === 'shipped' && marked[0].id === setDown[setDown.length - 1].id)), `${run.label}: the ticket being set down is marked in the file at ${t.toFixed(2)}`);
      if (marked.length && placed[placed.length - 1] !== marked[0].id) placed.push(marked[0].id);
      const marks = stored.shipped.leaked.map((id) => at.shipped.valid.find((ticket) => ticket.id === id).leaked);
      marks.forEach((mark, index) => index && assert.ok(marks[index - 1] >= mark, `${run.label}: the leaks are marked in order at ${t.toFixed(2)}`));
      assert.ok(at.shipped.valid.filter((ticket) => !stored.shipped.leaked.includes(ticket.id)).every((ticket) => ticket.leaked === 0), `${run.label}: a held-out ticket that does not leak is never marked`);
      for (const ticket of at.shipped.train) {
        assert.equal(ticket.shared, Math.max(0, ...at.shipped.valid.filter((held) => held.customer === ticket.customer).map((held) => held.leaked)), `${run.label}: ${ticket.id} follows the held-out tickets of ${ticket.customer}`);
      }
      if (at.shipped.lineAlpha > 0) assert.ok(marks.every((mark) => mark === 1), `${run.label}: the count follows the last mark`);
      if (at.groups.some((group) => group.shown)) assert.equal(at.shipped.lineAlpha, 1, `${run.label}: the split by customer follows the leak`);
      if (at.practice > 0) assert.equal(at.result.lineAlpha, 1, run.label);
    }
    assert.deepEqual([filed, down], [count, count]);
    assert.deepEqual(placed, run.data.shuffledTickets, `${run.label}: every ticket is marked in the file as it is set down, once`);
  }
});

test('each further input: the tickets of the file drop in one after another', () => {
  for (const run of alternates) {
    const firsts = run.stored.tickets.map(([id], place) => {
      const ys = [];
      let first = Infinity;
      for (const t of moments(beatIn(run, 'intro'))) {
        const box = drawnFor(run, t).rects.find((item) => item.color === COLOR.cell && within(item.x, LEFT + place * PITCH) && item.y <= FILE_Y + 1e-9 && item.y >= FILE_Y - DROP - 1e-9);
        if (box) { ys.push(box.y); first = Math.min(first, t); }
      }
      rising(ys, `${run.label}, ${id}`);
      assert.ok(distinct(ys) >= 5 && within(ys[0], FILE_Y - DROP, 1) && within(ys[ys.length - 1], FILE_Y), `${run.label}: ${id} is seen dropping into place`);
      return first;
    });
    firsts.forEach((first, place) => place && assert.ok(first > firsts[place - 1] + 0.1, `${run.label}: ticket ${place + 1} drops in after ticket ${place}`));
  }
});

test('each further input: what shipped sets each shuffled ticket down by flying it from its place in the file to its place on its side, one after another', () => {
  for (const run of alternates) {
    const owner = ownerOf(run.stored);
    const firsts = run.data.shuffledTickets.map((id, order) => {
      const valid = order < run.stored.target;
      const to = [valid ? LEFT + order * PITCH : TRAIN_X + (order - run.stored.target) * PITCH, SHIPPED_Y];
      const shares = [];
      let first = Infinity;
      for (const t of moments(beatIn(run, 'shipped'))) {
        const found = sharesOf(drawnFor(run, t), owner[id], [fileXIn(run.stored, id), FILE_Y], to).filter((share) => share < 1 - 1e-9 || sceneFor(run, t).file.find((ticket) => ticket.id === id).placing === false);
        if (found.length) { shares.push(Math.max(...found)); first = Math.min(first, t); }
      }
      rising(shares, `${run.label}, ${id}`);
      assert.ok(distinct(shares) >= 5 && shares[0] < 0.25 && within(shares[shares.length - 1], 1), `${run.label}: ${id} is seen flying from the file to ${valid ? 'validation' : 'train'}`);
      return first;
    });
    firsts.forEach((first, order) => order && assert.ok(first > firsts[order - 1] + 0.15, `${run.label}: ticket ${order + 1} of the shuffle sets off well after the one before`));
    // While a ticket is set down, its box in the file is outlined, and no other box of the file is.
    for (const t of moments(beatIn(run, 'shipped'))) {
      const marked = sceneFor(run, t).file.filter((ticket) => ticket.placing).map((ticket) => fileXIn(run.stored, ticket.id));
      const outlined = drawnFor(run, t).strokes.filter((item) => item.color === COLOR.ink && within(item.y, FILE_Y + 0.5)).map((item) => item.x - 0.5);
      assert.deepEqual(outlined, marked, `${run.label}: the box being set down is outlined in the file at ${t.toFixed(2)}`);
    }
  }
});

test('each further input: a red outline closes in on each leaked ticket in turn, and a dashed one on each train ticket of its customer at the same time; a held-out ticket that does not leak is not outlined', () => {
  for (const run of alternates) {
    const owner = ownerOf(run.stored);
    const leak = beatIn(run, 'leak');
    const leakedAt = {};
    const firsts = [];
    run.stored.shipped.valid.forEach((id, place) => {
      const widths = [];
      let first = Infinity;
      for (const t of moments(leak)) {
        const found = widerBy(drawnFor(run, t), LEFT + place * PITCH, SHIPPED_Y, COLOR.red, false);
        if (found.length) { widths.push(found[0]); first = Math.min(first, t); }
      }
      if (!run.stored.shipped.leaked.includes(id)) return assert.equal(widths.length, 0, `${run.label}: held-out ${id} of ${owner[id]}, who has no ticket in train, is not outlined`);
      closingIn(widths, `${run.label}: the outline of held-out ${id} (${owner[id]})`);
      firsts.push(first);
      leakedAt[owner[id]] = Math.min(leakedAt[owner[id]] ?? Infinity, first);
      return undefined;
    });
    assert.equal(firsts.length, run.stored.shipped.leaked.length);
    firsts.forEach((first, place) => place && assert.ok(first > firsts[place - 1] + 0.5, `${run.label}: one leaked ticket after another`));
    run.stored.shipped.train.forEach((id, place) => {
      const widths = [];
      let first = Infinity;
      for (const t of moments(leak)) {
        const drawn = drawnFor(run, t);
        assert.equal(widerBy(drawn, TRAIN_X + place * PITCH, SHIPPED_Y, COLOR.red, false).length, 0, `${run.label}: a train ticket is never outlined solid red`);
        const found = widerBy(drawn, TRAIN_X + place * PITCH, SHIPPED_Y, COLOR.red, true);
        if (found.length) { widths.push(Math.min(...found)); first = Math.min(first, t); }
      }
      if (!(owner[id] in leakedAt)) return assert.equal(widths.length, 0, `${run.label}: ${id} of ${owner[id]}, who has no held-out ticket that leaks, is not outlined`);
      closingIn(widths, `${run.label}: the dashed outline of train ${id} (${owner[id]})`);
      assert.ok(within(first, leakedAt[owner[id]]), `${run.label}: ${id} is outlined with the first held-out ticket of ${owner[id]}`);
      return undefined;
    });
  }
});

test("each further input: each customer's tickets fly together out of the file into its group, the customers in shuffled order", () => {
  for (const run of alternates) {
    const places = groupPlaces(run.stored);
    const firsts = run.stored.byCustomer.walk.map((step) => {
      const starts = run.stored.tickets.filter(([, customer]) => customer === step.customer).map(([id]) => {
        const shares = [];
        let first = Infinity;
        for (const t of moments(beatIn(run, 'groups'))) {
          const found = sharesOf(drawnFor(run, t), step.customer, [fileXIn(run.stored, id), FILE_Y], [places[id], GROUPS_Y]);
          if (found.length) { shares.push(Math.max(...found)); first = Math.min(first, t); }
        }
        rising(shares, `${run.label}, ${id}`);
        assert.ok(distinct(shares) >= 5 && shares[0] < 0.25 && within(shares[shares.length - 1], 1), `${run.label}: ${id} is seen flying from the file into the group of ${step.customer}`);
        return first;
      });
      assert.ok(starts.every((start) => within(start, starts[0])), `${run.label}: the tickets of ${step.customer} set off together`);
      return starts[0];
    });
    firsts.forEach((first, place) => place && assert.ok(first > firsts[place - 1] + 0.4, `${run.label}: one customer after another, in shuffled order`));
  }
});

test('each further input: the walk closes a green outline in on every ticket of a customer it holds, and none on the others; the verdicts drop in, in turn', () => {
  for (const run of alternates) {
    const places = groupPlaces(run.stored);
    const firsts = run.stored.byCustomer.walk.map((step) => {
      const mine = run.stored.tickets.filter(([, customer]) => customer === step.customer).map(([id]) => id);
      for (const id of mine) {
        const widths = [];
        for (const t of moments(beatIn(run, 'walk'))) {
          const found = widerBy(drawnFor(run, t), places[id], GROUPS_Y, COLOR.green, false);
          if (found.length) widths.push(found[0]);
        }
        if (step.fits) closingIn(widths, `${run.label}: the green outline of ${id} (${step.customer}, held)`);
        else assert.equal(widths.length, 0, `${run.label}: ${id} of ${step.customer}, sent to train, gets no green outline`);
      }
      const ys = [];
      let first = Infinity;
      for (const t of moments(beatIn(run, 'walk'))) {
        const item = visible(drawnFor(run, t)).find((each) => each.text === (step.fits ? 'held' : 'train') && within(each.x, places[mine[0]] + 2));
        if (item) { ys.push(item.y); first = Math.min(first, t); }
      }
      rising(ys, `${run.label}, ${step.customer}: its verdict`);
      assert.ok(distinct(ys) >= 5 && within(ys[ys.length - 1], GROUPS_Y + 38), `${run.label}, ${step.customer}: "${step.fits ? 'held' : 'train'}" drops into place`);
      return first;
    });
    firsts.forEach((first, place) => place && assert.ok(first > firsts[place - 1] + 0.5, `${run.label}: one verdict after another`));
  }
});

test("each further input: the result's tickets fly down from their groups to their sides, the held ones to validation in green", () => {
  for (const run of alternates) {
    const places = groupPlaces(run.stored);
    const owner = ownerOf(run.stored);
    const result = beatIn(run, 'result');
    const end = drawnFor(run, result.start + result.duration - 1e-6);
    [['valid', LEFT], ['train', TRAIN_X]].forEach(([side, x0]) => {
      run.stored.byCustomer[side].forEach((id, place) => {
        const to = [x0 + place * PITCH, RESULT_Y];
        const shares = [];
        for (const t of moments(result)) {
          const found = sharesOf(drawnFor(run, t), owner[id], [places[id], GROUPS_Y], to);
          if (found.length) shares.push(Math.max(...found));
        }
        rising(shares, `${run.label}, ${id}`);
        assert.ok(distinct(shares) >= 5 && shares[0] < 0.25 && within(shares[shares.length - 1], 1), `${run.label}: ${id} is seen flying from its group to ${side}`);
        assert.equal(widerBy(end, to[0], RESULT_Y, COLOR.green, false).length, side === 'valid' ? 1 : 0, `${run.label}: ${id} ends ${side === 'valid' ? 'outlined in green' : 'without a green outline'}`);
      });
    });
  }
});

test('each further input: the counts of the two splits and the practice line drop into place', () => {
  for (const run of alternates) {
    const { shipped, byCustomer, target } = run.stored;
    for (const [kind, prefix, rest] of [['leak', `${shipped.leaked.length} of ${target} validation tickets`, SHIPPED_Y + 40],
      ['result', `0 of ${byCustomer.valid.length} validation tickets`, RESULT_Y + 40], ['practice', 'practice: a hash of each name', RESULT_Y + 62]]) {
      const ys = [];
      for (const t of moments(beatIn(run, kind))) {
        const item = visible(drawnFor(run, t)).find((each) => each.text.startsWith(prefix));
        if (item) ys.push(item.y);
      }
      rising(ys, `${run.label}: ${prefix}`);
      assert.ok(distinct(ys) >= 5 && within(ys[0], rest - DROP, 1) && within(ys[ys.length - 1], rest), `${run.label}: "${prefix}" drops into place`);
    }
  }
});
