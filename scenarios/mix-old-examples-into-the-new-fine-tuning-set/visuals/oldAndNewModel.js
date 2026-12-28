// The lesson's animation, without a DOM: the same score, trained, misread,
// and mixed as solution.py (and both versions of mixed, with tuned, of the
// practice variation), run on the same old and new tickets
// (python/fixtures/tickets.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.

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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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

// The drawable state at `elapsed` seconds: how many tickets are there, for how many each model has its bar, how
// many boxes of the mix are there, how much of each fading part is drawn, and the caption.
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
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const HEADS = ['trained on the old', 'as shipped: new alone', 'the rule: mixed'];

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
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
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { old, practice, word } = trace;
  const fresh = trace.new;
  const tickets = [...old, ...fresh];
  const [before, alone, both] = trace.models;
  label_(ctx, `${several(old.length, 'old ticket', 'old tickets')} and ${several(fresh.length, 'new one', 'new ones')}: as shipped ${several(alone.old.length, 'old ticket is', 'old tickets are')} misread, and with the rule ${both.old.length}`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a bar is the score that a model gives a ticket: right of its line the ticket is read as billing, left of it as shipping', X_NOTE, 50, DIM);

  // The tickets that have come: old or new, the text, and the kind.
  label_(ctx, 'ticket', ROWS.text, ROWS.count);
  label_(ctx, 'kind', ROWS.kind, ROWS.count);
  tickets.slice(0, scene.tickets).forEach(([text, label], row) => {
    label_(ctx, row < old.length ? 'old' : 'new', X_NOTE, yOf(row));
    label_(ctx, short(text), ROWS.text, yOf(row), INK);
    label_(ctx, label === 1 ? 'billing' : 'shipping', ROWS.kind, yOf(row));
  });

  // A column for each model that has begun: its name, its line, a bar for each ticket that it has scored, and the
  // word wrong, in the color of the name, beside a ticket that it puts on the wrong side. When every ticket has its
  // bar, the count stands under the name.
  const columns = [[before, scene.before, DIM, scene.before > 0], [alone, scene.shipped, RED, scene.round], [both, scene.rule, GREEN, scene.mix > 0]];
  columns.forEach(([model, shown, color, begun], column) => {
    if (!begun) return;
    const zero = ROWS.zero[column];
    label_(ctx, HEADS[column], zero, ROWS.name, color === DIM ? INK : color, 10.5, 'center');
    label_(ctx, 'shipping', zero - 6, ROWS.side, DIM, 10.5, 'right');
    label_(ctx, 'billing', zero + 6, ROWS.side);
    bar(zero, ROWS.side + 6, 1, yOf(tickets.length - 1) - ROWS.side - 2, DIM);
    if (shown === tickets.length) label_(ctx, `old ${right(old, model.old)} of ${old.length}, new ${right(fresh, model.new)} of ${fresh.length}`, zero, ROWS.count, INK, 10.5, 'center');
    tickets.slice(0, shown).forEach(([text, label], row) => {
      const length = lengthOf(model.scores[row]);
      bar(length < 0 ? zero + length : zero + 1, yOf(row) - ROWS.high, Math.abs(length), ROWS.high, color);
      if ((model.scores[row] > 0) !== (label === 1)) label_(ctx, 'wrong', zero + ROWS.wrong, yOf(row), color === DIM ? INK : color);
    });
  });

  // The examples of one round of each training as boxes: a new ticket in the color of its column, an old one in grey.
  const rounds = [[old.map(() => 'old'), scene.before > 0 ? old.length : 0, DIM], [fresh.map(() => 'new'), scene.round ? fresh.length : 0, RED], [trace.mix.map(([from]) => from), scene.mix, GREEN]];
  if (scene.before > 0) label_(ctx, 'a round of training', X_NOTE, ROWS.strip + ROWS.box);
  rounds.forEach(([examples, shown, color], column) => {
    examples.slice(0, shown).forEach((from, place) => bar(stripFrom(column, examples.length) + place * (ROWS.box + ROWS.gap), ROWS.strip, ROWS.box, ROWS.box, from === 'old' ? DIM : color));
  });

  // The weight that each model gives the word, and the practice variation.
  say(scene.weights, `the weight of ${word}`, X_NOTE, ROWS.weight, DIM);
  say(scene.weights, signed(before.weight), ROWS.zero[0], ROWS.weight, INK, 'center');
  say(scene.weights, signed(alone.weight), ROWS.zero[1], ROWS.weight, RED, 'center');
  say(scene.ruleLine, signed(both.weight), ROWS.zero[2], ROWS.weight, GREEN, 'center');
  say(scene.practice, `practice: ${several(practice.old, 'old ticket', 'old tickets')}; as shipped every round mixes in ${joined(practice.shipped.rounds[0].map(String))}, and the model misreads ${practice.shipped.old.length}`, X_NOTE, 342, AMBER);
  say(scene.practice, `practice: in turn, the rounds mix in ${practice.answer.rounds.map((round) => round.join(' ')).join(', then ')}; the model misreads ${practice.answer.old.length}`, X_NOTE, 364, AMBER);

  say(scene.shippedLine, `as shipped: ${right(old, alone.old)} of ${several(old.length, 'old ticket', 'old tickets')} read rightly; the weight of ${word} ${moved(before.weight, alone.weight)}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${right(old, both.old)} of ${several(old.length, 'old ticket', 'old tickets')} and ${right(fresh, both.new)} of ${several(fresh.length, 'new one', 'new ones')} read rightly, for ${both.examples} examples a round where there ${alone.examples === 1 ? 'was' : 'were'} ${alone.examples}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, 'practice: each round takes up the old tickets where the last one stopped, so that every old ticket has its turn', X_NOTE, 422, AMBER);

  // The key.
  bar(30, 443, 18, 8, DIM);
  label_(ctx, 'the score of a ticket, and an old ticket in a round', 54, 451);
  bar(430, 446, 18, 2, RED);
  label_(ctx, 'as shipped', 455, 451);
  bar(560, 443, 18, 8, GREEN);
  label_(ctx, 'the rule', 585, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
