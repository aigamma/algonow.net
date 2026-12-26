// The lesson's animation, without a DOM: the same split_shipped, split_by_time,
// from_the_past, and never_seen as solution.py (and the practice answer's
// cutoff_for), run on the same tickets (python/fixtures/tickets.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Python's shuffle cannot be made in a
// browser, so the fixture carries the order that the lesson's seed gives.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// A day written as year, month and day with dashes, as one number that rises with time.
export const dayNumber = (day) => Number(day.split('-').join(''));
const byDayThenId = (one, other) => (dayNumber(one.day) - dayNumber(other.day)) || (one.id < other.id ? -1 : (one.id > other.id ? 1 : 0));

// Python's round: at exactly a half, to the even number.
export function pyRound(value) {
  const floor = Math.floor(value);
  const rest = value - floor;
  if (rest < 0.5) return floor;
  if (rest > 0.5) return floor + 1;
  return floor % 2 === 0 ? floor : floor + 1;
}

// split_shipped, with the shuffle of the seed given as a list of ids.
export function splitShipped(tickets, share, shuffled) {
  const byId = Object.fromEntries(tickets.map((ticket) => [ticket.id, ticket]));
  const order = shuffled.map((id) => byId[id]);
  const cut = pyRound(order.length * share);
  return [order.slice(0, cut), order.slice(cut)];
}

// split_by_time: the tickets from before the day of the cutoff, and the tickets of that day and later.
export function splitByTime(tickets, cutoff) {
  const ordered = [...tickets].sort(byDayThenId);
  const train = ordered.filter((ticket) => dayNumber(ticket.day) < dayNumber(cutoff));
  const evaluation = ordered.filter((ticket) => dayNumber(ticket.day) >= dayNumber(cutoff));
  if (train.length === 0 || evaluation.length === 0) throw new RangeError(`a cutoff of ${cutoff} leaves ${train.length} tickets for training and ${evaluation.length} for evaluation`);
  return [train, evaluation];
}

// from_the_past: how many evaluation tickets are older than the newest training ticket.
export function fromThePast(train, evaluation) {
  if (train.length === 0) return 0;
  const newest = Math.max(...train.map((ticket) => dayNumber(ticket.day)));
  return evaluation.filter((ticket) => dayNumber(ticket.day) < newest).length;
}

// never_seen: the topics of the evaluation tickets that no training ticket has.
export function neverSeen(train, evaluation) {
  const seen = new Set(train.map((ticket) => ticket.topic));
  return [...new Set(evaluation.map((ticket) => ticket.topic).filter((topic) => !seen.has(topic)))].sort();
}

// cutoff_for from the practice answer: the day of the first ticket after the training part.
export function cutoffFor(tickets, share) {
  const ordered = [...tickets].sort(byDayThenId);
  const place = pyRound(ordered.length * share);
  if (!(place > 0 && place < ordered.length)) throw new RangeError(`a share of ${share} of ${ordered.length} tickets leaves one side with no ticket`);
  return ordered[place].day;
}

const idsOf = (tickets) => tickets.map((ticket) => ticket.id);

