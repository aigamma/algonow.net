// The lesson's animation, without a DOM: the same softmax, teacher,
// as_shipped, by_the_rule, and top as solution.py (and both versions of
// place_shares of the practice variation), run on the same eight tickets
// (python/fixtures/tickets.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// softmax: scores into shares that add up to 1. The largest score is taken off before exp.
export function softmax(scores) {
  const highest = Math.max(...scores);
  const exps = scores.map((score) => Math.exp(score - highest));
  const whole = exps.reduce((sum, value) => sum + value, 0);
  return exps.map((value) => value / whole);
}

// teacher: a stand-in for the teacher model. A share for each place of the given order; it leans to each label as
// given, and it adds `first` to whatever stands first.
export const teacher = (leans, order, labels, first) => softmax(order.map((label, place) => leans[labels.indexOf(label)] + (place === 0 ? first : 0)));

// The labels turned: from a place to the end, and then the labels before that place.
export const turned = (labels, shift) => [...labels.slice(shift), ...labels.slice(0, shift)];

// as_shipped: one ask, with the labels always in the same order. The shares in the order of the labels.
export const asShipped = (leans, labels, first) => teacher(leans, labels, labels, first);

// by_the_rule: one ask for every rotation; every share goes back to the label that stood at its place, and the
// shares of a label are averaged.
export function byTheRule(leans, labels, first) {
  const totals = labels.map(() => 0);
  labels.forEach((_, shift) => {
    const order = turned(labels, shift);
    teacher(leans, order, labels, first).forEach((share, place) => { totals[labels.indexOf(order[place])] += share; });
  });
  return totals.map((total) => total / labels.length);
}

// top: the label with the largest share; of two equal ones, the one that comes first.
export const top = (shares, labels) => labels[shares.reduce((best, share, place) => (share > shares[best] ? place : best), 0)];

// place_shares of the practice answer: the mean share of each place when every ticket is asked in every rotation;
// and as the practice file shipped: every ticket asked once, in the fixed order.
export function placeShares(tickets, labels, first) {
  const totals = labels.map(() => 0);
  for (const [, , leans] of tickets) labels.forEach((_, shift) => teacher(leans, turned(labels, shift), labels, first).forEach((share, place) => { totals[place] += share; }));
  return totals.map((total) => total / (tickets.length * labels.length));
}
export function placeSharesFixed(tickets, labels, first) {
  const totals = labels.map(() => 0);
  for (const [, , leans] of tickets) teacher(leans, labels, labels, first).forEach((share, place) => { totals[place] += share; });
  return totals.map((total) => total / tickets.length);
}

const six = (value) => Math.round(value * 1e6) / 1e6;

