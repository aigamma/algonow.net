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
  const { tickets, share } = data;
  const side = ({ train, valid }) => ({ train: ids(train), valid: ids(valid), leaked: ids(leaked(train, valid)), both: onBothSides(train, valid) });
  const byCustomer = splitByCustomer(tickets, share, data.shuffledCustomers);
  const later = tickets.concat(data.practice.arrived);
  const hashed = splitByHash(tickets, share, data.practice.numbers);
  const hashedLater = splitByHash(later, share, data.practice.numbers);
  return {
    target: pyRound(share * tickets.length),
    tickets: tickets.map((ticket) => [ticket.id, ticket.customer]),
    shipped: side(splitByRow(tickets, share, data.shuffledTickets)),
    byCustomer: { ...side(byCustomer), order: [...data.shuffledCustomers], walk: byCustomer.walk },
    practice: { valid: [...customersOf(hashed.valid)].sort(), tickets: hashed.valid.length, later: [...customersOf(hashedLater.valid)].sort(),
      movedByHash: moved(sides(hashed), sides(hashedLater)),
      movedBySeed: moved(sides(byCustomer), sides(splitByCustomer(later, share, data.practice.shuffledCustomers))) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets, the split that
// shipped, its leak, the customers in shuffled order, the walk that holds
// some of them out, the result, and the practice variation.
const DURATION = { intro: 3.8, shipped: 4.6, leak: 4.6, groups: 4.4, walk: 5.0, result: 4.4, practice: 4.8 };

const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);

// The walk in words, up to the customer that fills validation: "fig fits, acme and birch do not, cedar fits and fills it".
function walkInWords(walk, target) {
  const last = walk.findIndex((step) => step.held === target);
  const steps = last < 0 ? walk : walk.slice(0, last + 1);
  const runs = [];
  for (const step of steps) {
    const run = runs[runs.length - 1];
    if (run && run.fits === step.fits) run.names.push(step.customer); else runs.push({ fits: step.fits, names: [step.customer] });
  }
  const words = runs.map((run) => `${listed(run.names)} ${run.fits ? (run.names.length === 1 ? 'fits' : 'fit') : (run.names.length === 1 ? 'does not' : 'do not')}`);
  return `${words.join(', ')}${last < 0 ? '' : ' and fills it'}`;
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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);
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

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, target: trace.target,
    file: tickets.map(([id, customer], place) => ({ id, customer, shown: place < fileShown, placing: id === placing })),
    shipped: { valid: shipped.valid.map((id, place) => ({ ...chip(id), shown: place < cutShown, leaked: leakOf(id) })),
      train: shipped.train.map((id, place) => ({ ...chip(id), shown: shipped.valid.length + place < cutShown, shared: sharedOf(customerOf[id]) })),
      leakedCount: shipped.leaked.length, lineAlpha: state('leak', LEAK_FROM + shipped.leaked.length * LEAK_EVERY, 0.5) },
    groups,
    result: { valid: byCustomer.valid.map(chip), train: byCustomer.train.map(chip), leakedCount: byCustomer.leaked.length, alpha: state('result', 0.4, 0.6), lineAlpha: state('result', 1.6, 0.5) },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const TINTS = ['#8696b8', '#b78cff', '#5fd4d0', '#d98ec2', '#c9c26a', '#b9a99a'];      // one neutral tint for each customer
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const LEFT = 28, TRAIN_X = 268;
const CHIP_W = 44, CHIP_H = 22, PITCH = 49, GROUP_GAP = 10;
const FILE_Y = 72, SHIPPED_Y = 136, GROUPS_Y = 226, RESULT_Y = 314;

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

  label(ctx, `${scene.file.length} tickets in the order they arrived`, LEFT, FILE_Y - 9);
  scene.file.forEach((ticket, place) => { if (ticket.shown) drawChip(ctx, LEFT + place * PITCH, FILE_Y, ticket.customer, tintOf(ticket.customer), ticket.placing ? INK : LINE); });

  const { shipped, result } = scene;
  if (shipped.valid.some((ticket) => ticket.shown)) {
    label(ctx, 'what shipped: validation', LEFT, SHIPPED_Y - 9);
    label(ctx, 'train', TRAIN_X, SHIPPED_Y - 9);
  }
  shipped.valid.forEach((ticket, place) => { if (ticket.shown) drawChip(ctx, LEFT + place * PITCH, SHIPPED_Y, ticket.customer, tintOf(ticket.customer), ticket.leaked > 0.5 ? RED : LINE); });
  shipped.train.forEach((ticket, place) => { if (ticket.shown) drawChip(ctx, TRAIN_X + place * PITCH, SHIPPED_Y, ticket.customer, tintOf(ticket.customer), ticket.shared > 0.5 ? RED : LINE, 1, ticket.shared > 0.5); });
  const say = (alpha, text, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color);
    ctx.globalAlpha = 1;
  };
  say(shipped.lineAlpha, `${shipped.leakedCount} of ${shipped.valid.length} validation tickets are from customers that are also in train`, LEFT, SHIPPED_Y + 40, AMBER);

  if (scene.groups.some((group) => group.shown)) label(ctx, 'split by customer: the customers in shuffled order, each one whole', LEFT, GROUPS_Y - 9);
  let x = LEFT;
  for (const group of scene.groups) {
    if (group.shown) {
      const decided = group.verdict > 0.5;
      group.tickets.forEach((id, place) => drawChip(ctx, x + place * PITCH, GROUPS_Y, group.customer, tintOf(group.customer), decided && group.fits ? GREEN : LINE));
      say(group.verdict, group.fits ? 'held' : 'train', x + 2, GROUPS_Y + 38, group.fits ? GREEN : DIM);
    }
    x += group.tickets.length * PITCH + GROUP_GAP;
  }

  if (result.alpha > 0) {
    ctx.globalAlpha = result.alpha;
    label(ctx, 'by customer: validation', LEFT, RESULT_Y - 9);
    label(ctx, 'train', TRAIN_X, RESULT_Y - 9);
    ctx.globalAlpha = 1;
    result.valid.forEach((ticket, place) => drawChip(ctx, LEFT + place * PITCH, RESULT_Y, ticket.customer, tintOf(ticket.customer), GREEN, result.alpha));
    result.train.forEach((ticket, place) => drawChip(ctx, TRAIN_X + place * PITCH, RESULT_Y, ticket.customer, tintOf(ticket.customer), LINE, result.alpha));
  }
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
