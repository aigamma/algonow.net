// The lesson's animation, without a DOM: the same score, trained, misread,
// and mixed as solution.py (and both versions of mixed, with tuned, of the
// practice variation), run on the same old and new tickets
// (python/fixtures/tickets.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.

import { ease, ramp, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// The words of a text, as split without an argument gives them in Python: what stands between the characters that
// Python holds to be blanks, which are not in every case those of JavaScript, without what is empty.
export const wordsOf = (text) => text.split(/[\t-\r\x1c-\x1f \x85\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/).filter((word) => word !== '');
// The whole quotient and the remainder, as // and % give them in Python: by nothing they are an error, and the
// remainder by a number over 0 is never under 0.
export const whole = (count, by) => { if (by === 0) throw named('ZeroDivisionError', 'integer division or modulo by zero'); return Math.floor(count / by); };
export const rest = (count, by) => { if (by === 0) throw named('ZeroDivisionError', 'integer modulo by zero'); return ((count % by) + by) % by; };
// score: how much a model of words holds a ticket to be about billing: the sum of the weights of its words, and of
// the weight that every ticket has, which is kept under the empty word. The weights are a Map, so that a word
// with the name of something that every object has is a word like any other.
export function score(weights, text) {
  let total = weights.get('') ?? 0;
  for (const word of wordsOf(text)) total += weights.get(word) ?? 0;
  return total;
}
// trained: a copy of the weights after training on the examples, in their order, for a number of rounds.
export function trained(weights, examples, rounds, rate) {
  const after = new Map(weights);
  for (let round = 0; round < rounds; round += 1) {
    for (const [text, label] of examples) {
      const off = label - 1 / (1 + Math.exp(-score(after, text)));
      for (const word of ['', ...wordsOf(text)]) after.set(word, (after.get(word) ?? 0) + rate * off);
    }
  }
  return after;
}
// misread: the tickets that the model puts on the wrong side.
export const misread = (weights, examples) => examples.filter(([text, label]) => (score(weights, text) > 0) !== (label === 1)).map(([text]) => text);
// mixed: the new examples, with one old example after every so many of them. The old ones are taken in turn, from
// the one at start, and after the last comes the first again. A step of nothing, and an old example asked of an
// empty list, are a division by zero, as in Python.
export function mixed(fresh, old, every, start = 0) {
  const examples = [];
  fresh.forEach((example, index) => {
    examples.push(example);
    if (rest(index + 1, every) === 0) examples.push(old[rest(start + whole(index + 1, every) - 1, old.length)]);
  });
  return examples;
}
// tuned, of the practice variation: training with a new mix for every round. As the file ships, every round mixes
// in the same old examples; in the answer each round takes up the old examples where the last one stopped.
export function tuned(weights, fresh, old, rounds, rate, every, how) {
  const taken = whole(fresh.length, every);
  let after = weights;
  for (let round = 0; round < rounds; round += 1) after = trained(after, mixed(fresh, old, every, how === 'shipped' ? 0 : round * taken), 1, rate);
  return after;
}
// Whether two examples are the same ticket, and the place of an example in a list, as Python's index finds it.
const same = (one, other) => one[0] === other[0] && one[1] === other[1];
export const placeIn = (examples, example) => examples.findIndex((other) => same(example, other));
// numbers: which old tickets are among some examples: their numbers, from 1, in the order in which they come.
export const numbers = (examples, old) => examples.map((example) => placeIn(old, example)).filter((place) => place >= 0).map((place) => place + 1);
// A number kept to nine digits.
export const nine = (value) => Number(value.toPrecision(9));

export function buildTrace(data) {
  const { old, rounds, rate, every, word } = data;
  const fresh = data.new;
  // The picture has room for six old tickets and six new ones, and a ticket is about billing, 1, or shipping, 0.
  if (old.length === 0 || old.length > ROWS.room) throw named('ValueError', `one to ${ROWS.room} old tickets`);
  if (fresh.length === 0 || fresh.length > ROWS.room) throw named('ValueError', `one to ${ROWS.room} new tickets`);
  if ([...old, ...fresh].some(([text, label]) => label !== 0 && label !== 1)) throw named('ValueError', 'a ticket is about billing, 1, or about shipping, 0');
  if (fresh.some((example) => placeIn(old, example) >= 0)) throw named('ValueError', 'a ticket is old or new, not both');
  if (!Number.isInteger(every) || every < 1 || every > fresh.length) throw named('ValueError', 'an old ticket comes after every one, two or more new ones, and no more than there are');
  if (!Number.isInteger(rounds) || rounds < 0) throw named('ValueError', 'a model is trained for a whole number of rounds');
  const told = (name, weights, examples) => ({ name, scores: [...old, ...fresh].map(([text]) => nine(score(weights, text))), old: misread(weights, old), new: misread(weights, fresh), weight: nine(weights.get(word) ?? 0), examples });
  const before = trained(new Map(), old, rounds, rate);
  // The picture tells of a model that forgets, so the first model has to read what it was trained on.
  if (misread(before, old).length > 0) throw named('ValueError', 'the first model has to read every old ticket');
  const mix = mixed(fresh, old, every);
  // The lines of the practice variation have room for twelve old tickets, and for twelve of their numbers.
  const practice = data.practice;
  if (practice.old.length > 2 * ROWS.room) throw named('ValueError', `the practice variation has room for ${2 * ROWS.room} old tickets`);
  if (!Number.isInteger(practice.every) || practice.every < 1 || practice.every > practice.new.length) throw named('ValueError', 'in the practice variation, too, an old ticket comes after every one, two or more new ones, and no more than there are');
  const taken = whole(practice.new.length, practice.every);
  if (!Number.isInteger(practice.shown) || practice.shown < 1 || practice.shown * taken > 2 * ROWS.room) throw named('ValueError', `the practice variation shows one round or more, and ${2 * ROWS.room} numbers of old tickets at most`);
  const big = trained(new Map(), practice.old, practice.rounds, practice.rate);
  const one = (how) => {
    const model = tuned(big, practice.new, practice.old, practice.rounds, practice.rate, practice.every, how);
    return { rounds: Array.from({ length: practice.shown }, (unused, round) => numbers(mixed(practice.new, practice.old, practice.every, how === 'shipped' ? 0 : round * taken), practice.old)), old: misread(model, practice.old), new: misread(model, practice.new) };
  };
  return { old, new: fresh, rounds, rate, every, word,
    models: [told('before', before, old.length), told('alone', trained(before, fresh, rounds, rate), fresh.length), told('mixed', trained(before, mix, rounds, rate), mix.length)],
    mix: mix.map((example) => (placeIn(old, example) >= 0 ? ['old', placeIn(old, example)] : ['new', placeIn(fresh, example)])),
    practice: { old: practice.old.length, new: practice.new.length, trained: practice.rounds, shipped: one('shipped'), answer: one('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The tickets, the model that was trained on the old ones, what
// shipped, what it lost, the mix, the model of the rule, and the practice variation.
const DURATION = { tickets: 4.2, before: 4.2, shipped: 4.4, lost: 4.4, mix: 4.2, rule: 4.4, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// A number with two decimals and its sign, as the Python output writes a weight.
export const signed = (value) => `${value < 0 ? '-' : '+'}${Math.abs(value).toFixed(2)}`;
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// How many tickets of a list a model reads rightly, from the texts that it misreads.
export const right = (examples, wrong) => examples.length - wrong.length;
// How many tickets of a kind have the word.
export const withWord = (examples, word, label) => examples.filter(([text, kind]) => kind === label && wordsOf(text).includes(word)).length;
// What a model misreads of the old tickets, in words.
export const lost = (wrong) => (wrong.length === 0 ? 'no old ticket' : joined(wrong));
// Where a weight went, in the two decimals that the picture writes: a weight that is written the same way before and after stayed.
export const moved = (before, after) => (signed(before) === signed(after) ? `stayed at ${signed(before)}` : `went from ${signed(before)} to ${signed(after)}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { old, word, practice } = trace;
  const fresh = trace.new;
  const [before, alone, both] = trace.models;
  const count = (model) => `${right(old, model.old)} of ${several(old.length, 'old ticket', 'old tickets')} and ${right(fresh, model.new)} of ${several(fresh.length, 'new one', 'new ones')}`;
  push('tickets', `Orbit has ${several(old.length, 'old ticket', 'old tickets')} and ${several(fresh.length, 'ticket', 'tickets')} of a new product, each about billing or about shipping. The word ${word} stands in ${withWord(old, word, 1)} of the old tickets about billing and in ${
    withWord(old, word, 0)} about shipping; in the new tickets it stands in ${withWord(fresh, word, 1)} about billing and in ${withWord(fresh, word, 0)} about shipping.`);
  push('before', `A model of words is trained on the old tickets. A bar is the score that it gives a ticket: to the right of the line the ticket is read as billing, to the left as shipping. This model reads ${count(before)} rightly.`);
  push('shipped', `What shipped trained that model further on the new tickets alone: ${several(trace.rounds, 'round', 'rounds')} of ${several(alone.examples, 'example', 'examples')}. It now reads ${right(fresh, alone.new)} of the ${several(fresh.length, 'new ticket', 'new tickets')} rightly.`);
  push('lost', `${alone.old.length === 0 ? 'Here it still reads every old ticket.' : `But it has forgotten: it misreads ${joined(alone.old)}.`} The weight of the word ${word} ${moved(before.weight, alone.weight)}.`);
  push('mix', `The rule mixes old tickets into the new set: after every ${several(trace.every, 'new ticket', 'new tickets')} comes one old ticket, and the old ones are taken in turn. A round has ${both.examples} examples, not ${alone.examples}.`);
  push('rule', `Trained on the mix, the model reads ${count(both)} rightly${both.old.length === 0 ? '' : `: it misreads ${joined(both.old)}`}. The weight of ${word} is ${signed(both.weight)}.`);
  const first = practice.shipped.rounds[0];
  push('practice', `Practice variation: with ${several(practice.old, 'old ticket', 'old tickets')}, every round as shipped mixes in the same ${first.length === 1 ? 'one' : 'ones'}, ${joined(first.map(String))}, and the model misreads ${lost(practice.shipped.old)}. Taken in turn from round to round, it misreads ${
    lost(practice.answer.old)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// Each part comes into its place: a row or a text rises DROP px into it as it fades in, a bar grows from the line of
// its column, a box of a round drops into place, a line grows down from its top, and a ring closes on what a step
// points at from CLOSE_IN px out, then fades. Every part is in its place, and every ring gone, before its step ends,
// so that each step ends on the picture at rest.
// The distances and the times of the rings are the ones that every figure shares (src/viz/lessonMotion.js).
export { DROP, CLOSE_IN } from '../../../src/viz/lessonMotion.js';
export const CHAR = 6.3;
const COME = 0.4, GROW = 0.5;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// When each model scores the tickets, its step and the moment of its first bar, as the still picture counts them;
// and the step in which each column opens.
const SCORING = [['before', 0.4], ['shipped', 1.0], ['rule', 0.4]];
const OPENING = ['before', 'shipped', 'mix'];

// A row for each ticket, the old ones first: whether it is old or new, its text, and its kind. Then a column for
// each of three models, with a line down its middle: the score of a ticket is a bar from that line, to the right
// for billing and to the left for shipping. Under each column the examples of one round of its training as small
// boxes, and the weight that the model gives the word.
export const X_NOTE = 28;
export const ROWS = { room: 6, text: 60, kind: 232, letters: 24, name: 66, count: 80, side: 96, first: 114, pitch: 16, zero: [380, 570, 760], unit: 12, most: 5, high: 8, wrong: 66, strip: 300, box: 8, gap: 3, weight: 324 };
// The line of a ticket, and how long the bar of a score is: scores past the most that the picture has room for are cut.
export const yOf = (row) => ROWS.first + ROWS.pitch * row;
export const lengthOf = (value) => Math.round(ROWS.unit * Math.max(-ROWS.most, Math.min(ROWS.most, value)));
// A text that is longer than its place is cut, with three points where it was cut and no blank before them.
export const short = (text) => (text.length > ROWS.letters ? `${text.slice(0, ROWS.letters - 3).trimEnd()}...` : text);
// Where the boxes of a round begin, so that they stand in the middle of their column.
export const stripFrom = (column, count) => ROWS.zero[column] - Math.round((count * ROWS.box + (count - 1) * ROWS.gap) / 2);
// The box of the place-th example of a round of `total` in a column.
export const boxAt = (column, total, place) => [stripFrom(column, total) + place * (ROWS.box + ROWS.gap), ROWS.strip, ROWS.box, ROWS.box];
// The bar of a ticket in a column, grown to a share of its length: a bar to the right begins one past the line, and a
// bar to the left ends at it.
export function barOf(column, row, value, grown = 1) {
  const length = lengthOf(value);
  const wide = Math.abs(length) * ease(grown);
  return [length < 0 ? ROWS.zero[column] - wide : ROWS.zero[column] + 1, yOf(row) - ROWS.high, wide, ROWS.high];
}
// Whether a model puts a ticket on the wrong side of its line.
export const isWrong = (model, row, label) => (model.scores[row] > 0) !== (label === 1);
// What a model reads rightly, as the count under the name of its column says it.
export const countOf = (model, old, fresh) => `old ${right(old, model.old)} of ${old.length}, new ${right(fresh, model.new)} of ${fresh.length}`;
// The lines under the table, each in the pieces that a ring points into, which make up the line when they are joined:
// the two lines of the practice variation, and the three results.
export function linesOf(trace) {
  const { old, word, practice } = trace;
  const fresh = trace.new;
  const [before, alone, both] = trace.models;
  return {
    practice: [`practice: ${several(practice.old, 'old ticket', 'old tickets')}; as shipped every round mixes in `, joined(practice.shipped.rounds[0].map(String)), ', and the model ', `misreads ${practice.shipped.old.length}`],
    practiceTurn: ['practice: in turn, the rounds mix in ', practice.answer.rounds.map((round) => round.join(' ')).join(', then '), '; the model ', `misreads ${practice.answer.old.length}`],
    shipped: ['as shipped: ', `${right(old, alone.old)} of ${several(old.length, 'old ticket', 'old tickets')} read rightly`, `; the weight of ${word} `, moved(before.weight, alone.weight)],
    rule: ['with the rule: ', `${right(old, both.old)} of ${several(old.length, 'old ticket', 'old tickets')} and ${right(fresh, both.new)} of ${several(fresh.length, 'new one', 'new ones')} read rightly`,
      `, for ${both.examples} examples a round where there ${alone.examples === 1 ? 'was' : 'were'} ${alone.examples}`],
    practiceLine: ['practice: each round takes up the old tickets where the last one stopped, so that ', 'every old ticket has its turn'],
  };
}
// Where the word stands in a ticket as the picture writes it, for a ring on it: the text before it, and the word;
// null when the text that is written does not hold it.
export function wordIn(text, word) {
  const words = short(text).split(' ');
  const place = words.indexOf(word);
  return place < 0 ? null : [words.slice(0, place).map((one) => `${one} `).join(''), word];
}

// The drawable state at `elapsed` seconds: how many tickets are there, for how many each model has its bar, how
// many boxes of the mix are there, how much of each fading part is drawn, the caption, and the motion: how far each
// part has come into its place, and the rings.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  // A part that is there or is not: from a moment of its beat on.
  const since = (kind, from) => beatIndex > indexOf_(kind) || (beatIndex === indexOf_(kind) && local >= from);
  const count = trace.old.length + trace.new.length;
  const { old, word } = trace;
  const fresh = trace.new;
  const tickets = [...old, ...fresh];
  const alone = trace.models[1];
  // The moment that the place-th of `total` parts is counted in, when they come one after another over `span` seconds
  // from `from`: the moment that the still picture shows it.
  const at = (from, span, place, total) => from + span * place / total;
  const motion = {
    // Each ticket rises into its row as it fades in, one after another, from the moment the still picture counts it in.
    rows: tickets.map((ticket, row) => state('tickets', at(0.4, 2.4, row, count), COME)),
    // Each column opens: its name and its sides rise in, its line grows down from its top, and the boxes of its round
    // drop into place one after another.
    heads: OPENING.map((kind) => state(kind, 0.4, COME)),
    lines: OPENING.map((kind) => state(kind, 0.4, GROW)),
    boxes: [old.map((ticket, place) => state('before', 0.4 + 0.1 * place, COME)), fresh.map((ticket, place) => state('shipped', 0.4 + 0.1 * place, COME)),
      trace.mix.map((example, place) => state('mix', at(0.4, 2.4, place, trace.mix.length), COME))],
    // The bars of each model grow from its line, one after another, from the moment the still picture counts them in;
    // the word wrong rises in beside a bar as it grows, and the count fades in with the last bar.
    bars: SCORING.map(([kind, from]) => tickets.map((ticket, row) => state(kind, at(from, 2.4, row, count), GROW))),
    wrong: SCORING.map(([kind, from]) => tickets.map((ticket, row) => state(kind, at(from, 2.4, row, count), COME))),
    counts: SCORING.map(([kind, from]) => state(kind, at(from, 2.4, count - 1, count), COME)),
    texts: { round: state('before', 0.4, COME), weights: state('lost', 0.4, 0.5), shippedLine: state('lost', 2.6, 0.5), ruleLine: state('rule', 3.2, 0.5), practice: state('practice', 0.4, 0.5), practiceLine: state('practice', 2.6, 0.5) },
  };

  // The rings: what each step points at, each closing in 0.3 seconds and fading in 0.4 more, gone before its step ends.
  const [rings, ringOn] = ringsFor(beat.kind, local);
  const part = (x, y, ahead, text, align = 'left') => ({ x, y, before: ahead, text, align });
  const lines = linesOf(trace);
  const rowOf = (text) => old.findIndex(([one]) => one === text);
  // When the row or the mark of a ticket lands: the moment it is counted in, and the time it takes to come.
  const lands = (from, row) => at(from, 2.4, row, count) + COME;
  // The tickets: the word in each one that holds it, as its row lands.
  tickets.forEach(([text], row) => { const spot = wordIn(text, word); if (spot) ringOn(part(ROWS.text, yOf(row), ...spot), INK, 'tickets', lands(0.4, row)); });
  // Each model: the word wrong beside each ticket that it puts on the wrong side, as it lands, and then its count.
  trace.models.forEach((model, column) => {
    const [kind, from] = SCORING[column];
    const color = [INK, RED, GREEN][column];
    tickets.forEach(([, label], row) => { if (isWrong(model, row, label)) ringOn(part(ROWS.zero[column] + ROWS.wrong, yOf(row), '', 'wrong'), color, kind, lands(from, row)); });
    ringOn(part(ROWS.zero[column], ROWS.count, '', countOf(model, old, fresh), 'center'), color, kind, Math.min(lands(from, count - 1) + 0.3, DURATION[kind] - 0.8));
  });
  // What shipped lost: the text of each old ticket that it misreads, the weight of the word before and after, and the
  // result as shipped.
  alone.old.forEach((text, place) => ringOn(part(ROWS.text, yOf(rowOf(text)), '', short(text)), RED, 'lost', at(1.0, 0.6, place, alone.old.length)));
  ringOn(part(ROWS.zero[0], ROWS.weight, '', signed(trace.models[0].weight), 'center'), INK, 'lost', 1.8);
  ringOn(part(ROWS.zero[1], ROWS.weight, '', signed(alone.weight), 'center'), RED, 'lost', 2.1);
  ringOn(part(X_NOTE, 386, lines.shipped[0], lines.shipped[1]), RED, 'lost', 3.2);
  ringOn(part(X_NOTE, 386, lines.shipped.slice(0, 3).join(''), lines.shipped[3]), RED, 'lost', 3.5);
  // The mix: each old ticket as its box lands, the box and the text of the ticket.
  trace.mix.forEach(([from, index], place) => {
    if (from !== 'old') return;
    const landed = at(0.4, 2.4, place, trace.mix.length) + COME;
    ringOn({ box: boxAt(2, trace.mix.length, place) }, INK, 'mix', landed);
    ringOn(part(ROWS.text, yOf(index), '', short(old[index][0])), INK, 'mix', landed);
  });
  // The model of the rule: the bar of each old ticket that what shipped misreads and the rule reads rightly, as it has
  // grown, and the weight of the word.
  const both = trace.models[2];
  alone.old.filter((text) => !both.old.includes(text)).forEach((text) => { const row = rowOf(text); ringOn({ box: barOf(2, row, both.scores[row]) }, GREEN, 'rule', at(0.4, 2.4, row, count) + GROW); });
  ringOn(part(ROWS.zero[2], ROWS.weight, '', signed(both.weight), 'center'), GREEN, 'rule', 3.6);
  // The practice variation: what every round mixes in each way, what the model misreads each way, and the answer.
  ringOn(part(X_NOTE, 342, lines.practice[0], lines.practice[1]), AMBER, 'practice', 1.0);
  ringOn(part(X_NOTE, 364, lines.practiceTurn[0], lines.practiceTurn[1]), AMBER, 'practice', 1.4);
  ringOn(part(X_NOTE, 342, lines.practice.slice(0, 3).join(''), lines.practice[3]), AMBER, 'practice', 1.8);
  ringOn(part(X_NOTE, 364, lines.practiceTurn.slice(0, 3).join(''), lines.practiceTurn[3]), AMBER, 'practice', 2.2);
  ringOn(part(X_NOTE, 422, lines.practiceLine[0], lines.practiceLine[1]), AMBER, 'practice', 3.2);

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    tickets: Math.ceil(state('tickets', 0.4, 2.4) * count),
    before: Math.ceil(state('before', 0.4, 2.4) * count),
    round: since('shipped', 0.4),
    shipped: Math.ceil(state('shipped', 1.0, 2.4) * count),
    weights: state('lost', 0.4, 0.5),
    shippedLine: state('lost', 2.6, 0.5),
    mix: Math.ceil(state('mix', 0.4, 2.4) * trace.mix.length),
    rule: Math.ceil(state('rule', 0.4, 2.4) * count),
    ruleLine: state('rule', 3.2, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished,
    motion: { ...motion, rings } };
}

// ------------------------------------------------------------------ drawing

const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const HEADS = ['trained on the old', 'as shipped: new alone', 'the rule: mixed'];
// The motion of a scene that has none: every part in its place, and no ring.
const REST = { rings: [] };

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The width of a text at the size of the rows: what the canvas measures, or 6.3 px for each letter.
export function widthOf(ctx, text) {
  ctx.font = `10.5px ${MONO}`;
  return ctx.measureText(text)?.width ?? text.length * CHAR;
}
// The box of a ring: around a box of the picture, or around a part of a text, 2 px out, from its top to a little under
// its foot.
function boxOf(ctx, ring) {
  if (ring.box) return [ring.box[0] - 2, ring.box[1] - 2, ring.box[2] + 4, ring.box[3] + 4];
  const wide = widthOf(ctx, ring.text);
  const left = ring.align === 'center' ? ring.x - wide / 2 : ring.x + widthOf(ctx, ring.before);
  return [left - 2, ring.y - 9 - 2, wide + 4, 11 + 4];
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  // What fades in: drawn with its share of the full strength, and the strength is set back after it.
  const say = (alpha, text, x, y, color, align) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color, 10.5, align);
    ctx.globalAlpha = 1;
  };
  // A box, drawn with its share of the full strength: whatever is drawn after it sets its own.
  const bar = (x, y, wide, high, color, alpha = 1) => { ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const m = scene.motion ?? REST;
  // How far a line still is from its place: it rises into it as it fades in.
  const off = (key) => away(got(m.texts, key));
  const { trace } = scene;
  const { old, word } = trace;
  const fresh = trace.new;
  const tickets = [...old, ...fresh];
  const [before, alone, both] = trace.models;
  label_(ctx, `${several(old.length, 'old ticket', 'old tickets')} and ${several(fresh.length, 'new one', 'new ones')}: as shipped ${several(alone.old.length, 'old ticket is', 'old tickets are')} misread, and with the rule ${both.old.length}`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a bar is the score that a model gives a ticket: right of its line the ticket is read as billing, left of it as shipping', X_NOTE, 50, DIM);

  // The tickets that have come: old or new, the text, and the kind.
  label_(ctx, 'ticket', ROWS.text, ROWS.count);
  label_(ctx, 'kind', ROWS.kind, ROWS.count);
  tickets.slice(0, scene.tickets).forEach(([text, label], row) => {
    // A row rises into its place as it fades in.
    const come = got(m.rows, row), y = yOf(row) + away(come);
    say(come, row < old.length ? 'old' : 'new', X_NOTE, y, DIM);
    say(come, short(text), ROWS.text, y, INK);
    say(come, label === 1 ? 'billing' : 'shipping', ROWS.kind, y, DIM);
  });

  // A column for each model that has begun: its name, its line, a bar for each ticket that it has scored, and the
  // word wrong, in the color of the name, beside a ticket that it puts on the wrong side. When every ticket has its
  // bar, the count stands under the name.
  const columns = [[before, scene.before, DIM, scene.before > 0], [alone, scene.shipped, RED, scene.round], [both, scene.rule, GREEN, scene.mix > 0]];
  columns.forEach(([model, shown, color, begun], column) => {
    if (!begun) return;
    const zero = ROWS.zero[column];
    // The name and the sides rise into place as they fade in, and the line grows down from its top.
    const head = got(m.heads, column), lift = away(head);
    say(head, HEADS[column], zero, ROWS.name + lift, color === DIM ? INK : color, 'center');
    say(head, 'shipping', zero - 6, ROWS.side + lift, DIM, 'right');
    say(head, 'billing', zero + 6, ROWS.side + lift, DIM);
    bar(zero, ROWS.side + 6, 1, (yOf(tickets.length - 1) - ROWS.side - 2) * ease(got(m.lines, column)), DIM);
    // The count fades in with the last bar.
    if (shown === tickets.length) say(got(m.counts, column), countOf(model, old, fresh), zero, ROWS.count, INK, 'center');
    tickets.slice(0, shown).forEach(([text, label], row) => {
      // A bar grows from the line, and the word wrong rises in beside it as it grows.
      bar(...barOf(column, row, model.scores[row], got(m.bars?.[column], row)), color);
      if (isWrong(model, row, label)) { const come = got(m.wrong?.[column], row); say(come, 'wrong', zero + ROWS.wrong, yOf(row) + away(come), color === DIM ? INK : color); }
    });
  });

  // The examples of one round of each training as boxes: a new ticket in the color of its column, an old one in grey.
  const rounds = [[old.map(() => 'old'), scene.before > 0 ? old.length : 0, DIM], [fresh.map(() => 'new'), scene.round ? fresh.length : 0, RED], [trace.mix.map(([from]) => from), scene.mix, GREEN]];
  if (scene.before > 0) say(got(m.texts, 'round'), 'a round of training', X_NOTE, ROWS.strip + ROWS.box + off('round'), DIM);
  rounds.forEach(([examples, shown, color], column) => {
    examples.slice(0, shown).forEach((from, place) => {
      // A box drops into place as it fades in.
      const come = got(m.boxes?.[column], place), [x, y, wide, high] = boxAt(column, examples.length, place);
      bar(x, y - away(come), wide, high, from === 'old' ? DIM : color, come);
    });
  });

  // The weight that each model gives the word, and the practice variation.
  const lines = linesOf(trace);
  say(scene.weights, `the weight of ${word}`, X_NOTE, ROWS.weight + off('weights'), DIM);
  say(scene.weights, signed(before.weight), ROWS.zero[0], ROWS.weight + off('weights'), INK, 'center');
  say(scene.weights, signed(alone.weight), ROWS.zero[1], ROWS.weight + off('weights'), RED, 'center');
  say(scene.ruleLine, signed(both.weight), ROWS.zero[2], ROWS.weight + off('ruleLine'), GREEN, 'center');
  say(scene.practice, lines.practice.join(''), X_NOTE, 342 + off('practice'), AMBER);
  say(scene.practice, lines.practiceTurn.join(''), X_NOTE, 364 + off('practice'), AMBER);

  say(scene.shippedLine, lines.shipped.join(''), X_NOTE, 386 + off('shippedLine'), RED);
  say(scene.ruleLine, lines.rule.join(''), X_NOTE, 404 + off('ruleLine'), GREEN);
  say(scene.practiceLine, lines.practiceLine.join(''), X_NOTE, 422 + off('practiceLine'), AMBER);

  // The key.
  bar(30, 443, 18, 8, DIM);
  label_(ctx, 'the score of a ticket, and an old ticket in a round', 54, 451);
  bar(430, 446, 18, 2, RED);
  label_(ctx, 'as shipped', 455, 451);
  bar(560, 443, 18, 8, GREEN);
  label_(ctx, 'the rule', 585, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, over everything else: each closes in on its part of the picture, and then fades.
  drawRings(ctx, m.rings, (ring) => boxOf(ctx, ring));
}