export function buildTrace(data) {
  const { labels, first } = data;
  const tickets = data.tickets.map(([name, gold, leans]) => {
    const shipped = asShipped(leans, labels, first), ruled = byTheRule(leans, labels, first);
    return { name, gold, leans, asks: labels.map((_, shift) => ({ order: turned(labels, shift), shares: teacher(leans, turned(labels, shift), labels, first).map(six) })),
      shipped: shipped.map(six), ruled: ruled.map(six), shippedTop: top(shipped, labels), ruledTop: top(ruled, labels) };
  });
  return { labels, first, tickets,
    right: { shipped: tickets.filter((row) => row.shippedTop === row.gold).length, ruled: tickets.filter((row) => row.ruledTop === row.gold).length },
    firstShare: { shipped: six(data.tickets.reduce((sum, [, , leans]) => sum + asShipped(leans, labels, first)[0], 0) / tickets.length), ruled: six(data.tickets.reduce((sum, [, , leans]) => sum + byTheRule(leans, labels, first)[0], 0) / tickets.length) },
    practice: { places: placeShares(data.tickets, labels, first).map(six), fixed: placeSharesFixed(data.tickets, labels, first).map(six), flat: placeShares(data.tickets, labels, 0).map(six) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. One ask in the fixed order,
// what shipped made of it, the other rotations, the shares back at their
// labels, all the tickets, why it works, and the practice variation.
const DURATION = { start: 4.4, shipped: 4.6, turn: 4.4, back: 4.2, all: 4.2, cancel: 4.0, practice: 4.4 };
export const two = (value) => value.toFixed(2);
export const listed = (names) => (names.length === 1 ? names[0] : (names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`));
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const PLACES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
// The ticket that the picture follows: the first one whose top label as shipped is not its gold label.
export const featured = (trace) => trace.tickets.find((row) => row.shippedTop !== row.gold) || trace.tickets[0];

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { labels, tickets, right, firstShare, practice } = trace;
  const row = featured(trace);
  const count = tickets.length, asks = labels.length;
  const goldShare = row.shipped[labels.indexOf(row.gold)];
  push('start', `The teacher is shown the labels in the fixed order, ${listed(labels)}, and gives each a share. It leans ${trace.first > 0 ? 'a little to whatever stands first' : 'to no place'}. For ticket ${row.name}, which is about ${row.gold}, ${row.gold === labels[0] ? `${labels[0]} gets ${two(row.shipped[0])}` : `${labels[0]} gets ${two(row.shipped[0])} and ${row.gold} ${two(goldShare)}`}.`);
  push('shipped', `As shipped, that one ask is the soft label. Over the ${several(count, 'ticket', 'tickets')} the top label is the gold label for ${right.shipped}, and ${labels[0]} is the top label of ${tickets.filter((one) => one.shippedTop === labels[0]).length}, where ${tickets.filter((one) => one.gold === labels[0]).length} are about ${labels[0]}.`);
  push('turn', `The rule asks once for every rotation of the labels. In each ask another label stands first${trace.first > 0 ? ' and gets the extra' : ''}: ${listed(row.asks.map((ask) => `${ask.order[0]} ${two(ask.shares[0])}`))}.`);
  push('back', `Every share goes back to the label that stood at its place, and the ${asks} shares of a label are averaged. For ${row.name}: ${listed(labels.map((label, place) => `${label} ${two(row.ruled[place])}`))}. The top label is ${row.ruledTop}.`);
  push('all', `With the rule the top label is the gold label for ${right.ruled} of ${several(count, 'ticket', 'tickets')}, and ${labels[0]} gets ${two(firstShare.ruled)} of all shares, where it got ${two(firstShare.shipped)}. The price is ${asks} asks for a ticket.`);
  push('cancel', `Why it works: in the ${asks} asks every label stands first exactly once. What the first place adds, each label gets once, so it no longer decides between them.`);
  push('practice', `Practice variation: measure the lean before paying for it. Over every rotation the first place gets ${two(practice.places[0])} of the shares, where no lean would give every place ${two(1 / asks)}. Asked once in the fixed order, the places are mixed up with the labels.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how much of each part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const count = trace.tickets.length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The first ask: the labels at their places, and then the bars of their shares.
    grid: state('start', 0.3, 0.5),
    firstBars: state('start', 1.0, 1.2),
    // What shipped: a frame around that one ask, its shares at the labels, and its top label for every ticket.
    shippedFrame: state('shipped', 0.3, 0.5),
    shippedBars: state('shipped', 0.8, 1.0),
    shippedRow: Math.ceil(state('shipped', 2.0, 1.4) * count),
    shippedLine: state('shipped', 3.8, 0.5),
    // The other rotations, one ask after another.
    turns: Math.ceil(state('turn', 0.4, 2.7) * (trace.labels.length - 1)),
    // The shares back at their labels, and the top label of the rule.
    ruleBars: state('back', 0.5, 1.4),
    ruleTop: state('back', 2.4, 0.5),
    // The top label of the rule for every ticket.
    ruleRow: Math.ceil(state('all', 0.4, 1.6) * count),
    ruleLine: state('all', 2.6, 0.5),
    // The first place of every ask, framed: each label stands there once.
    column: state('cancel', 0.5, 0.6),
    // The practice variation: the share of each place.
    practiceBars: state('practice', 0.5, 1.2),
    practiceLine: state('practice', 2.4, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// On the left a grid for one ticket: a row for an ask and a column for a place. On the right the shares of that
// ticket at their labels, as shipped and with the rule. Under both a table of all the tickets, and the places of
// the practice variation.
export const X_NOTE = 28, GRID = { left: 36, top: 100, row: 34, column: 108, bar: 96, head: 90, title: 72 };
export const SHARES = { left: 500, bars: 572, wide: 240, top: 100, row: 34, title: 72 };
export const TABLE = { first: 150, step: 78, head: 262, gold: 282, shipped: 300, ruled: 318, total: 790 }, PLACE = { y: 350, first: 300, step: 140, wide: 120 };

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function frame(ctx, x, y, wide, high, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, wide, high);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { labels, tickets, right, firstShare, practice } = trace;
  const row = featured(trace);
  const asks = labels.length;
  label_(ctx, 'a teacher that picks from a list: does the order of the list decide?', X_NOTE, 30, INK, 13);
  label_(ctx, 'a bar is the share that the teacher gives to an option; whatever stands first gets a little extra', X_NOTE, 50, DIM);

  // The grid: a row for every ask of the ticket, a column for every place, and in each box the label that stands
  // there with its share.
  if (scene.grid > 0) {
    say(scene.grid, `ticket ${row.name}, about ${row.gold}: a row is an ask, a column is a place`, GRID.left, GRID.title, DIM);
    labels.forEach((_, place) => say(scene.grid, `${PLACES[place]}${place === 0 ? ' place' : ''}`, GRID.left + place * GRID.column, GRID.head, DIM));
  }
  row.asks.forEach((ask, turn) => {
    const shown = turn === 0 ? scene.grid : (turn <= scene.turns ? 1 : 0);
    if (shown <= 0) return;
    const grown = turn === 0 ? scene.firstBars : 1;
    ask.order.forEach((label, place) => {
      const x = GRID.left + place * GRID.column, y = GRID.top + turn * GRID.row;
      say(shown, grown >= 1 ? `${label} ${two(ask.shares[place])}` : label, x, y + 11, place === 0 ? INK : DIM);
      ctx.globalAlpha = shown;
      bar(x, y + 16, GRID.bar, 6, TRACK);
      bar(x, y + 16, ask.shares[place] * GRID.bar * grown, 6, place === 0 ? INK : DIM);
      ctx.globalAlpha = 1;
    });
  });
  if (scene.shippedFrame > 0) {
    ctx.globalAlpha = scene.shippedFrame;
    frame(ctx, GRID.left - 6, GRID.top - 3, asks * GRID.column, GRID.row - 4, RED);
    ctx.globalAlpha = 1;
  }
  if (scene.column > 0) {
    ctx.globalAlpha = scene.column;
    frame(ctx, GRID.left - 9, GRID.top - 6, GRID.column - 2, asks * GRID.row + 2, GREEN);
    ctx.globalAlpha = 1;
  }

  // The shares of the ticket at their labels: as shipped in red, with the rule in green.
  if (scene.shippedBars > 0 || scene.ruleBars > 0) label_(ctx, `the shares of ${row.name}, back at their labels`, SHARES.left, SHARES.title, DIM);
  labels.forEach((label, place) => {
    const y = SHARES.top + place * SHARES.row;
    if (scene.shippedBars > 0) {
      label_(ctx, label, SHARES.left, y + 15, INK);
      bar(SHARES.bars, y + 4, row.shipped[place] * SHARES.wide * scene.shippedBars, 6, RED);
      say(scene.shippedBars >= 1 ? 1 : 0, `${two(row.shipped[place])}${label === row.shippedTop ? ' top' : ''}`, SHARES.bars + row.shipped[place] * SHARES.wide + 6, y + 11, RED);
    }
    if (scene.ruleBars > 0) {
      bar(SHARES.bars, y + 15, row.ruled[place] * SHARES.wide * scene.ruleBars, 6, GREEN);
      say(scene.ruleBars >= 1 ? 1 : 0, `${two(row.ruled[place])}${scene.ruleTop > 0 && label === row.ruledTop ? ' top' : ''}`, SHARES.bars + row.ruled[place] * SHARES.wide + 6, y + 22, GREEN);
    }
  });

  // All the tickets: the gold label, the top label as shipped, and the top label of the rule.
  if (scene.shippedRow > 0) {
    label_(ctx, 'ticket', X_NOTE, TABLE.head, DIM);
    label_(ctx, 'gold label', X_NOTE, TABLE.gold, DIM);
    label_(ctx, 'as shipped', X_NOTE, TABLE.shipped, RED);
  }
  if (scene.ruleRow > 0) label_(ctx, 'the rule', X_NOTE, TABLE.ruled, GREEN);
  tickets.forEach((one, place) => {
    const x = TABLE.first + place * TABLE.step;
    if (place < scene.shippedRow) {
      label_(ctx, one.name, x, TABLE.head, one.name === row.name ? INK : DIM);
      label_(ctx, one.gold, x, TABLE.gold, DIM);
      label_(ctx, one.shippedTop, x, TABLE.shipped, one.shippedTop === one.gold ? DIM : RED);
    }
    if (place < scene.ruleRow) label_(ctx, one.ruledTop, x, TABLE.ruled, one.ruledTop === one.gold ? GREEN : INK);
  });
  say(scene.shippedRow >= tickets.length ? 1 : 0, `${right.shipped} of ${tickets.length}`, TABLE.total, TABLE.shipped, RED);
  say(scene.ruleRow >= tickets.length ? 1 : 0, `${right.ruled} of ${tickets.length}`, TABLE.total, TABLE.ruled, GREEN);

  // The practice variation: the mean share of each place, over every rotation, against the share without a lean.
  if (scene.practiceBars > 0) {
    say(scene.practiceBars, 'practice: the share of each place', X_NOTE, PLACE.y, AMBER);
    practice.places.forEach((share, place) => {
      const x = PLACE.first + place * PLACE.step;
      say(scene.practiceBars >= 1 ? 1 : 0, `${PLACES[place]} ${two(share)}`, x, PLACE.y, AMBER);
      bar(x, PLACE.y + 6, PLACE.wide, 5, TRACK);
      bar(x, PLACE.y + 6, share * PLACE.wide * scene.practiceBars, 5, AMBER);
      bar(x + PLACE.wide / asks - 1, PLACE.y + 3, 2, 11, INK);
    });
  }

  say(scene.shippedLine, `as shipped: ${right.shipped} of ${tickets.length} top labels are right; ${labels[0]}, always first, gets ${two(firstShare.shipped)} of all shares`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${right.ruled} of ${tickets.length} top labels are right; ${labels[0]} gets ${two(firstShare.ruled)} of all shares; ${asks} asks for a ticket`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: over every rotation the first place gets ${two(practice.places[0])} of the shares, where no lean would give ${two(1 / asks)}`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 444, 18, 6, DIM);
  label_(ctx, 'the share of an option', 54, 451);
  bar(226, 444, 18, 6, RED);
  label_(ctx, 'as shipped: one ask', 251, 451);
  bar(402, 444, 18, 6, GREEN);
  label_(ctx, 'the rule: the mean of every rotation', 427, 451);
  bar(696, 444, 18, 6, AMBER);
  label_(ctx, 'practice: a place', 721, 451);
}
