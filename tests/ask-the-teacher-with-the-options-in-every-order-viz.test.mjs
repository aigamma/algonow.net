// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, softmax, teacher, turned, asShipped, byTheRule, top, placeShares, placeSharesFixed, two, listed, several, featured, PLACES,
  X_NOTE, GRID, SHARES, TABLE, PLACE, W, H } from '../scenarios/ask-the-teacher-with-the-options-in-every-order/visuals/optionOrderModel.js';

const at = (relative) => new URL(`../scenarios/ask-the-teacher-with-the-options-in-every-order/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('tickets.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const fine = (value) => Math.round(value * 1000) / 1000;
const LABELS = data.labels;
const T2 = expected.tickets[1];
// The teacher another way: a weight for each label from exp alone, divided by the sum of the weights; and the
// rule another way, label by label.
function askedAnother(leans, order, labels, adds) {
  const weights = order.map((label, place) => Math.exp(leans[labels.indexOf(label)] + adds[place]));
  const whole = weights.reduce((sum, weight) => sum + weight, 0);
  return Object.fromEntries(order.map((label, place) => [label, weights[place] / whole]));
}
const ruleAnother = (leans, labels, adds) => labels.map((label) => labels.reduce((sum, _, shift) => sum + askedAnother(leans, labels.map((__, place) => labels[(shift + place) % labels.length]), labels, adds)[label], 0) / labels.length);
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts, filled boxes, and outlined boxes.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], boxes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, boxes };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. The grid: a place is 108 units wide from 36 on, an ask 34 units high
// from 100 on, and a share of 1 would be a bar of 96 units. The shares at the labels: bars from 572 on, 240 units
// for a share of 1, a label every 34 units from 100 on.
const boxAt = (turn, place) => [36 + 108 * place, 100 + 34 * turn];
const gridBars = (picture) => picture.rects.filter((rect) => rect.x < 470 && rect.y > 95 && rect.y < 240 && rect.color !== TRACK).map((rect) => [rect.x, rect.y, fine(rect.w), rect.h, rect.color]);
const gridTracks = (picture) => picture.rects.filter((rect) => rect.x < 470 && rect.y > 95 && rect.y < 240 && rect.color === TRACK).map((rect) => [rect.x, rect.y, rect.w, rect.h]);
const gridTexts = (picture) => picture.written.filter((entry) => entry.x < 470 && entry.y > 95 && entry.y < 240).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const labelBars = (picture, color) => picture.rects.filter((rect) => rect.x === 572 && rect.color === color).map((rect) => [rect.y, fine(rect.w), rect.h]);
const texts = (picture, test_) => picture.written.filter(test_).map((entry) => [entry.text, fine(entry.x), entry.y, entry.color]);
const tableRow = (picture, y) => picture.written.filter((entry) => entry.y === y && entry.x >= 150 && entry.x < 780).map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.tickets[1].asks.map((ask) => ask.order[0]), trace.tickets[1].asks[0].shares, trace.tickets[1].asks[1].shares, trace.tickets[1].shipped, trace.tickets[1].ruled, trace.tickets.map((row) => row.shippedTop), trace.tickets.map((row) => row.ruledTop).join() === trace.tickets.map((row) => row.gold).join(),
    trace.right, trace.firstShare, trace.practice],
    [['billing', 'access', 'bug', 'other'], [0.452377, 0.335129, 0.100939, 0.111555], [0.642081, 0.086896, 0.096035, 0.174988], [0.452377, 0.335129, 0.100939, 0.111555], [0.272195, 0.43449, 0.139603, 0.153712], ['billing', 'billing', 'bug', 'billing', 'access', 'billing', 'billing', 'other'], true,
      { shipped: 5, ruled: 8 }, { shipped: 0.424655, ruled: 0.26818 }, { places: [0.397237, 0.201235, 0.200459, 0.201069], fixed: [0.424655, 0.195248, 0.19878, 0.181317], flat: [0.25, 0.25, 0.25, 0.25] }]);
  // On seeded leans: the teacher and the rule are those of versions made another way; the shares of the rule add
  // up to 1 and put the labels in the order in which the teacher leans to them; and over every rotation a teacher
  // that favors no place gives every place the same share.
  const next = seeded(1255);
  for (let round = 0; round < 120; round += 1) {
    const leans = LABELS.map(() => Math.round((3 * next() - 1) * 100) / 100);
    const first = Math.round(next() * 150) / 100;
    const adds = [first, 0, 0, 0];
    const order = turned(LABELS, round % 4);
    const asked = teacher(leans, order, LABELS, first);
    const wanted = askedAnother(leans, order, LABELS, adds);
    assert.ok(order.every((label, place) => Math.abs(asked[place] - wanted[label]) < 1e-12), `the teacher, round ${round}`);
    const ruled = byTheRule(leans, LABELS, first);
    assert.ok(ruleAnother(leans, LABELS, adds).every((share, place) => Math.abs(share - ruled[place]) < 1e-12) && Math.abs(ruled.reduce((sum, share) => sum + share, 0) - 1) < 1e-12, `the rule, round ${round}`);
    if (new Set(leans).size === 4) assert.deepEqual([...LABELS].sort((one, another) => ruled[LABELS.indexOf(another)] - ruled[LABELS.indexOf(one)]), [...LABELS].sort((one, another) => leans[LABELS.indexOf(another)] - leans[LABELS.indexOf(one)]), `the order of the labels, round ${round}`);
    const some = [['x', '?', leans], ['y', '?', LABELS.map(() => Math.round((3 * next() - 1) * 100) / 100)]];
    const flat = placeShares(some, LABELS, 0), lean = placeShares(some, LABELS, 0.5 + first);
    assert.ok(Math.max(...flat) - Math.min(...flat) < 1e-12 && lean[0] === Math.max(...lean) && Math.abs(lean.reduce((sum, share) => sum + share, 0) - 1) < 1e-12, `the places, round ${round}`);
  }
  assert.deepEqual([softmax([1, 2, 3]).map(fine), softmax([5]), softmax([1000, 1000]), turned(LABELS, 1), turned(LABELS, 0), turned(LABELS, 3), asShipped([0.5, 0.5, 0.5, 0.5], LABELS, 0.8).map(fine), byTheRule([0.5, 0.5, 0.5, 0.5], LABELS, 0.8).map(fine),
    top([0.1, 0.2, 0.6, 0.1], LABELS), top([0.25, 0.25, 0.25, 0.25], LABELS), top([0.1, 0.4, 0.4, 0.1], LABELS), placeSharesFixed(data.tickets, LABELS, 0).map((share) => two(share)), two(0.452377), listed(['a']), listed(['a', 'b']), listed(['a', 'b', 'c']),
    several(1, 'ticket', 'tickets'), several(8, 'ticket', 'tickets'), PLACES.slice(0, 4), featured(trace).name],
    [[0.09, 0.245, 0.665], [1], [0.5, 0.5], ['access', 'bug', 'other', 'billing'], LABELS, ['other', 'billing', 'access', 'bug'], [0.426, 0.191, 0.191, 0.191], [0.25, 0.25, 0.25, 0.25], 'bug', 'billing', 'access', ['0.27', '0.25', '0.25', '0.23'], '0.45', 'a', 'a and b', 'a, b, and c',
      '1 ticket', '8 tickets', ['first', 'second', 'third', 'fourth'], 't2']);
  // Other inputs, on which the words fall another way: a teacher without a lean, a stronger lean, the labels in the
  // opposite order, and three labels.
  const flat = other({ first: 0 });
  const strong = other({ first: 1.6 });
  const backward = other({ labels: [...LABELS].reverse(), tickets: data.tickets.map(([name, gold, leans]) => [name, gold, [...leans].reverse()]) });
  const three = other({ labels: LABELS.slice(0, 3), tickets: data.tickets.filter(([, gold]) => gold !== 'other').map(([name, gold, leans]) => [name, gold, leans.slice(0, 3)]) });
  assert.deepEqual([flat.traced.right, flat.traced.tickets.every((row) => row.shipped.every((share, place) => Math.abs(share - row.ruled[place]) < 1e-6)), featured(flat.traced).name, flat.words.includes('It leans to no place. For ticket t1, which is about billing, billing gets 0.58.'),
    flat.words.includes('In each ask another label stands first: billing 0.58, access 0.13, bug 0.17, and other 0.12.'), flat.words.includes('billing gets 0.27 of all shares, where it got 0.27.'), flat.words.includes('Over every rotation the first place gets 0.25 of the shares, where no lean would give every place 0.25.'),
    flat.words.includes('gets the extra'), tableRow(drawn(999, flat.of), 300).filter((entry) => entry[2] === RED).length],
    [{ shipped: 8, ruled: 8 }, true, 't1', true, true, true, true, false, 0], 'a teacher without a lean: one ask is all the rule gives, the words say that it leans to no place, and no top label is red');
  assert.deepEqual([strong.traced.right, strong.traced.tickets.map((row) => row.shippedTop).filter((label) => label === 'billing').length, strong.words.includes('the top label is the gold label for 3, and billing is the top label of 7, where 2 are about billing.'), results(drawn(999, strong.of)).map((entry) => entry.text)[0],
    strong.traced.practice.places.map(fine)],
    [{ shipped: 3, ruled: 8 }, 7, true, 'as shipped: 3 of 8 top labels are right; billing, always first, gets 0.60 of all shares', [0.568, 0.145, 0.143, 0.144]], 'a lean twice as strong: as shipped seven of eight tickets come out as billing, and the rule still gets all eight right');
  assert.deepEqual([backward.traced.labels[0], backward.traced.right, backward.traced.tickets.map((row) => row.shippedTop).filter((label) => label === 'other').length, featured(backward.traced).name, backward.words.includes('in the fixed order, other, bug, access, and billing,'), backward.words.includes('other gets 0.23 and billing 0.51'),
    backward.words.includes('other gets 0.23 of all shares, where it got 0.37.'), texts(drawn(999, backward.of), (entry) => entry.x === 500 && entry.y > 95 && entry.y < 240).map((entry) => entry[0]), backward.traced.practice.places.map(fine)],
    ['other', { shipped: 8, ruled: 8 }, 2, 't1', true, true, true, ['other', 'bug', 'access', 'billing'], [0.397, 0.201, 0.2, 0.201]],
    'the labels in the opposite order: other stands first and gets more than its share, but on these eight tickets no top label changes; the share of a place is the same as before, whatever the labels are called');
  assert.deepEqual([three.traced.labels.length, three.traced.tickets.length, three.traced.tickets[0].asks.length, three.traced.right, three.traced.practice.flat.map(fine), three.traced.practice.places.map(fine), three.words.includes('The price is 3 asks for a ticket.'), three.words.includes('where no lean would give every place 0.33.'),
    gridTracks(drawn(999, three.of)).length, drawn(999, three.of).boxes.filter((box) => box.y < 240).map((box) => [box.w, box.h, box.color])],
    [3, 6, 3, { shipped: 4, ruled: 6 }, [0.333, 0.333, 0.333], [0.488, 0.256, 0.256], true, true, 9, [[324, 30, RED], [106, 104, GREEN]]], 'three labels: three asks for a ticket, a grid of three rows and three columns, and a third for every place');
  for (const some of [flat, strong, backward, three]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.labels, data.first, data.tickets.length, data.tickets[1]], [['billing', 'access', 'bug', 'other'], 0.8, 8, ['t2', 'access', [0.9, 1.4, 0.2, 0.3]]], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'turn', 'back', 'all', 'cancel', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['in the fixed order, billing, access, bug, and other, and gives each a share.', 'For ticket t2, which is about access, billing gets 0.45 and access 0.34.', 'Over the 8 tickets the top label is the gold label for 5, and billing is the top label of 5, where 2 are about billing.',
    'In each ask another label stands first and gets the extra: billing 0.45, access 0.64, bug 0.26, and other 0.28.', 'and the 4 shares of a label are averaged. For t2: billing 0.27, access 0.43, bug 0.14, and other 0.15. The top label is access.',
    'the top label is the gold label for 8 of 8 tickets, and billing gets 0.27 of all shares, where it got 0.42. The price is 4 asks for a ticket.', 'in the 4 asks every label stands first exactly once.', 'Over every rotation the first place gets 0.40 of the shares, where no lean would give every place 0.25.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['ticket  gold      as shipped       with the rule', 't2      access    billing  0.45    access   0.43', 't4      other     billing  0.45    other    0.43', 't6      bug       billing  0.44    bug      0.46', 't8      other     other    0.48    other    0.54',
    'as shipped: the top label is the gold label for 5 of 8 tickets; billing gets 0.42 of all shares', 'the rule: the top label is the gold label for 8 of 8 tickets; billing gets 0.27 of all shares', 'asks for a ticket: 1 as shipped, 4 with the rule\nOK']) assert.ok(output.includes(printed), printed);
  for (const printed of ['shares by place, first to last: 0.40, 0.20, 0.20, 0.20', 'a teacher that favors no place: 0.25, 0.25, 0.25, 0.25']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the grid has a row for every ask and a column for every place, and the first place always gets the extra', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual([gridTexts(start), gridBars(start), gridTracks(start), texts(start, (entry) => entry.y > 60 && entry.y < 95), start.boxes.length, texts(start, (entry) => entry.x >= 470 && entry.y > 60 && entry.y < 376).length],
    [T2.asks[0].order.map((label, place) => [`${label} ${two(T2.asks[0].shares[place])}`, boxAt(0, place)[0], 111, place === 0 ? INK : DIM]), T2.asks[0].shares.map((share, place) => [boxAt(0, place)[0], 116, fine(share * 96), 6, place === 0 ? INK : DIM]), [0, 1, 2, 3].map((place) => [boxAt(0, place)[0], 116, 96, 6]),
      [['ticket t2, about access: a row is an ask, a column is a place', 36, 72, DIM], ['first place', 36, 90, DIM], ['second', 144, 90, DIM], ['third', 252, 90, DIM], ['fourth', 360, 90, DIM]], 0, 0],
    'the first ask: the four labels in the fixed order, each with its share as a bar; billing, in the first place, is bright');
  const early = drawn(0.9);
  assert.deepEqual([gridTexts(early).map((entry) => entry[0]), gridBars(early).every((rect) => rect[2] === 0), scene(1.6).firstBars > 0.3 && scene(1.6).firstBars < 0.7, Math.abs(gridBars(drawn(1.6))[0][2] - 0.452377 * 96 * scene(1.6).firstBars) < 0.002, gridTexts(drawn(1.6)).map((entry) => entry[0])],
    [LABELS, true, true, true, LABELS], 'the labels stand before their bars grow, and a share is written when its bar is whole');
  const turn = drawn(endOf('turn'));
  assert.deepEqual([gridTexts(turn), gridBars(turn).length, gridBars(turn).filter((rect) => rect[4] === INK).map((rect) => [rect[0], rect[1], rect[2]]), gridTracks(turn).length],
    [T2.asks.flatMap((ask, turn_) => ask.order.map((label, place) => [`${label} ${two(ask.shares[place])}`, boxAt(turn_, place)[0], boxAt(turn_, place)[1] + 11, place === 0 ? INK : DIM])), 16, T2.asks.map((ask, turn_) => [36, 116 + 34 * turn_, fine(ask.shares[0] * 96)]), 16],
    'four rows: in each the labels are turned by one place, and the label in the first place is bright');
  const firsts = T2.asks.map((ask) => ask.order[0]);
  assert.deepEqual([firsts, [0, 1, 2, 3].map((place) => T2.asks.map((ask) => ask.order[place]).sort().join()), T2.asks.map((ask, turn_) => ask.shares[0] > T2.asks[(turn_ + 1) % 4].shares[3])],
    [LABELS, Array(4).fill([...LABELS].sort().join()), [true, true, true, true]], 'every label stands at every place once, and a label gets more in the first place than in the last place of the ask before');
  const some = beatOf('turn').start + 0.4 + 2.7 * 1.5 / 3;
  assert.deepEqual([scene(some).turns, gridTexts(drawn(some)).length, gridBars(drawn(some)).length], [2, 12, 12], 'the other asks come one row after another');
  const framed = drawn(endOf('cancel'));
  assert.deepEqual([framed.boxes.map((box) => [box.x, box.y, box.w, box.h, box.color, box.width]), drawn(endOf('shipped')).boxes.map((box) => box.color), drawn(endOf('all')).boxes.map((box) => box.color)],
    [[[30, 97, 432, 30, RED, 1.5], [27, 94, 106, 138, GREEN, 1.5]], [RED], [RED]], 'a red frame around the one ask that shipped, and at the end a green frame around the first place of all four asks');
  assert.deepEqual([GRID, boxAt(3, 3), 36 + 108 * 3 + 96 < 470, 36 + 12 * 6.3 * 1.1 < 144], [{ left: 36, top: 100, row: 34, column: 108, bar: 96, head: 90, title: 72 }, [360, 202], true, true]);
});

test('at the labels the one ask that shipped puts billing on top, and the mean of four asks puts access there', () => {
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([labelBars(shipped, RED), labelBars(shipped, GREEN).length, texts(shipped, (entry) => entry.x >= 470 && entry.y > 60 && entry.y < 240)],
    [T2.shipped.map((share, place) => [104 + 34 * place, fine(share * 240), 6]), 0, [['the shares of t2, back at their labels', 500, 72, DIM], ...LABELS.flatMap((label, place) => [[label, 500, 115 + 34 * place, INK], [`${two(T2.shipped[place])}${place === 0 ? ' top' : ''}`, fine(572 + T2.shipped[place] * 240 + 6), 111 + 34 * place, RED]])]],
    'four red bars as long as the shares of the one ask, and the word top beside billing');
  const growing = beatOf('shipped').start + 0.8 + 0.5;
  assert.ok(scene(growing).shippedBars > 0.3 && scene(growing).shippedBars < 0.7 && Math.abs(labelBars(drawn(growing), RED)[0][1] - 0.452377 * 240 * scene(growing).shippedBars) < 0.002 && texts(drawn(growing), (entry) => entry.color === RED && entry.x > 572 && entry.y < 240).length === 0, 'the red bars grow, and a share is written when its bar is whole');
  const rising = beatOf('back').start + 0.5 + 0.6;
  assert.ok(scene(rising).ruleBars > 0.3 && scene(rising).ruleBars < 0.6 && Math.abs(labelBars(drawn(rising), GREEN)[1][1] - 0.43449 * 240 * scene(rising).ruleBars) < 0.002 && texts(drawn(rising), (entry) => entry.color === GREEN && entry.x > 572 && entry.y < 240).length === 0, 'the green bars grow, and a share is written when its bar is whole');
  const back = drawn(endOf('back'));
  assert.deepEqual([labelBars(back, GREEN), labelBars(back, RED).length, texts(back, (entry) => entry.color === GREEN && entry.x > 572 && entry.y < 240)],
    [T2.ruled.map((share, place) => [115 + 34 * place, fine(share * 240), 6]), 4, T2.ruled.map((share, place) => [`${two(share)}${place === 1 ? ' top' : ''}`, fine(572 + share * 240 + 6), 122 + 34 * place, GREEN])],
    'four green bars as long as the means of the four asks, under the red ones, and the word top beside access');
  for (const [place, label] of LABELS.entries()) {
    const mean = T2.asks.reduce((sum, ask) => sum + ask.shares[ask.order.indexOf(label)], 0) / 4;
    assert.ok(Math.abs(mean - T2.ruled[place]) < 2e-6, `the green bar of ${label} is the mean of its four shares in the grid`);
  }
  const before = beatOf('back').start + 2.2;
  assert.deepEqual([texts(drawn(before), (entry) => entry.color === GREEN && entry.text.endsWith('top')).length, labelBars(drawn(before), GREEN).length, labelBars(drawn(endOf('turn')), GREEN).length], [0, 4, 0], 'the top label of the rule is named after its bars stand');
  assert.deepEqual([SHARES, 572 + 0.76 * 240 + 6 + 8 * 6.3 * 1.1 < W], [{ left: 500, bars: 572, wide: 240, top: 100, row: 34, title: 72 }, true]);
});

test('a table gives the top label of every ticket each way, and the practice variation the share of each place', () => {
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([tableRow(shipped, 262), tableRow(shipped, 282), tableRow(shipped, 300), tableRow(shipped, 318).length, texts(shipped, (entry) => entry.x === 28 && entry.y > 250 && entry.y < 330), texts(shipped, (entry) => entry.x === 790)],
    [expected.tickets.map((row, place) => [row.name, 150 + 78 * place, row.name === 't2' ? INK : DIM]), expected.tickets.map((row, place) => [row.gold, 150 + 78 * place, DIM]), expected.tickets.map((row, place) => [row.shippedTop, 150 + 78 * place, row.shippedTop === row.gold ? DIM : RED]), 0,
      [['ticket', 28, 262, DIM], ['gold label', 28, 282, DIM], ['as shipped', 28, 300, RED]], [['5 of 8', 790, 300, RED]]],
    'eight tickets: under t2, t4, and t6 the top label as shipped is billing, in red');
  const part = beatOf('shipped').start + 2.0 + 0.6;
  assert.deepEqual([scene(part).shippedRow, tableRow(drawn(part), 300).length, texts(drawn(part), (entry) => entry.x === 790).length], [4, 4, 0], 'the tickets come one after another, and the count after the last');
  const all = drawn(endOf('all'));
  assert.deepEqual([tableRow(all, 318), texts(all, (entry) => entry.x === 790), texts(all, (entry) => entry.x === 28 && entry.y === 318), results(all).map((entry) => [entry.text, entry.color])],
    [expected.tickets.map((row, place) => [row.ruledTop, 150 + 78 * place, GREEN]), [['5 of 8', 790, 300, RED], ['8 of 8', 790, 318, GREEN]], [['the rule', 28, 318, GREEN]],
      [['as shipped: 5 of 8 top labels are right; billing, always first, gets 0.42 of all shares', RED], ['with the rule: 8 of 8 top labels are right; billing gets 0.27 of all shares; 4 asks for a ticket', GREEN]]],
    'with the rule every ticket has its gold label, in green');
  const some = beatOf('all').start + 0.4 + 0.7;
  assert.deepEqual([scene(some).ruleRow, tableRow(drawn(some), 318).length, texts(drawn(some), (entry) => entry.x === 790).map((entry) => entry[0])], [4, 4, ['5 of 8']], 'the tickets of the rule come one after another, and its count after the last');
  const growing = beatOf('practice').start + 0.5 + 0.5;
  const partly = drawn(growing);
  assert.ok(scene(growing).practiceBars > 0.3 && scene(growing).practiceBars < 0.6 && Math.abs(partly.rects.filter((rect) => rect.y > 340 && rect.y < 376 && rect.color === AMBER)[0].w - expected.practice.places[0] * 120 * scene(growing).practiceBars) < 0.002
    && texts(partly, (entry) => entry.y === 350).length === 1 && partly.rects.filter((rect) => rect.y > 340 && rect.y < 376 && rect.color === TRACK).length === 4, 'the bars of the places grow on their tracks, and a share is written when its bar is whole');
  const practice = drawn(endOf('practice'));
  const bars = practice.rects.filter((rect) => rect.y > 340 && rect.y < 376);
  assert.deepEqual([texts(practice, (entry) => entry.y === 350), bars.filter((rect) => rect.color === AMBER).map((rect) => [rect.x, rect.y, fine(rect.w), rect.h]), bars.filter((rect) => rect.color === TRACK).map((rect) => [rect.x, rect.y, rect.w, rect.h]), bars.filter((rect) => rect.color === INK).map((rect) => [rect.x, rect.y, rect.w, rect.h]),
    results(practice).map((entry) => [entry.text, entry.color])[2], drawn(endOf('cancel')).rects.filter((rect) => rect.y > 340 && rect.y < 376).length],
    [[['practice: the share of each place', 28, 350, AMBER], ...expected.practice.places.map((share, place) => [`${PLACES[place]} ${two(share)}`, 300 + 140 * place, 350, AMBER])], expected.practice.places.map((share, place) => [300 + 140 * place, 356, fine(share * 120), 5]),
      [0, 1, 2, 3].map((place) => [300 + 140 * place, 356, 120, 5]), [0, 1, 2, 3].map((place) => [300 + 140 * place + 29, 353, 2, 11]), ['practice: over every rotation the first place gets 0.40 of the shares, where no lean would give 0.25', AMBER], 0],
    'four amber bars for the four places, each with a mark at a quarter: the first bar reaches far past its mark, and the others stop short of it');
  assert.ok(expected.practice.places[0] * 120 > 30 && expected.practice.places.slice(1).every((share) => share * 120 < 30), 'only the first place has more than a quarter');
  assert.deepEqual([TABLE, PLACE, 150 + 78 * 7 + 7 * 6.3 * 1.1 < 790, 300 + 140 * 3 + 120 < W], [{ first: 150, step: 78, head: 262, gold: 282, shipped: 300, ruled: 318, total: 790 }, { y: 350, first: 300, step: 140, wide: 120 }, true, true]);
});

test('the steps come in order: one ask, what shipped, the other rotations, the shares at their labels, all the tickets, and the first place', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.shippedRow, now.turns, now.ruleRow].every((count) => Number.isInteger(count) && count >= 0) && now.shippedRow <= 8 && now.turns <= 3 && now.ruleRow <= 8, where);
    if (now.firstBars > 0) assert.equal(now.grid, 1, where);
    if (now.shippedFrame > 0) assert.equal(now.firstBars, 1, where);
    if (now.shippedBars > 0) assert.equal(now.shippedFrame, 1, where);
    if (now.shippedRow > 0) assert.equal(now.shippedBars, 1, where);
    if (now.shippedLine > 0) assert.equal(now.shippedRow, 8, where);
    if (now.turns > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ruleBars > 0) assert.equal(now.turns, 3, where);
    if (now.ruleTop > 0) assert.equal(now.ruleBars, 1, where);
    if (now.ruleRow > 0) assert.equal(now.ruleTop, 1, where);
    if (now.ruleLine > 0) assert.equal(now.ruleRow, 8, where);
    if (now.column > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceBars > 0) assert.equal(now.column, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practiceBars, 1, where);
  }
  // At every moment the picture agrees with itself: a row of the grid for every ask that has come, bars at the
  // labels only for a way of asking that has been shown, a ticket in the table only when it has come, and each
  // mark only with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.equal(gridTracks(picture).length, now.grid > 0 ? 4 * (1 + now.turns) : 0, where);
    assert.deepEqual([labelBars(picture, RED).length, labelBars(picture, GREEN).length], [now.shippedBars > 0 ? 4 : 0, now.ruleBars > 0 ? 4 : 0], where);
    assert.deepEqual([tableRow(picture, 300).length, tableRow(picture, 318).length], [now.shippedRow, now.ruleRow], where);
    assert.deepEqual(picture.boxes.map((box) => box.color), [...(now.shippedFrame > 0 ? [RED] : []), ...(now.column > 0 ? [GREEN] : [])], where);
    assert.equal(picture.rects.filter((rect) => rect.y > 340 && rect.y < 376 && rect.color === AMBER).length, now.practiceBars > 0 ? 4 : 0, where);
    assert.equal(results(picture).length, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), where);
  }
  assert.deepEqual([results(drawn(endOf('back'))).map((entry) => entry.color), results(drawn(endOf('cancel'))).map((entry) => entry.color), results(drawn(endOf('start'))).length], [[RED], [RED, GREEN], 0], 'the result as shipped comes before the result of the rule, and the practice variation waits for its own step');
});

test('the final scene holds the grid, the shares at the labels, the table, the places, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.grid, now.firstBars, now.shippedFrame, now.shippedBars, now.shippedRow, now.shippedLine, now.turns, now.ruleBars, now.ruleTop, now.ruleRow, now.ruleLine, now.column, now.practiceBars, now.practiceLine];
  assert.deepEqual(fields(end), [1, 1, 1, 1, 8, 1, 3, 1, 1, 8, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needs), needs);
  const said = written.map((entry) => entry.text);
  for (const text of ['a teacher that picks from a list: does the order of the list decide?', 'a bar is the share that the teacher gives to an option; whatever stands first gets a little extra', 'as shipped: 5 of 8 top labels are right; billing, always first, gets 0.42 of all shares',
    'with the rule: 8 of 8 top labels are right; billing gets 0.27 of all shares; 4 asks for a ticket', 'practice: over every rotation the first place gets 0.40 of the shares, where no lean would give 0.25', 'the share of an option', 'as shipped: one ask', 'the rule: the mean of every rotation', 'practice: a place']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 444, 18, 6, DIM], [226, 444, 18, 6, RED], [402, 444, 18, 6, GREEN], [696, 444, 18, 6, AMBER]], [['the share of an option', 54, DIM], ['as shipped: one ask', 251, DIM], ['the rule: the mean of every rotation', 427, DIM], ['practice: a place', 721, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 721 + 17 * 6.3 * 1.1 < W, 427 + 36 * 6.3 * 1.1 < 696], [[[28, 30, INK], [28, 50, DIM]], true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.boxes]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
