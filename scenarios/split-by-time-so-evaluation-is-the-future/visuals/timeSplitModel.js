// The lesson's animation, without a DOM: the same split_shipped, split_by_time,
// from_the_past, and never_seen as solution.py (and the practice answer's
// cutoff_for), run on the same tickets (python/fixtures/tickets.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Python's shuffle cannot be made in a
// browser, so the fixture carries the order that the lesson's seed gives.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// After each rest the figure replays two further sets of tickets, and
// buildTrace refuses any tickets it cannot draw truthfully.

import { clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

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

// ------------------------------------------------------------------ limits

// The figure draws any tickets whose steps it can tell truthfully and whose picture fits: the lesson's own and two
// further sets (python/fixtures/alternate-inputs.json), which it replays after each rest. Anything else is refused here,
// with the first limit it breaks, and the Python suite mirrors every limit in the same order.
export const PREFIX = 'these tickets cannot be drawn truthfully: ';
export const FIELDS = ['share', 'seed', 'cutoff', 'tickets', 'shuffled', 'practice'];
export const COUNT = 20;                 // one ticket on every weekday of four weeks: the twentieth tile ends at 889 px, and a twenty-first would start at 906
export const MONDAYS = [5, 10, 15];      // the first tickets of the second, third and fourth weeks: the line of the cutoff stands before one of them
export const RIGHT = 889;                // the right edge of the tiles, where the line of the graded ticket ends: every text ends within it
export const LONGEST_LINE = 136;         // a line of 136 characters, written from 28 px, ends at 884.8, within the right edge of the tiles; one of 137 at 891.1

const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((name) => Object.hasOwn(value, name));
const shown = (value) => JSON.stringify(value) ?? String(value);
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const ID = /^[A-Za-z](?=[A-Za-z0-9]*[0-9])[A-Za-z0-9]{1,2}$/;
const PRACTICE_ID = /^[A-Za-z0-9]+$/;
const TOPIC = /^[a-z]{2,}$/;
const DAY = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// A day written as year, month and day with dashes, as a count of days from 1970-01-01, or null when the text is no
// such day: a date of the calendar that Python's date reads, from the year 1 to 9999.
export function dayCount(day) {
  if (typeof day !== 'string' || !DAY.test(day)) return null;
  const [year, month, date] = day.split('-').map(Number);
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const lengths = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || date < 1 || date > lengths[month - 1]) return null;
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const ofEra = y - era * 400;
  const ofYear = Math.floor((153 * (month > 2 ? month - 3 : month + 9) + 2) / 5) + date - 1;
  return era * 146097 + ofEra * 365 + Math.floor(ofEra / 4) - Math.floor(ofEra / 100) + ofYear - 719468;
}
// The day of the week, Monday first, as Python's weekday gives it: 1970-01-01 was a Thursday.
export const weekdayOf = (count) => (((count + 3) % 7) + 7) % 7;