export function buildTrace(data) {
  const { share, seed, cutoff, tickets, shuffled, practice } = data;
  const [oldTrain, oldEvaluation] = splitShipped(tickets, share, shuffled);
  const [train, evaluation] = splitByTime(tickets, cutoff);
  const practiceCutoff = cutoffFor(practice.run, practice.share);
  const [practiceTrain, practiceEvaluation] = splitByTime(practice.run, practiceCutoff);
  const topic = neverSeen(train, evaluation)[0];
  const inOrder = (side) => [...side].sort(byDayThenId).filter((ticket) => ticket.topic === topic).map((ticket) => ticket.id);
  return {
    tickets: tickets.map((ticket) => ({ id: ticket.id, day: ticket.day, topic: ticket.topic })),
    share, seed, cutoff,
    shipped: { train: idsOf(oldTrain), evaluation: idsOf(oldEvaluation), fromThePast: fromThePast(oldTrain, oldEvaluation), neverSeen: neverSeen(oldTrain, oldEvaluation) },
    byTime: { train: idsOf(train), evaluation: idsOf(evaluation), fromThePast: fromThePast(train, evaluation), neverSeen: neverSeen(train, evaluation) },
    newTopic: { topic, tickets: inOrder(tickets), evaluationAsShipped: inOrder(oldEvaluation), trainingAsShipped: inOrder(oldTrain) },
    practice: { share: practice.share, tickets: practice.run.length, cutoff: practiceCutoff, half: cutoffFor(practice.run, 0.5), train: idsOf(practiceTrain), evaluation: idsOf(practiceEvaluation) },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets, the shuffle that
// shipped, what its evaluation set knows of the past, the cutoff, what the
// evaluation set by time holds, the totals, and the practice variation.
const DURATION = { intro: 4.2, shuffle: 4.6, past: 4.8, cutoff: 4.4, future: 4.6, totals: 4.2, practice: 4.6 };

const and = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { tickets, cutoff, shipped, byTime, newTopic, practice } = trace;
  const held = shipped.evaluation.length;
  const ofTheTopic = byTime.evaluation.filter((id) => newTopic.tickets.includes(id)).length;
  push('intro', `${tickets.length} tickets in order of time, one on every weekday of four weeks. In the last week a new topic begins: ${newTopic.topic}.`);
  push('shuffle', `As shipped, the tickets are shuffled and cut: ${shipped.train.length} for training, and ${and(shipped.evaluation)} for evaluation.`);
  push('past', `All ${shipped.fromThePast} of them are older than the newest training ticket. And ${and(newTopic.evaluationAsShipped)}, the first ${newTopic.topic} ticket, is graded by a router that learned from ${and(newTopic.trainingAsShipped)}.`);
  push('cutoff', `By time, a day is chosen: ${cutoff}. Every ticket from before it is for training, and every ticket of that day and later is for evaluation.`);
  push('future', `Now ${byTime.fromThePast} of ${byTime.evaluation.length} evaluation tickets are from the past, and ${ofTheTopic} of them have a topic that training has not seen: ${and(byTime.neverSeen)}.`);
  push('totals', `Both splits hold back ${held} of ${tickets.length} tickets. Only the split by time asks the router about days it has not seen.`);
  push('practice', `Practice variation: find the day from a share. With ${practice.share} of ${practice.tickets} tickets for training, evaluation starts on ${practice.cutoff}, and training gets ${practice.train.length} tickets: a day is never cut in two.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: which tiles of the three rows are
// on show, which marks, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const newestTrainingDay = Math.max(...trace.tickets.filter((ticket) => trace.shipped.train.includes(ticket.id)).map((ticket) => dayNumber(ticket.day)));
  const row = (split, kind, from, each) => trace.tickets.map((ticket, place) => ({
    id: ticket.id,
    side: split.evaluation.includes(ticket.id) ? 'evaluation' : 'train',
    fresh: ticket.topic === trace.newTopic.topic,
    shown: state(kind, from + place * each, 0.25),
  }));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, cutoff: trace.cutoff,
    tickets: trace.tickets.map((ticket, place) => ({ ...ticket, fresh: ticket.topic === trace.newTopic.topic, shown: state('intro', 0.4 + place * 0.12, 0.25) })),
    shipped: row(trace.shipped, 'shuffle', 0.5, 0.12).map((entry, place) => ({ ...entry, past: entry.side === 'evaluation' && dayNumber(trace.tickets[place].day) < newestTrainingDay })),
    byTime: row(trace.byTime, 'cutoff', 1.2, 0.1),
    counts: { shipped: trace.shipped, byTime: trace.byTime },
    newTopic: trace.newTopic, practice: trace.practice,
    fresh: state('intro', 3.0, 0.5),
    marked: state('past', 0.5, 0.5),
    leak: state('past', 2.0, 0.5),
    shippedLine: state('past', 3.0, 0.5),
    line: state('cutoff', 0.3, 0.5),
    unseen: state('future', 0.6, 0.5),
    ruleLine: state('future', 2.2, 0.5),
    totalsLine: state('totals', 0.5, 0.5),
    practiceLine: state('practice', 0.5, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', CELL = '#151c2b';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', FRESH = '#b78cff';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, X0 = 150, STEP = 35, TILE = 32, WEEK_GAP = 14, TICKETS_Y = 84, SHIPPED_Y = 170, TIME_Y = 252, TILE_H = 34;

export const tileX = (place) => X0 + place * STEP + Math.floor(place / 5) * WEEK_GAP;

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// One ticket as a tile: a band on top in the color of its side, and one at the bottom when its topic is the new one.
function tile(ctx, x, y, entry, alpha, band) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = CELL;
  ctx.fillRect(x, y, TILE, TILE_H);
  if (band) {
    ctx.fillStyle = band;
    ctx.fillRect(x, y, TILE, 4);
  }
  if (entry.fresh) {
    ctx.fillStyle = FRESH;
    ctx.fillRect(x, y + TILE_H - 4, TILE, 4);
  }
  label(ctx, entry.id, x + TILE / 2, y + 21, band || entry.side === undefined ? INK : DIM, 10.5, 'center');
  ctx.globalAlpha = 1;
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  label(ctx, 'tickets in order of time, and which of them are held back to grade the router', LEFT, 30, INK, 13);

  // The tickets, a week to a group, with the first day of the week above it.
  say(scene.tickets[0].shown, 'tickets', LEFT, TICKETS_Y + 21, INK);
  scene.tickets.forEach((entry, place) => {
    if (place % 5 === 0) say(entry.shown, `week of ${entry.day}`, tileX(place), TICKETS_Y - 10, DIM);
    tile(ctx, tileX(place), TICKETS_Y, { id: entry.id, fresh: entry.fresh && scene.fresh > 0 }, entry.shown, null);
  });
  say(scene.fresh, `a new topic: ${scene.newTopic.topic}`, tileX(15), TICKETS_Y + TILE_H + 16, FRESH);

  // As shipped: the evaluation tickets have an amber band, and a red outline when they are older than the newest training ticket.
  say(scene.shipped[0].shown, 'as shipped', LEFT, SHIPPED_Y + 21, AMBER);
  scene.shipped.forEach((entry, place) => {
    const x = tileX(place);
    tile(ctx, x, SHIPPED_Y, entry, entry.shown, entry.side === 'evaluation' ? AMBER : null);
    if (entry.past && scene.marked > 0) {
      ctx.globalAlpha = scene.marked;
      ctx.strokeStyle = RED;
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 2, SHIPPED_Y - 2, TILE + 4, TILE_H + 4);
      ctx.lineWidth = 1;
      ctx.globalAlpha = 1;
    }
  });
  say(scene.leak, `${scene.newTopic.evaluationAsShipped.join(' ')} is graded; ${scene.newTopic.trainingAsShipped.join(' and ')} were learned from`, tileX(scene.shipped.length - 1) + TILE, SHIPPED_Y + TILE_H + 18, FRESH, 10.5, 'right');

  // By time: a line at the cutoff, training before it and evaluation from it on, with a green band.
  say(scene.line, 'by time', LEFT, TIME_Y + 21, GREEN);
  const first = scene.byTime.findIndex((entry) => entry.side === 'evaluation');
  if (scene.line > 0) {
    const x = tileX(first) - WEEK_GAP / 2 - 1.5;
    ctx.globalAlpha = scene.line;
    ctx.fillStyle = GREEN;
    ctx.fillRect(x, TIME_Y - 10, 2, TILE_H + 20);
    ctx.globalAlpha = 1;
    say(scene.line, `evaluation starts on ${scene.cutoff}`, x - 8, TIME_Y + TILE_H + 22, GREEN, 10.5, 'right');
  }
  scene.byTime.forEach((entry, place) => tile(ctx, tileX(place), TIME_Y, entry, entry.shown, entry.side === 'evaluation' ? GREEN : null));
  say(scene.unseen, `${scene.newTopic.topic}: not in training`, tileX(first), TIME_Y + TILE_H + 22, FRESH);

  const { shipped, byTime } = scene.counts;
  say(scene.shippedLine, `as shipped, ${shipped.fromThePast} of ${shipped.evaluation.length} evaluation tickets are older than the newest training ticket, and training has seen every topic`, LEFT, 344, RED);
  say(scene.ruleLine, `by time, ${byTime.fromThePast} of ${byTime.evaluation.length} are, and the evaluation set has a topic that training has not seen: ${byTime.neverSeen.join(' ')}`, LEFT, 362, GREEN);
  say(scene.totalsLine, `both splits hold back ${byTime.evaluation.length} of ${scene.tickets.length} tickets: ${shipped.evaluation.join(' ')} as shipped, and ${byTime.evaluation.join(' ')} by time`, LEFT, 380, INK);
  say(scene.practiceLine, `practice: with a share of ${scene.practice.share} of ${scene.practice.tickets} tickets, evaluation starts on ${scene.practice.cutoff}, and training has ${scene.practice.train.length} tickets`, LEFT, 398, AMBER);

  // The key.
  let x = LEFT;
  for (const [color, text, width] of [[AMBER, 'evaluation, as shipped', 196], [GREEN, 'evaluation, by time', 176], [FRESH, 'the new topic', 132]]) {
    ctx.fillStyle = color;
    ctx.fillRect(x, 440, 22, 4);
    label(ctx, text, x + 30, 446);
    x += width;
  }
  ctx.strokeStyle = RED; ctx.lineWidth = 2; ctx.strokeRect(x + 1, 435, 21, 14); ctx.lineWidth = 1;
  label(ctx, 'older than the newest training ticket', x + 32, 446);
  ctx.globalAlpha = 1;
}
