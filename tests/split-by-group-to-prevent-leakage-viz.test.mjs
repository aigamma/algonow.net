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