function refuseInput(data) {
  if (!keyed(data, FIELDS)) cannotDraw(`the input holds exactly ${and(FIELDS)}`);
  const { share, seed, cutoff, tickets, shuffled, practice } = data;
  if (!(typeof share === 'number' && share >= 0 && share <= 1)) cannotDraw(`the share is ${shown(share)}: a number from 0 to 1, the part of the tickets that the shuffle gives to training`);
  if (!(Number.isSafeInteger(seed) && seed >= 0)) cannotDraw(`the seed is ${shown(seed)}: a whole number from 0 to ${Number.MAX_SAFE_INTEGER}, as Python's shuffle takes a whole number and JavaScript holds every whole number up to that one exactly, so the trace records the seed that the shuffle was given`);
  if (!(Array.isArray(tickets) && tickets.length === COUNT)) {
    cannotDraw(`${Array.isArray(tickets) ? `there ${tickets.length === 1 ? 'is' : 'are'} ${plural(tickets.length, 'ticket')}` : `the tickets are ${shown(tickets)}`}: a list of ${COUNT}, one on every weekday of four weeks, as the first step says, and the rows have room for ${COUNT} tiles in four weeks of five: the twentieth ends at 889 px, and a twenty-first would start at 906, past the canvas at 900`);
  }
  const odd = tickets.findIndex((ticket) => !keyed(ticket, ['id', 'day', 'topic']));
  if (odd >= 0) cannotDraw(`ticket ${odd + 1} is ${shown(tickets[odd])}: exactly an id, a day and a topic`);
  const unnamed = tickets.findIndex(({ id }) => !(typeof id === 'string' && ID.test(id)));
  if (unnamed >= 0) {
    cannotDraw(`the id of ticket ${unnamed + 1} is ${shown(tickets[unnamed].id)}: 2 or 3 letters and digits that begin with a letter and hold a digit, so that it reads as an id, and it is written on its tile, 32 px wide, 4 px clear of each side: 3 characters take 18.9 px at 0.6 em of 10.5 px, and 4 would take 25.2`);
  }
  const ids = tickets.map(({ id }) => id);
  const twice = ids.find((id, place) => ids.indexOf(id) !== place);
  if (twice !== undefined) cannotDraw(`the id ${twice} is given twice: once each, as the figure finds every ticket by its id`);
  const undated = tickets.findIndex(({ day }) => dayCount(day) === null);
  if (undated >= 0) cannotDraw(`the day of ticket ${undated + 1} is ${shown(tickets[undated].day)}: a date written as year, month and day with dashes, as the figure reads every day as one number that rises with time`);
  const counts = tickets.map(({ day }) => dayCount(day));
  if (!(weekdayOf(counts[0]) === 0 && counts.every((count, place) => count === counts[0] + 7 * Math.floor(place / 5) + (place % 5)))) {
    cannotDraw(`the days are ${tickets.map(({ day }) => day).join(' ')}, from a ${WEEKDAYS[weekdayOf(counts[0])]}: one on every weekday of four weeks from a Monday, in order of time, as the first step says and the rows set them out a week to a group`);
  }
  const untopical = tickets.findIndex(({ topic }) => !(typeof topic === 'string' && TOPIC.test(topic)));
  if (untopical >= 0) cannotDraw(`the topic of ticket ${untopical + 1} is ${shown(tickets[untopical].topic)}: a word of 2 or more lowercase letters, as the captions name the new topic`);
  if (!MONDAYS.some((place) => cutoff === tickets[place].day)) {
    cannotDraw(`the cutoff is ${shown(cutoff)}: the day of the first ticket of the second, third or fourth week, ${MONDAYS.map((place) => tickets[place].day).join(', ')}, as the line of the cutoff stands in the gap between two weeks and each side has a week at least`);
  }
  if (!(Array.isArray(shuffled) && shuffled.length === COUNT && shuffled.every((id) => typeof id === 'string' && ids.includes(id)) && new Set(shuffled).size === COUNT)) {
    cannotDraw(`the shuffled order is ${shown(shuffled)}: the ids of the ${COUNT} tickets, each once, in the order the shuffle of the seed gives, which the input carries as a browser cannot make Python's shuffle`);
  }
  const first = MONDAYS.find((place) => cutoff === tickets[place].day);
  const cut = pyRound(COUNT * share);
  if (cut !== first) cannotDraw(`a share of ${share} cuts the shuffle after ${plural(cut, 'ticket')}, and the cutoff comes after ${first}: the same, as both splits hold back as many tickets, as the totals say`);
  if (!keyed(practice, ['share', 'run'])) cannotDraw(`the practice is ${shown(practice)}: exactly a share and a run`);
  if (!(Array.isArray(practice.run) && practice.run.length >= 2 && practice.run.every((ticket) => keyed(ticket, ['id', 'day'])))) {
    cannotDraw(`the run of the practice is ${shown(practice.run)}: a list of 2 or more tickets, each exactly an id and a day`);
  }
  const practiceIds = practice.run.map(({ id }) => id);
  if (!(practiceIds.every((id) => typeof id === 'string' && PRACTICE_ID.test(id)) && new Set(practiceIds).size === practiceIds.length)) {
    cannotDraw(`the ids of the practice are ${shown(practiceIds)}: letters and digits, none given twice, as the tickets of a day are taken in order of their ids`);
  }
  const undatedPractice = practice.run.findIndex(({ day }) => dayCount(day) === null);
  if (undatedPractice >= 0) cannotDraw(`the day of practice ticket ${undatedPractice + 1} is ${shown(practice.run[undatedPractice].day)}: a date written as year, month and day with dashes`);
  const part = practice.share;
  if (!(typeof part === 'number' && part >= 0.01 && part <= 0.99 && Math.round(part * 100) / 100 === part)) {
    cannotDraw(`the share of the practice is ${shown(part)}: a number from 0.01 to 0.99 with at most two decimals, as the caption writes it`);
  }
  const place = pyRound(practice.run.length * part);
  if (!(place > 0 && place < practice.run.length)) {
    cannotDraw(`a share of ${part} of ${plural(practice.run.length, 'ticket')} is ${place}, which leaves one side with no ticket: a place inside the run, as the practice finds the day of the ticket at that place`);
  }
  const ordered = [...practice.run].sort(byDayThenId);
  const trained = ordered.findIndex((ticket) => ticket.day === ordered[place].day);
  if (!(trained < place && trained >= 2)) {
    cannotDraw(`the ticket at the place of the share, ${ordered[place].id}, is of ${ordered[place].day}, so training gets ${plural(trained, 'ticket')}: fewer than the share's ${place}, as the caption says that a day is never cut in two, and two or more, as the caption counts them in tickets`);
  }
}

