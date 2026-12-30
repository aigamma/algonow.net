// The lesson's animation, without a DOM: the same split_by_row,
// split_by_customer, customers_of, and leaked as solution.py (and the practice
// answer's split_by_hash, sides, and moved), run on the same sixteen tickets
// (python/fixtures/tickets.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// Two honest shortcuts: the orders that random.Random(seed).shuffle produces
// and each customer's number from sha256 come from the fixture, where Python
// tests pin them to the standard library (neither is reimplemented here).
//
// After each rest the figure replays further files of tickets
// (python/fixtures/alternate-inputs.json), each traced the same way by the
// Python suite in alternate-traces.json. refuseInput() and refuse() turn away
// files the captions cannot state truthfully or the canvas has no room for;
// the lesson's own tickets pass every check.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// Python's round for a number that is not negative: a half goes to the even neighbour.
export function pyRound(x) {
  const floor = Math.floor(x);
  const rest = x - floor;
  if (rest > 0.5) return floor + 1;
  if (rest < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

const ids = (tickets) => tickets.map((ticket) => ticket.id);

// split_by_row from solution.py, given the order its seeded shuffle produced: what shipped.
export function splitByRow(tickets, share, shuffledIds) {
  const byId = Object.fromEntries(tickets.map((ticket) => [ticket.id, ticket]));
  const rows = shuffledIds.map((id) => byId[id]);
  const target = pyRound(share * rows.length);
  return { train: rows.slice(target), valid: rows.slice(0, target) };
}

// split_by_customer from solution.py, given the order its seeded shuffle gave the customers. A
// customer is held out whole while it still fits within the target, and goes to train otherwise.
export function splitByCustomer(tickets, share, shuffledCustomers) {
  const groups = {};
  for (const ticket of tickets) (groups[ticket.customer] ??= []).push(ticket);
  const target = pyRound(share * tickets.length);
  const train = [];
  const valid = [];
  const walk = [];
  for (const customer of shuffledCustomers) {
    const fits = valid.length + groups[customer].length <= target;
    (fits ? valid : train).push(...groups[customer]);
    walk.push({ customer, size: groups[customer].length, fits, held: valid.length });
  }
  if (!train.length || !valid.length) throw new RangeError('one side of the split is empty: too few customers for this share');
  return { train, valid, walk };
}

// customers_of from solution.py.
export const customersOf = (tickets) => new Set(tickets.map((ticket) => ticket.customer));

// leaked from solution.py: the validation tickets whose customer is also in train.
export function leaked(train, valid) {
  const known = customersOf(train);
  return valid.filter((ticket) => known.has(ticket.customer));
}

const onBothSides = (train, valid) => [...customersOf(valid)].filter((name) => customersOf(train).has(name)).sort();

// split_by_hash from practice_answer.py, given each customer's number from 0 to 99.
export function splitByHash(tickets, share, numbers) {
  const train = [];
  const valid = [];
  for (const ticket of tickets) (numbers[ticket.customer] < pyRound(share * 100) ? valid : train).push(ticket);
  return { train, valid };
}

// sides and moved from the practice file: which side each customer is on, and who changed.
export function sides({ train, valid }) {
  const side = {};
  for (const ticket of train) side[ticket.customer] = 'train';
  for (const ticket of valid) side[ticket.customer] = 'validation';
  return side;
}
export const moved = (before, after) => Object.keys(before).sort().filter((name) => after[name] !== before[name]);

export function buildTrace(data) {
  refuseInput(data);
  const { tickets, share } = data;
  const side = ({ train, valid }) => ({ train: ids(train), valid: ids(valid), leaked: ids(leaked(train, valid)), both: onBothSides(train, valid) });
  const byCustomer = splitByCustomer(tickets, share, data.shuffledCustomers);
  const later = tickets.concat(data.practice.arrived);
  const hashed = splitByHash(tickets, share, data.practice.numbers);
  const hashedLater = splitByHash(later, share, data.practice.numbers);
  const trace = {
    target: pyRound(share * tickets.length),
    tickets: tickets.map((ticket) => [ticket.id, ticket.customer]),
    shipped: side(splitByRow(tickets, share, data.shuffledTickets)),
    byCustomer: { ...side(byCustomer), order: [...data.shuffledCustomers], walk: byCustomer.walk },
    practice: { valid: [...customersOf(hashed.valid)].sort(), tickets: hashed.valid.length, later: [...customersOf(hashedLater.valid)].sort(),
      movedByHash: moved(sides(hashed), sides(hashedLater)),
      movedBySeed: moved(sides(byCustomer), sides(splitByCustomer(later, share, data.practice.shuffledCustomers))) },
  };
  refuse(trace, data);
  return trace;
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets, the split that
// shipped, its leak, the customers in shuffled order, the walk that holds
// some of them out, the result, and the practice variation.
const DURATION = { intro: 3.8, shipped: 4.6, leak: 4.6, groups: 4.4, walk: 5.0, result: 4.4, practice: 4.8 };

const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);

// The walk in words, up to the customer that fills validation: "fig fits, acme and birch do not, cedar fits and fills it".
// The customer that fills it has a clause of its own, so that two that fit in a row read "reed fits, lark fits and
// fills it". A walk that never fills validation is told to its end: "opal does not, wren fits, quay and vale do not".
function walkInWords(walk, target) {
  const last = walk.findIndex((step) => step.held === target);
  const steps = last < 0 ? walk : walk.slice(0, last);
  const runs = [];
  for (const step of steps) {
    const run = runs[runs.length - 1];
    if (run && run.fits === step.fits) run.names.push(step.customer); else runs.push({ fits: step.fits, names: [step.customer] });
  }
  const words = runs.map((run) => `${listed(run.names)} ${run.fits ? (run.names.length === 1 ? 'fits' : 'fit') : (run.names.length === 1 ? 'does not' : 'do not')}`);
  if (last >= 0) words.push(`${walk[last].customer} fits and fills it`);
  return words.join(', ');
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { tickets, target, shipped, byCustomer, practice } = trace;
  const customerOf = Object.fromEntries(tickets);
  const customers = [...new Set(tickets.map(([, customer]) => customer))];
  const heldOut = [...new Set(byCustomer.valid.map((id) => customerOf[id]))].sort();
  push('intro', `${tickets.length} labeled tickets from ${customers.length} customers, in the order they arrived. Each box is one ticket, marked with its customer. ${target} of them are to be held out for validation.`);
  push('shipped', `What shipped shuffled the tickets and cut off the first ${target} for validation: tickets from ${listed(shipped.valid.map((id) => customerOf[id]))}. The other ${shipped.train.length} are the training set.`);
  push('leak', `${shipped.leaked.length === target ? `All ${target}` : `${shipped.leaked.length} of those ${target}`} are from customers that are also in train: ${listed(shipped.both)}. A model can score well on them by remembering the customer, and that says nothing about a new one.`);
  push('groups', `Now shuffle the customers, not the tickets: ${byCustomer.order.join(', ')}. Every customer keeps all of its tickets together.`);
  push('walk', `Walk the customers in that order. One is held out whole while it still fits within ${target} tickets: ${walkInWords(byCustomer.walk, target)}. Everyone else goes to train.`);
  push('result', `Validation holds ${byCustomer.valid.length} tickets from ${listed(heldOut)}, and train holds ${byCustomer.train.length} from the other ${customers.length - heldOut.length} customers. No customer is on both sides, so ${byCustomer.leaked.length} of ${byCustomer.valid.length} leak.`);
  push('practice', `Practice variation: decide each customer alone, from a hash of its name. Then nobody changes sides when new customers arrive, where this seeded shuffle moves ${practice.movedBySeed.length} of the ${customers.length}: ${listed(practice.movedBySeed)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// How the figure moves: the tickets of the file drop in; what shipped sets each shuffled ticket down by flying it from
// its place in the file to its place on its side; a red outline closes in on each leaked ticket and, dashed, on the
// train tickets of its customer; each customer's tickets fly together out of the file into its group; a green outline
// closes in on a customer that is held; the result's tickets fly down from their groups; lines drop in.
const ENTER_FOR = 0.35, FLY_FOR = 0.35, GATHER_FOR = 0.5, RESULT_FROM = 0.4, RESULT_STEP = 0.15, RESULT_FOR = 0.5;
export const DROP = 8, CLOSE_IN = 8;
const FILE_FROM = 0.3, FILE_EVERY = 0.19;         // the tickets of the file, one at a time
const CUT_FROM = 0.5, CUT_EVERY = 0.24;           // the shuffled tickets, set down one at a time
const LEAK_FROM = 0.5, LEAK_EVERY = 0.7;          // each leaked ticket in turn
const GROUP_FROM = 0.5, GROUP_EVERY = 0.6;        // each customer in shuffled order
const WALK_FROM = 0.6, WALK_EVERY = 0.65;         // each verdict of the walk

// The drawable state at `elapsed` seconds: which tickets are on show in each
// row, which have been marked as leaked or held out, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const count = (kind, from, every, total) => (beatIndex > indexOf(kind) ? total : (beatIndex === indexOf(kind) && local >= from ? Math.min(total, Math.floor((local - from) / every) + 1) : 0));
  const { tickets, shipped, byCustomer } = trace;
  const customerOf = Object.fromEntries(tickets);
  const chip = (id) => ({ id, customer: customerOf[id] });

  const fileShown = count('intro', FILE_FROM, FILE_EVERY, tickets.length);
  // What shipped: the shuffled tickets are set down one at a time, validation first.
  const cutOrder = [...shipped.valid, ...shipped.train];
  const cutShown = count('shipped', CUT_FROM, CUT_EVERY, cutOrder.length);
  const placing = beat.kind === 'shipped' && cutShown > 0 && local < CUT_FROM + cutOrder.length * CUT_EVERY ? cutOrder[cutShown - 1] : null;
  const leakOf = (id) => { const place = shipped.leaked.indexOf(id); return place < 0 ? 0 : state('leak', LEAK_FROM + place * LEAK_EVERY, 0.4); };
  // A train ticket is marked when a leaked validation ticket of the same customer has been marked.
  const sharedOf = (customer) => Math.max(0, ...shipped.leaked.filter((id) => customerOf[id] === customer).map(leakOf));

  const groupsShown = count('groups', GROUP_FROM, GROUP_EVERY, byCustomer.order.length);
  const groups = byCustomer.walk.map((step, place) => ({ ...step, tickets: tickets.filter(([, customer]) => customer === step.customer).map(([id]) => id),
    shown: place < groupsShown, verdict: state('walk', WALK_FROM + place * WALK_EVERY, 0.4) }));

  // Each ticket that moves is set down at the moment its count steps, and flies from where it was.
  const cutFly = (id) => state('shipped', CUT_FROM + cutOrder.indexOf(id) * CUT_EVERY, FLY_FOR);
  groups.forEach((group, place) => { group.gather = state('groups', GROUP_FROM + place * GROUP_EVERY, GATHER_FOR); });
  const groupOf = (id) => byCustomer.walk.findIndex((step) => step.customer === customerOf[id]);
  const resultChip = (id) => ({ ...chip(id), fly: state('result', RESULT_FROM + groupOf(id) * RESULT_STEP, RESULT_FOR) });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, target: trace.target,
    file: tickets.map(([id, customer], place) => ({ id, customer, shown: place < fileShown, placing: id === placing, enter: state('intro', FILE_FROM + place * FILE_EVERY, ENTER_FOR) })),
    shipped: { valid: shipped.valid.map((id, place) => ({ ...chip(id), shown: place < cutShown, leaked: leakOf(id), fly: cutFly(id) })),
      train: shipped.train.map((id, place) => ({ ...chip(id), shown: shipped.valid.length + place < cutShown, shared: sharedOf(customerOf[id]), fly: cutFly(id) })),
      leakedCount: shipped.leaked.length, lineAlpha: state('leak', LEAK_FROM + shipped.leaked.length * LEAK_EVERY, 0.5) },
    groups,
    result: { valid: byCustomer.valid.map(resultChip), train: byCustomer.train.map(resultChip), leakedCount: byCustomer.leaked.length, alpha: state('result', 0.4, 0.6), lineAlpha: state('result', 1.6, 0.5) },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const TINTS = ['#8696b8', '#b78cff', '#5fd4d0', '#d98ec2', '#c9c26a', '#b9a99a'];      // one neutral tint for each customer
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, TRAIN_X = 268;
export const CHIP_W = 44, CHIP_H = 22, PITCH = 49, GROUP_GAP = 10;
export const FILE_Y = 72, SHIPPED_Y = 136, GROUPS_Y = 226, RESULT_Y = 314;
export const COLOR = { ink: INK, line: LINE, green: GREEN, red: RED, amber: AMBER, cell: CELL };

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// One ticket: a box with a stripe in its customer's tint and the customer's name.
function drawChip(ctx, x, y, customer, tint, outline = LINE, alpha = 1, dashed = false) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = CELL;
  ctx.fillRect(x, y, CHIP_W, CHIP_H);
  ctx.fillStyle = tint;
  ctx.fillRect(x, y, 3, CHIP_H);
  ctx.strokeStyle = outline;
  if (dashed) ctx.setLineDash([4, 3]);
  ctx.strokeRect(x + 0.5, y + 0.5, CHIP_W - 1, CHIP_H - 1);
  ctx.setLineDash([]);
  label(ctx, customer, x + 8, y + 15, INK);
  ctx.globalAlpha = 1;
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const order = [...new Set(scene.file.map((ticket) => ticket.customer))];
  const tintOf = (customer) => TINTS[order.indexOf(customer) % TINTS.length];
  label(ctx, 'split train and validation by customer, so that no customer is on both sides', LEFT, 36, INK, 13);

  const fall = (alpha) => DROP * (1 - ease(alpha));
  const fileX = Object.fromEntries(scene.file.map((ticket, place) => [ticket.id, LEFT + place * PITCH]));
  // An outline that closes in on a ticket: drawn wider by CLOSE_IN and narrowing onto the ticket as `p` goes to 1.
  const closeIn = (x, y, p, color, dashed = false) => {
    const out = CLOSE_IN * (1 - ease(p));
    ctx.strokeStyle = color;
    if (dashed) ctx.setLineDash([4, 3]);
    ctx.strokeRect(x + 0.5 - out, y + 0.5 - out, CHIP_W - 1 + 2 * out, CHIP_H - 1 + 2 * out);
    ctx.setLineDash([]);
  };
  label(ctx, `${scene.file.length} tickets in the order they arrived`, LEFT, FILE_Y - 9);
  scene.file.forEach((ticket, place) => { if (ticket.shown) drawChip(ctx, LEFT + place * PITCH, FILE_Y - fall(ticket.enter), ticket.customer, tintOf(ticket.customer), ticket.placing ? INK : LINE); });

  // What shipped sets each shuffled ticket down: it flies from its place in the file to its place on its side.
  const { shipped, result } = scene;
  if (shipped.valid.some((ticket) => ticket.shown)) {
    label(ctx, 'what shipped: validation', LEFT, SHIPPED_Y - 9);
    label(ctx, 'train', TRAIN_X, SHIPPED_Y - 9);
  }
  const landing = [];
  const setDown = (ticket, x, outline, dashed, mark) => {
    if (!ticket.shown) return;
    if (ticket.fly < 1) { landing.push([ticket, x]); return; }
    drawChip(ctx, x, SHIPPED_Y, ticket.customer, tintOf(ticket.customer), mark >= 1 ? outline : LINE, 1, dashed && mark >= 1);
    if (mark > 0 && mark < 1) closeIn(x, SHIPPED_Y, mark, outline, dashed);
  };
  shipped.valid.forEach((ticket, place) => setDown(ticket, LEFT + place * PITCH, RED, false, ticket.leaked));
  shipped.train.forEach((ticket, place) => setDown(ticket, TRAIN_X + place * PITCH, RED, true, ticket.shared));
  for (const [ticket, x] of landing) drawChip(ctx, lerp(fileX[ticket.id], x, ease(ticket.fly)), lerp(FILE_Y, SHIPPED_Y, ease(ticket.fly)), ticket.customer, tintOf(ticket.customer));
  const say = (alpha, text, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y - fall(alpha), color);
    ctx.globalAlpha = 1;
  };
  say(shipped.lineAlpha, `${shipped.leakedCount} of ${shipped.valid.length} validation tickets are from customers that are also in train`, LEFT, SHIPPED_Y + 40, AMBER);

  // Each customer's tickets fly together out of the file into its group; a green outline closes in on one that is held.
  if (scene.groups.some((group) => group.shown)) label(ctx, 'split by customer: the customers in shuffled order, each one whole', LEFT, GROUPS_Y - 9);
  const groupX = {};
  const gathering = [];
  let x = LEFT;
  for (const group of scene.groups) {
    group.tickets.forEach((id, place) => { groupX[id] = x + place * PITCH; });
    if (group.shown) {
      if (group.gather < 1) gathering.push(group);
      else group.tickets.forEach((id) => {
        drawChip(ctx, groupX[id], GROUPS_Y, group.customer, tintOf(group.customer), group.verdict >= 1 && group.fits ? GREEN : LINE);
        if (group.fits && group.verdict > 0 && group.verdict < 1) closeIn(groupX[id], GROUPS_Y, group.verdict, GREEN);
      });
      say(group.verdict, group.fits ? 'held' : 'train', x + 2, GROUPS_Y + 38, group.fits ? GREEN : DIM);
    }
    x += group.tickets.length * PITCH + GROUP_GAP;
  }
  for (const group of gathering) {
    const p = ease(group.gather);
    group.tickets.forEach((id) => drawChip(ctx, lerp(fileX[id], groupX[id], p), lerp(FILE_Y, GROUPS_Y, p), group.customer, tintOf(group.customer)));
  }

  // The result: each ticket flies down from its group to its side.
  if (result.alpha > 0) {
    ctx.globalAlpha = result.alpha;
    label(ctx, 'by customer: validation', LEFT, RESULT_Y - 9 - fall(result.alpha));
    label(ctx, 'train', TRAIN_X, RESULT_Y - 9 - fall(result.alpha));
    ctx.globalAlpha = 1;
  }
  const moving = [];
  const settle = (ticket, x, outline) => {
    if (ticket.fly <= 0) return;
    if (ticket.fly < 1) moving.push([ticket, x]);
    else drawChip(ctx, x, RESULT_Y, ticket.customer, tintOf(ticket.customer), outline);
  };
  result.valid.forEach((ticket, place) => settle(ticket, LEFT + place * PITCH, GREEN));
  result.train.forEach((ticket, place) => settle(ticket, TRAIN_X + place * PITCH, LINE));
  for (const [ticket, x] of moving) drawChip(ctx, lerp(groupX[ticket.id], x, ease(ticket.fly)), lerp(GROUPS_Y, RESULT_Y, ease(ticket.fly)), ticket.customer, tintOf(ticket.customer));
  say(result.lineAlpha, `${result.leakedCount} of ${result.valid.length} validation tickets are from customers that are also in train`, LEFT, RESULT_Y + 40, GREEN);
  const practice = scene.practiceTrace;
  say(scene.practice, `practice: a hash of each name decides its side, so new customers move nobody (this shuffle moves ${practice.movedBySeed.length})`, LEFT, RESULT_Y + 62, AMBER);

  // The key.
  ctx.strokeStyle = RED; ctx.strokeRect(LEFT + 0.5, 422.5, 21, 12);
  ctx.setLineDash([4, 3]); ctx.strokeRect(456.5, 422.5, 21, 12); ctx.setLineDash([]);
  ctx.strokeStyle = GREEN; ctx.strokeRect(LEFT + 0.5, 446.5, 21, 12);
  label(ctx, 'held out, and its customer is also in train', LEFT + 30, 433);
  label(ctx, 'a train ticket of such a customer', 486, 433);
  label(ctx, 'held out with every other ticket of its customer', LEFT + 30, 457);
  label(ctx, 'each box is one ticket, marked with its customer', 486, 457);
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ limits

// refuseInput() and refuse() turn away a file of tickets the figure cannot draw truthfully: the captions would say what
// is not so, or the canvas has no room for it. refuseInput() looks at the file before the splits run on it, and refuse()
// at what the splits give. The lesson's own tickets pass every check, and so do the further inputs.
export const ROW_TO = W - 8;                  // a row of tickets ends here, clear of the edge
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const sameItems = (order, items) => order.length === items.length && [...order].sort().every((item, place) => item === [...items].sort()[place]);

export function refuseInput(data) {
  const why = (text) => { throw new Error(`these tickets cannot be drawn truthfully: ${text}`); };
  const { tickets, share, practice } = data;
  // A customer is written inside each of its boxes, 44 px wide: five letters of 10.5 px, at 0.62 em, end 40.6 px in.
  tickets.forEach((ticket, index) => {
    if (!/^[a-z]{1,5}$/.test(ticket.customer)) why(`ticket ${index} is from ${JSON.stringify(ticket.customer)}: the figure writes each customer inside its box, in one to five small letters`);
  });
  const ids = tickets.map((ticket) => ticket.id).concat(practice.arrived.map((ticket) => ticket.id));
  ids.forEach((id, index) => {
    if (typeof id !== 'string' || !id || ids.indexOf(id) !== index) why(`the id ${JSON.stringify(id)} is not one ticket's own: every ticket, and every one that arrives later, needs an id of its own`);
  });
  // The step of what shipped sets one ticket down every 0.24 s, and the step of groups gathers one customer every 0.6 s.
  if (tickets.length > 16) why(`these are ${tickets.length} tickets: the figure sets down sixteen at most, as many as its step of what shipped has time for`);
  const customers = [...new Set(tickets.map((ticket) => ticket.customer))];
  if (customers.length > 6) why(`these tickets are from ${customers.length} customers: the figure gathers six at most, as many as its step of groups has time for`);
  if (!(typeof share === 'number' && share > 0 && share < 1)) why(`the share ${share} is not a part between 0 and 1`);
  const target = pyRound(share * tickets.length);
  if (target > 4) why(`a share of ${share} of ${tickets.length} tickets holds out ${target}: four fit in validation, before the train column at ${TRAIN_X}`);
  if (target < 3) why(`a share of ${share} of ${tickets.length} tickets holds out ${target}: two that leak would be "All 2", and the figure holds out three or four`);
  if (!sameItems(data.shuffledTickets, ids.slice(0, tickets.length))) why(`the shuffled tickets are not an order of the ${tickets.length} tickets, each once`);
  if (!sameItems(data.shuffledCustomers, customers)) why(`the shuffled customers are not an order of the ${customers.length} customers, each once`);
  if (!practice.arrived.length) why('no tickets arrive later: the practice moves customers when new ones arrive');
  const known = new Set(customers);
  for (const ticket of practice.arrived) if (known.has(ticket.customer)) why(`ticket ${ticket.id} arrives from ${ticket.customer}, who is already in the file: the captions say new customers arrive`);
  const everyone = [...new Set(customers.concat(practice.arrived.map((ticket) => ticket.customer)))];
  if (!sameItems(practice.shuffledCustomers, everyone)) why(`the practice's shuffled customers are not an order of the ${everyone.length} customers, each once`);
  if (!sameItems(Object.keys(practice.numbers), everyone)) why(`the practice numbers ${Object.keys(practice.numbers).length} customers: a hash numbers each of the ${everyone.length} once`);
  for (const name of everyone) {
    const number = practice.numbers[name];
    if (!Number.isInteger(number) || number < 0 || number > 99) why(`customer ${name} has the number ${number}: a hash gives each customer a whole number from 0 to 99`);
  }
}

export function refuse(trace, data) {
  const why = (text) => { throw new Error(`these tickets cannot be drawn truthfully: ${text}`); };
  const { target, tickets, shipped, byCustomer, practice } = trace;
  const customerOf = Object.fromEntries(tickets);
  const customers = new Set(tickets.map(([, customer]) => customer));
  // The captions and the counts under the rows speak in the plural: "2 of those 3 are", "from customers ... kite and moss".
  if (shipped.leaked.length < 2) why(`what shipped holds out ${target} tickets, and only ${shipped.leaked.length} of them leak: the captions count two or more`);
  if (shipped.both.length < 2) why(`the tickets of what shipped that leak are all from ${shipped.both[0]}: the captions name customers on both sides, two or more`);
  const heldOut = new Set(byCustomer.valid.map((id) => customerOf[id]));
  if (byCustomer.valid.length < 2) why(`split by customer, validation holds ${plural(byCustomer.valid.length, 'ticket')}: the captions count two or more`);
  if (customers.size - heldOut.size < 2) why(`split by customer, train holds ${plural(customers.size - heldOut.size, 'customer')}: the captions count the other customers, two or more`);
  // A row of train tickets starts at the train column; the row of groups always fits, since 16 tickets of 6 customers end at 857 px.
  const rowEnd = (count) => TRAIN_X + (count - 1) * PITCH + CHIP_W;
  if (rowEnd(shipped.train.length) > ROW_TO) why(`the ${shipped.train.length} train tickets of what shipped reach ${rowEnd(shipped.train.length)} px: a row ends by ${ROW_TO}`);
  if (rowEnd(byCustomer.train.length) > ROW_TO) why(`split by customer, the ${byCustomer.train.length} train tickets reach ${rowEnd(byCustomer.train.length)} px: a row ends by ${ROW_TO}`);
  if (!practice.movedBySeed.length) why(`with seed ${data.seed} the shuffle moves no customer when the new ones arrive: the captions name those it moves`);
  // A hash decides each customer from its number alone, so the practice never moves anyone (movedByHash is empty by
  // construction), and no caption can be read faster than sixty characters a second under these limits: a test builds
  // the longest captions they allow and measures them.
}