// The labels of the new topic, the line under the shipped row and the line of the totals, which grow with the topic
// and the ids, written by one function each for the drawing and for the limits. The line under the shipped row joins
// the tickets learned from as the captions join them: with commas, and the last with and.
export const newTopicLabelOf = (topic) => `a new topic: ${topic}`;
export const unseenLabelOf = (topic) => `${topic}: not in training`;
export const leakLabelOf = (newTopic) => `${and(newTopic.evaluationAsShipped)} is graded; ${and(newTopic.trainingAsShipped)} were learned from`;
export const totalsLineOf = (shipped, byTime, count) => `both splits hold back ${byTime.evaluation.length} of ${count} tickets: ${shipped.evaluation.join(' ')} as shipped, and ${byTime.evaluation.join(' ')} by time`;

// The steps tell of one new topic that begins in the last week; of a shuffle that holds back only tickets older than
// its newest training ticket, among them the first ticket of the new topic and none of the later ones, of which there
// are two or more, and that trains on every topic it grades; and every text fits within the right edge of the tiles.
function refuseTrace(trace) {
  const { tickets, shipped, byTime, newTopic } = trace;
  if (byTime.neverSeen.length !== 1) {
    cannotDraw(`by time the evaluation set has ${plural(byTime.neverSeen.length, 'topic')} that training has not seen${byTime.neverSeen.length ? `, ${byTime.neverSeen.join(' ')}` : ''}: exactly one, as the captions name the new topic`);
  }
  const { topic } = newTopic;
  const begins = tickets.findIndex((ticket) => ticket.topic === topic);
  if (begins < MONDAYS[2]) cannotDraw(`the new topic, ${topic}, begins with ticket ${begins + 1}, ${tickets[begins].id}, in week ${Math.floor(begins / 5) + 1}: in the last week, as the first step says and its label stands under that week`);
  for (const [label, x] of [[newTopicLabelOf(topic), tileX(MONDAYS[2])], [unseenLabelOf(topic), tileX(byTime.train.length)]]) {
    const end = x + label.length * 0.6 * 10.5;
    if (end > RIGHT) cannotDraw(`the label "${label}" ends at ${end.toFixed(1)} px: within the right edge of the tiles, ${RIGHT} px, where the line of the graded ticket ends`);
  }
  if (shipped.fromThePast !== shipped.evaluation.length) {
    cannotDraw(`as shipped, ${shipped.fromThePast} of ${shipped.evaluation.length} evaluation tickets are older than the newest training ticket: all of them, as the caption says`);
  }
  if (!(newTopic.evaluationAsShipped.length === 1 && newTopic.evaluationAsShipped[0] === newTopic.tickets[0])) {
    cannotDraw(`as shipped, the tickets of the new topic held back for evaluation are ${shown(newTopic.evaluationAsShipped)}: the first of them, ${newTopic.tickets[0]}, alone, as the caption says that it is graded by a router that learned from the later ones`);
  }
  if (newTopic.trainingAsShipped.length < 2) {
    cannotDraw(`as shipped, ${newTopic.trainingAsShipped.length === 1 ? `only one ticket of the new topic, ${newTopic.trainingAsShipped[0]}, is` : 'no ticket of the new topic is'} in training: two or more, as the line says that they were learned from`);
  }
  if (shipped.neverSeen.length > 0) cannotDraw(`as shipped, training has not seen ${and(shipped.neverSeen)}: every topic of the evaluation set, as the line at the foot says`);
  const line = totalsLineOf(shipped, byTime, tickets.length);
  if (line.length > LONGEST_LINE) cannotDraw(`the line of the totals has ${line.length} characters: at most ${LONGEST_LINE}, which written from 28 px end at 884.8, within the right edge of the tiles, ${RIGHT}`);
}

export function buildTrace(data) {
  refuseInput(data);
  const trace = traceOf(data);
  refuseTrace(trace);
  return trace;
}

function traceOf(data) {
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
  const newestDay = (split) => Math.max(...trace.tickets.filter((ticket) => split.train.includes(ticket.id)).map((ticket) => dayNumber(ticket.day)));
  const newestTrainingDay = newestDay(trace.shipped);
  // The place of the newest training ticket of a split: where its check of the past starts.
  const newestPlace = (split) => trace.tickets.findIndex((ticket) => split.train.includes(ticket.id) && dayNumber(ticket.day) === newestDay(split));
  const row = (split, kind, from, each, rankOf = (ticket, place) => place) => trace.tickets.map((ticket, place) => ({
    id: ticket.id,
    side: split.evaluation.includes(ticket.id) ? 'evaluation' : 'train',
    fresh: ticket.topic === trace.newTopic.topic,
    shown: state(kind, from + rankOf(ticket, place) * each, 0.25),
  }));
  // As shipped, the tickets land in the order the shuffle drew them: the training part first, and after a pause at the
  // cut, the tickets held back for evaluation.
  const drawOrder = [...trace.shipped.train, ...trace.shipped.evaluation];
  const drawn = (ticket) => { const rank = drawOrder.indexOf(ticket.id); return rank + (rank >= trace.shipped.train.length ? CUT_PAUSE : 0); };
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, cutoff: trace.cutoff,
    tickets: trace.tickets.map((ticket, place) => ({ ...ticket, fresh: ticket.topic === trace.newTopic.topic, shown: state('intro', 0.4 + place * 0.12, 0.25) })),
    shipped: row(trace.shipped, 'shuffle', 0.5, 0.1, drawn).map((entry, place) => ({ ...entry, past: entry.side === 'evaluation' && dayNumber(trace.tickets[place].day) < newestTrainingDay })),
    byTime: row(trace.byTime, 'cutoff', 1.2, 0.1).map((entry, place) => ({ ...entry, past: entry.side === 'evaluation' && dayNumber(trace.tickets[place].day) < newestDay(trace.byTime) })),
    newest: { shipped: newestPlace(trace.shipped), byTime: newestPlace(trace.byTime) },
    counts: { shipped: trace.shipped, byTime: trace.byTime },
    newTopic: trace.newTopic, practice: trace.practice,
    fresh: state('intro', 3.0, 0.5),
    marked: state('past', 0.5, 1.4),          // how far the check of the past has gone back, from the newest training ticket
    leak: state('past', 2.0, 0.5),
    shippedLine: state('past', 3.0, 0.5),
    line: state('cutoff', 0.3, 0.5),
    checked: state('future', 0.3, 1.2),       // the same check, by time
    unseen: state('future', 1.6, 0.5),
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
export const DROP = 10;      // a tile drops into its row from this far above
export const REACH = 0.12;   // an outline grows while the check goes back this share of its way past the middle of the tile
const CUT_PAUSE = 4;         // in places of the shuffle: the pause before the tickets held back land

// The check of the past runs from the newest training ticket back to the first ticket.
export const checkX = (progress, newest) => lerp(tileX(newest) - 2, tileX(0) - 3, progress);
// How far the check has gone when it passes the middle of the tile at `place`.
export const passOf = (place, newest) => (tileX(newest) - 2 - (tileX(place) + TILE / 2)) / (tileX(newest) - 2 - (tileX(0) - 3));

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// One ticket as a tile: a band on top in the color of its side, and one at the bottom when its topic is the new one.
// The bands grow from the left edge of the tile: `bandWidth` and `freshWidth` are the share of the tile they cover.
function tile(ctx, x, y, entry, alpha, band, bandWidth = 1, freshWidth = 1) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = CELL;
  ctx.fillRect(x, y, TILE, TILE_H);
  if (band && bandWidth > 0) {
    ctx.fillStyle = band;
    ctx.fillRect(x, y, TILE * bandWidth, 4);
  }
  if (entry.fresh && freshWidth > 0) {
    ctx.fillStyle = FRESH;
    ctx.fillRect(x, y + TILE_H - 4, TILE * freshWidth, 4);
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

  // A check of the past: a line runs from the newest training ticket of the split back to the first ticket, and every
  // evaluation ticket it passes is older than that newest training ticket, so an outline grows around it.
  const check = (progress, newest, entries, y) => {
    entries.forEach((entry, place) => {
      if (!entry.past || progress <= 0) return;
      const size = progress >= 1 ? 1 : ease(clamp01((progress - passOf(place, newest)) / REACH));
      const [w, h] = [(TILE + 4) * size, (TILE_H + 4) * size];
      if (w < 4 || h < 4) return;
      ctx.strokeStyle = RED;
      ctx.lineWidth = 2;
      ctx.strokeRect(tileX(place) + TILE / 2 - w / 2, y + TILE_H / 2 - h / 2, w, h);
      ctx.lineWidth = 1;
    });
    if (progress > 0 && progress < 1) {
      ctx.fillStyle = INK;
      ctx.fillRect(checkX(progress, newest) - 1, y - 6, 2, TILE_H + 12);
    }
  };

  // The tickets, a week to a group, with the first day of the week above it. Each drops into the row in order of time.
  say(scene.tickets[0].shown, 'tickets', LEFT, TICKETS_Y + 21, INK);
  scene.tickets.forEach((entry, place) => {
    const y = TICKETS_Y - DROP * (1 - ease(entry.shown));
    if (place % 5 === 0) say(entry.shown, `week of ${entry.day}`, tileX(place), y - 10, DIM);
    tile(ctx, tileX(place), y, { id: entry.id, fresh: entry.fresh && scene.fresh > 0 }, entry.shown, null, 1, ease(scene.fresh));
  });
  say(scene.fresh, newTopicLabelOf(scene.newTopic.topic), tileX(15), TICKETS_Y + TILE_H + 16, FRESH);

  // As shipped: the evaluation tickets have an amber band, and a red outline when they are older than the newest training ticket.
  say(Math.max(...scene.shipped.map((entry) => entry.shown)), 'as shipped', LEFT, SHIPPED_Y + 21, AMBER);
  scene.shipped.forEach((entry, place) => {
    const y = SHIPPED_Y - DROP * (1 - ease(entry.shown));     // in the order the shuffle drew them; the amber band grows as a held-back ticket lands
    tile(ctx, tileX(place), y, entry, entry.shown, entry.side === 'evaluation' ? AMBER : null, ease(entry.shown));
  });
  check(scene.marked, scene.newest.shipped, scene.shipped, SHIPPED_Y);
  say(scene.leak, leakLabelOf(scene.newTopic), tileX(scene.shipped.length - 1) + TILE, SHIPPED_Y + TILE_H + 18, FRESH, 10.5, 'right');

  // By time: a line at the cutoff, training before it and evaluation from it on, with a green band.
  say(scene.line, 'by time', LEFT, TIME_Y + 21, GREEN);
  const first = scene.byTime.findIndex((entry) => entry.side === 'evaluation');
  if (scene.line > 0) {
    const x = tileX(first) - WEEK_GAP / 2 - 1.5;
    ctx.globalAlpha = scene.line;
    ctx.fillStyle = GREEN;
    ctx.fillRect(x, TIME_Y - 10, 2, (TILE_H + 20) * ease(scene.line));   // drawn down from its top
    ctx.globalAlpha = 1;
    say(scene.line, `evaluation starts on ${scene.cutoff}`, x - 8, TIME_Y + TILE_H + 22, GREEN, 10.5, 'right');
  }
  scene.byTime.forEach((entry, place) => tile(ctx, tileX(place), TIME_Y - DROP * (1 - ease(entry.shown)), entry, entry.shown, entry.side === 'evaluation' ? GREEN : null, ease(entry.shown)));
  check(scene.checked, scene.newest.byTime, scene.byTime, TIME_Y);
  say(scene.unseen, unseenLabelOf(scene.newTopic.topic), tileX(first), TIME_Y + TILE_H + 22, FRESH);

  const { shipped, byTime } = scene.counts;
  say(scene.shippedLine, `as shipped, ${shipped.fromThePast} of ${shipped.evaluation.length} evaluation tickets are older than the newest training ticket, and training has seen every topic`, LEFT, 344, RED);
  say(scene.ruleLine, `by time, ${byTime.fromThePast} of ${byTime.evaluation.length} are, and the evaluation set has a topic that training has not seen: ${byTime.neverSeen.join(' ')}`, LEFT, 362, GREEN);
  say(scene.totalsLine, totalsLineOf(shipped, byTime, scene.tickets.length), LEFT, 380, INK);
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
