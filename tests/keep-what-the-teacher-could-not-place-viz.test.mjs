// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other answers and tickets, its timeline must be a reading pace, and its
// scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, wordsOf, placed, tidied, trained, scores, labelOf, nine, several, joined, seenSaid, unplaced, untidyOf, caught, yOf, short, X_NOTE, ROWS, W, H, STEP_MS,
  DROP, CLOSE_IN, linesOf, unnamedOf, READ_LEAD, widthOf, CHAR }
  from '../scenarios/keep-what-the-teacher-could-not-place/visuals/otherClassModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/keep-what-the-teacher-could-not-place/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('answers.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('placing.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
// The scene without its motion: every part that is there stands in its place, as the still picture draws it.
const still = (seconds) => ({ ...scene(seconds), motion: undefined });
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The lesson, written out here: eleven old tickets with the answer of the teacher, the label that the rule gives each row, four new tickets, and what the two students say for them.
const ANSWERS = [['refund my order', 'billing'], ['card charged twice', 'billing'], ['invoice is wrong', 'billing'], ['refund the charge', 'billing'], ['parcel is late', 'shipping'], ['track my parcel', 'shipping'], ['parcel not arrived', 'shipping'],
  ['apply for the job', 'none'], ['is the job still open', 'N/A'], ['we sell software to shops', 'none of these'], ['an offer from our agency', 'not sure']];
const LABELS = ['billing', 'billing', 'billing', 'billing', 'shipping', 'shipping', 'shipping', 'other', 'other', 'other', 'other'];
const TICKETS = ['is my invoice wrong', 'the parcel is still not here', 'do you have a job for me', 'an agency for software'];
const SHIPPED_SAYS = ['billing', 'shipping', 'shipping', 'shipping'];
const RULE_SAYS = ['billing', 'shipping', 'other', 'other'];
const QUEUES = ['billing', 'shipping'];
// Places in the picture, worked out here. A row is 15 high and the first stands at 108; the heads stand at 86. On the left the old ticket begins at 28, what the teacher says at 236, what shipped did at 352, and the label of the rule at 446. On the right, past a line at
// 544 that runs from 76 down to 6 under the last ticket, the new ticket begins at 560, what the student that shipped says at 770, and what the student of the rule says at 840.
const Y = (row) => 108 + 15 * row;
const TITLE = '4 of 11 rows dropped as shipped: every ticket gets a queue; with the rule, 2 of 4 go to a person';
const SECOND = 'the teacher was told to name a queue; an answer that names none is still an answer, and the rule keeps its row as other';
const LEARNED = ['as shipped the student learns from 7 rows: billing 4 and shipping 3', 'with the rule it learns from 11 rows: billing 4, shipping 3 and other 4'];
const PRACTICE = 'practice: 4 of 12 answers name a queue untidily; as shipped 9 rows have the label other';
const PRACTICE_READ = 'practice: with the names read whatever their capitals, blanks and full stops, 5 rows have it';
const SHIPPED_LINE = 'as shipped: 4 rows dropped, 2 answers to give, and all 4 tickets go to a queue';
const RULE_LINE = 'with the rule: no row dropped, 3 answers to give, and 2 of 4 tickets go to a person';
const PRACTICE_LINE = 'practice: an untidy name of a queue is still that queue, and an answer that names two queues places the ticket in none';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
// The texts and the boxes of the two tables: the heads, the rows of the answers, and the rows of the new tickets.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 280).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
// What the tables must hold for a state of the scene, in the order in which it is drawn.
const wantedTable = (now) => [['old ticket', 28, 86, DIM], ['the teacher says', 236, 86, DIM], ...((now.dropped ?? 0) > 0 ? [['as shipped', 352, 86, RED]] : []), ...((now.labels ?? 0) > 0 ? [['the rule', 446, 86, GREEN]] : []),
  ...ANSWERS.slice(0, now.answers ?? 0).flatMap(([text, answer], row) => [[text, 28, Y(row), INK], [answer, 236, Y(row), QUEUES.includes(answer) ? DIM : INK]]),
  ...ANSWERS.slice(0, now.dropped ?? 0).map(([text, answer], row) => (QUEUES.includes(answer) ? ['kept', 352, Y(row), DIM] : ['dropped', 352, Y(row), RED])),
  ...LABELS.slice(0, now.labels ?? 0).map((label, row) => [label, 446, Y(row), label === 'other' ? GREEN : DIM]), ...(now.board ? [['new ticket', 560, 86, DIM]] : []), ...((now.shippedSays ?? 0) > 0 ? [['shipped', 770, 86, RED]] : []),
  ...((now.ruleSays ?? 0) > 0 ? [['the rule', 840, 86, GREEN]] : []), ...TICKETS.slice(0, now.tickets ?? 0).map((text, row) => [text, 560, Y(row), INK]), ...SHIPPED_SAYS.slice(0, now.shippedSays ?? 0).map((label, row) => [label, 770, Y(row), RED]),
  ...RULE_SAYS.slice(0, now.ruleSays ?? 0).map((label, row) => [label, 840, Y(row), label === 'other' ? GREEN : DIM])];
const wantedBoxes = (now) => (now.board ? [[544, 76, 1, 81, DIM]] : []);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => [...entry.text].length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => entry.x + wideOf(entry);
// No two texts of one line meet.
const meeting = (picture) => {
  const found = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [entry.x, rightOf(entry), entry.text]).sort((one, other_) => one[0] - other_[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found;
};
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
const plain = (model) => [Object.fromEntries(model.seen), Object.fromEntries([...model.counts].map(([label, words]) => [label, Object.fromEntries(words)]))];
const SMALL = [['a b', 'x'], ['a', 'y'], ['b b b', 'x']];

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.queues, trace.other, trace.answers, trace.tickets, trace.shipped.rows, trace.shipped.seen, trace.shipped.says, trace.rule.rows, trace.rule.seen, trace.rule.says, trace.practice.answers.length, trace.practice.shipped.placed,
    trace.practice.shipped.seen, trace.practice.shipped.says, trace.practice.answer.placed, trace.practice.answer.seen, trace.practice.answer.says, trace.shipped.scores[2], trace.rule.scores[2]],
    [QUEUES, 'other', ANSWERS.map(([text, answer], row) => [text, answer, LABELS[row]]), TICKETS, 7, { billing: 4, shipping: 3 }, SHIPPED_SAYS, 11, { billing: 4, shipping: 3, other: 4 }, RULE_SAYS, 12,
      ['billing', 'other', 'other', 'other', 'shipping', 'other', 'shipping', 'other', 'other', 'other', 'other', 'other'], { billing: 1, other: 9, shipping: 2 }, ['other', 'shipping', 'other', 'other'],
      ['billing', 'billing', 'billing', 'billing', 'shipping', 'shipping', 'shipping', 'other', 'other', 'other', 'other', 'other'], { billing: 4, shipping: 3, other: 5 }, RULE_SAYS, { billing: -23.8850474, shipping: -23.3794286 },
      { billing: -27.3400017, shipping: -27.1214392, other: -26.6040025 }]);
  assert.deepEqual([ANSWERS.filter(([text, answer]) => QUEUES.includes(answer)).length, LABELS.filter((label) => label === 'other').length, nine(Math.log(4 / 7) + 7 * Math.log(1 / 28)), nine(Math.log(3 / 7) + 7 * Math.log(1 / 25))], [7, 4, -23.8850474, -23.3794286],
    'the student that shipped knows 16 words and none of the seven words of the ticket about a job: under billing, which has 12 words, each costs the logarithm of 1 in 28, and under shipping, which has 9, that of 1 in 25');

  // The port of the functions, against what Python gives: for 90 other answers the label of both versions of placed, and for a student that was trained on 300 seeded rows its counts and what it says, with its scores, for 63 tickets.
  for (const [answer, shipped, tidy] of python.answers) assert.deepEqual([placed(answer, python.queues, 'other'), tidied(answer, python.queues, 'other')], [shipped, tidy], JSON.stringify(answer));
  const seeded = trained(python.rows);
  assert.deepEqual([plain(seeded), python.answers.length, python.rows.length, python.tickets.length, [...seeded.seen.keys()], python.answers.filter(([answer]) => /^\s\s|\s\s$/.test(answer)).length], [[python.seen, python.counts], 91, 300, 63, Object.keys(python.seen), 1]);
  for (const [text, label, found] of python.tickets) {
    assert.deepEqual([labelOf(seeded, text), Object.fromEntries([...scores(seeded, text)].map(([name, score]) => [name, nine(score)]))], [label, found], JSON.stringify(text));
  }
  // The same functions, against what they must give, worked out by hand.
  const model = trained(SMALL);
  const rounded = (found) => Object.fromEntries([...found].map(([label, score]) => [label, nine(score)]));
  assert.deepEqual([plain(model), plain(trained([])), plain(trained([['', 'x']])), plain(trained([['a  a', 'x']])), [...trained([['a', 'y'], ['b', 'x'], ['c', 'y']]).seen.keys()], plain(trained([['A a', 'x']]))[1],
    plain(trained([['constructor __proto__', 'toString'], ['constructor', 'valueOf']])), rounded(scores(model, 'a')), rounded(scores(model, 'b')), rounded(scores(model, 'c')), rounded(scores(model, '')), rounded(scores(model, 'b b')), rounded(scores(model, 'b c')),
    rounded(scores(trained([]), 'a')), [...scores(model, 'a').keys()], rounded(scores(trained([['A a', 'x']]), 'a')), rounded(scores(trained([['A a', 'x'], ['b', 'y']]), 'A'))],
    [[{ x: 2, y: 1 }, { x: { a: 1, b: 4 }, y: { a: 1 } }], [{}, {}], [{ x: 1 }, { x: {} }], [{ x: 1 }, { x: { a: 2 } }], ['y', 'x'], { x: { A: 1, a: 1 } },
      [{ toString: 1, valueOf: 1 }, { toString: JSON.parse('{"constructor": 1, "__proto__": 1}'), valueOf: { constructor: 1 } }], { x: nine(Math.log(4 / 21)), y: nine(Math.log(2 / 9)) }, { x: nine(Math.log(10 / 21)), y: nine(Math.log(1 / 9)) },
      { x: nine(Math.log(2 / 21)), y: nine(Math.log(1 / 9)) }, { x: nine(Math.log(2 / 3)), y: nine(Math.log(1 / 3)) }, { x: nine(Math.log(50 / 147)), y: nine(Math.log(1 / 27)) }, { x: nine(Math.log(10 / 147)), y: nine(Math.log(1 / 27)) }, {}, ['x', 'y'], { x: nine(Math.log(2 / 4)) }, { x: nine(Math.log(1 / 2) + Math.log(2 / 5)), y: nine(Math.log(1 / 2) + Math.log(1 / 4)) }],
    'a word that stands twice counts twice, a word with a capital is another word than the one without, a row with no word still counts as a row, and the labels stand in the order in which they first came; the scores are the logarithms that a calculation by hand gives');
  assert.deepEqual([labelOf(model, 'a'), labelOf(model, 'b'), labelOf(model, 'c'), labelOf(model, ''), labelOf(model, 'b b'), labelOf(trained([['a', 'x'], ['a', 'y']]), 'a'), labelOf(trained([['a', 'y'], ['a', 'x']]), 'a'), labelOf(trained([['a', 'y'], ['a', 'x']]), 'zebra'),
    labelOf(trained([['a', 'only']]), 'anything at all'), labelOf(trained([['a', 'y'], ['a', 'x'], ['a', 'z']]), 'a')], ['y', 'x', 'y', 'x', 'x', 'x', 'y', 'y', 'only', 'y'],
    'a word that the student has never seen is most likely under the label with the fewest words, and of labels that are as likely the first one wins');
  assert.throws(() => labelOf(trained([]), 'a'), named('ValueError', 'max() iterable argument is empty'));
  assert.deepEqual([['billing', 'shipping', 'none', '', 'Billing', ' billing', 'billing.', 'other', 'billing or shipping'].map((answer) => placed(answer, QUEUES, 'other')), placed('account', ['account', 'billing'], 'other'), placed('billing', ['account'], 'none'),
    placed('x', [], 'other'), ['billing', 'Billing', 'BILLING', ' billing', 'billing ', 'billing.', 'Billing.', 'billing\n', '\tShipping.\n', '. billing', 'billing..', ' .shipping. ', 'billing or shipping', 'not billing', 'billings', '', ' ', '.', 'N/A', 'OTHER.',
      'billing\u00a0', '\u2003shipping', 'billing\u200b', 'SHIPPING\x1f', 'shipping!', '...shipping', '\ufeffbilling', '  billing \n\t', '\n\nshipping', 'billing  '].map((answer) => tidied(answer, QUEUES, 'other')), tidied('Account.', ['account', 'billing'], 'other'), tidied(' x ', ['x'], 'none'), tidied('X', [], 'none')],
    [['billing', 'shipping', 'other', 'other', 'other', 'other', 'other', 'other', 'other'], 'account', 'none', 'other', ['billing', 'billing', 'billing', 'billing', 'billing', 'billing', 'billing', 'billing', 'shipping', 'other', 'billing', 'shipping', 'other', 'other', 'other',
      'other', 'other', 'other', 'other', 'other', 'billing', 'shipping', 'other', 'shipping', 'other', 'shipping', 'other', 'billing', 'shipping', 'billing'], 'account', 'x', 'none'],
    'the worked example takes only the exact name for a queue; the answer of the practice variation reads it with the blanks of Python around it, with capitals, and with full stops at its ends, and nothing else');
  assert.deepEqual([wordsOf('  a   a '), wordsOf(''), wordsOf('a\x1fb\x85c\ufeffd  e\u00a0f\u2003g\tz'), [0.123456789012, 5 / 6, -23.88504741234].map(nine), several(1, 'row', 'rows'), several(0, 'row', 'rows'), several(7, 'row', 'rows'), joined([]), joined(['a']), joined(['a', 'b']),
    joined(['a', 'b', 'c']), seenSaid({}), seenSaid({ billing: 4 }), seenSaid({ billing: 4, shipping: 3 }), seenSaid({ billing: 4, shipping: 3, other: 4 }), unplaced(trace), unplaced({ other: 'other', answers: [['a', 'x', 'x'], ['b', 'none', 'other'], ['c', 'none', 'other']] }),
    untidyOf(trace.practice), untidyOf({ shipped: { placed: ['a', 'b'] }, answer: { placed: ['a', 'b'] } }), caught(trace), caught({ other: 'o', rule: { says: ['o', 'x', 'o'] } }), [0, 3, 10].map(yOf), short('x'.repeat(28), 28), short('x'.repeat(29), 28),
    short('a ticket whose text is far too long for its place', 28), short('none of these at all, I am afraid', 15), short('\u{1f600}'.repeat(16), 15), short('\u{1f600}'.repeat(15), 15), short(`${'x'.repeat(24)} and more words here`, 28), X_NOTE, ROWS],
    [['a', 'a'], [], ['a', 'b', 'c\ufeffd', 'e', 'f', 'g', 'z'], [0.123456789, 0.833333333, -23.8850474], '1 row', '0 rows', '7 rows', '', 'a', 'a and b', 'a, b and c', '', 'billing 4', 'billing 4 and shipping 3', 'billing 4, shipping 3 and other 4',
      ['none', 'N/A', 'none of these', 'not sure'], ['none'], 4, 0, [2, 3], [0, 2], [108, 153, 258], 'x'.repeat(28), `${'x'.repeat(25)}...`, 'a ticket whose text is fa...', 'none of thes...', `${'\u{1f600}'.repeat(12)}...`, '\u{1f600}'.repeat(15), `${'x'.repeat(24)}...`, 28,
      { room: 11, tickets: 8, queues: 5, label: 8, head: 86, first: 108, pitch: 15, text: 28, says: 236, shipped: 352, rule: 446, ticket: 560, one: 770, two: 840, letters: 28, answer: 15, learned: [290, 308] }],
    'an answer that names no queue is listed once however often it comes; a text is cut by its characters, with three points and no blank before them');

  // Inputs that the picture refuses, each with the name of its error.
  const twelve = Array.from({ length: 12 }, (unused, number) => [`ticket ${number}`, 'billing']);
  const NAMES = 'every queue has a name of its own, and the label for what could not be placed is no queue';
  for (const [changed, name, message] of [[{ answers: [] }, 'ValueError', 'one to 11 answers'], [{ answers: twelve }, 'ValueError', 'one to 11 answers'], [{ tickets: [] }, 'ValueError', 'one to 8 tickets'],
    [{ tickets: Array.from({ length: 9 }, (unused, number) => `ticket ${number}`) }, 'ValueError', 'one to 8 tickets'], [{ queues: [] }, 'ValueError', 'one to 5 queues'], [{ queues: ['a', 'b', 'c', 'd', 'e', 'f'] }, 'ValueError', 'one to 5 queues'],
    [{ queues: ['billing', 'ninechars'] }, 'ValueError', 'a label has one to 8 characters'], [{ queues: ['billing', ''] }, 'ValueError', 'a label has one to 8 characters'], [{ other: 'something' }, 'ValueError', 'a label has one to 8 characters'],
    [{ other: '' }, 'ValueError', 'a label has one to 8 characters'], [{ other: 'billing' }, 'ValueError', NAMES], [{ queues: ['billing', 'billing'] }, 'ValueError', NAMES], [{ answers: [['a job', 'none'], ['an offer', 'N/A']] }, 'ValueError', 'one answer or more names a queue'],
    [{ queues: ['account'] }, 'ValueError', 'one answer or more names a queue']])
    assert.throws(() => buildTrace({ ...data, ...changed }), named(name, message), JSON.stringify(changed));
  assert.deepEqual([buildTrace({ ...data, answers: twelve.slice(0, 11) }).shipped.rows, buildTrace({ ...data, tickets: Array.from({ length: 8 }, (unused, number) => `ticket ${number}`) }).rule.says.length, buildTrace({ ...data, queues: ['billing', 'b', 'c', 'd', 'eightlet'] }).queues.length,
    buildTrace({ ...data, other: '\u{1f600}'.repeat(8) }).rule.seen['\u{1f600}'.repeat(8)], buildTrace({ ...data, answers: [['a job', 'none'], ['refund', 'billing']] }).shipped.rows],
    [11, 8, 5, 4, 1], 'what is at the edge of the room of the picture is drawn: eleven answers, eight tickets, five queues, a label of eight characters, and one answer that names a queue');

  // Other inputs, on which the words fall another way.
  const practiced = (changed) => ({ practice: { ...data.practice, ...changed } });
  const one = other({ queues: ['billing'], answers: [['refund now', 'billing'], ['a job here', 'none']], tickets: ['a job'] }), single = other({ queues: ['billing'], answers: [['refund now', 'billing'], ['a job', 'none']], tickets: ['refund'] }),
    none = other({ answers: ANSWERS.slice(0, 7) }), renamed = other({ other: 'none', queues: ['pay', 'send'], answers: [['refund my order', 'pay'], ['parcel is late', 'send'], ['apply for the job', 'none'], ['the job is open', 'billing']], tickets: ['a job', 'my refund', 'late parcel'] }),
    odd = other({ queues: ['valueOf', 'toString'], other: 'isProto', answers: [['constructor hasOwnProperty', 'valueOf'], ['__proto__ parcel', 'toString'], ['a job', '__proto__']], tickets: ['hasOwnProperty', 'parcel __proto__', 'job job'] }),
    tie = other({ queues: ['a', 'b'], answers: [['x', 'b'], ['x', 'a']], tickets: ['x', 'y', ''] }),
    long = other({ answers: [['a ticket whose text is far too long for its place', 'none of these at all, I am afraid'], ['refund my order', 'billing']], tickets: ['a ticket that is much longer than the picture has room for'] }),
    tidy = other(practiced({ answers: [['refund', 'billing'], ['parcel', 'shipping']], tickets: ['refund'] })), once = other(practiced({ answers: [['refund', 'Billing'], ['parcel', 'none']], tickets: ['refund'] })),
    room = other({ queues: ['q1', 'q2', 'q3', 'q4', 'eightlet'], other: 'another1', answers: Array.from({ length: 11 }, (unused, number) => [`word${number} common`, number % 5 === 4 ? 'nothing' : (number < 10 ? `q${1 + (number % 4)}` : 'eightlet')]),
      tickets: Array.from({ length: 8 }, (unused, number) => `word${number} extra`) }), lone = other({ queues: ['billing'], answers: [['refund now', 'billing']], tickets: ['refund'] }), alone = other(practiced({ answers: [['refund', 'Billing']], tickets: ['refund'] }));
  const end = (given_) => drawn(999, given_.of);
  const title = (given_) => end(given_).written[0].text;
  const told = (given_) => results(end(given_)).map((entry) => entry.text);
  const learned = (given_) => [290, 308].map((y) => textsAt(end(given_), y)[0][0]);
  assert.deepEqual([one.words.includes('A teacher answered for 2 old tickets. It was told to name a queue: billing. 1 answer does, and 1 does not: none.'),
    one.words.includes('What shipped kept the rows whose answer is the name of a queue and dropped the other one as a bad row. The student learns from 1 row, and it has 1 answer to give.'),
    one.words.includes('1 new ticket comes. The student sends it to a queue: it says billing.'), one.words.includes('A queue is all that it can say: it was never shown a ticket that belongs to none. So "a job" goes to billing.'),
    one.words.includes('it becomes the label other. 1 row has it, and the student learns from 2 rows.'), one.words.includes('This student has 2 answers. It says other for 1 of the 1 ticket, and that one goes to a person. For 0 tickets it says what the first student said.'),
    one.traced.shipped, one.traced.rule.seen, one.traced.rule.says, title(one), told(one).slice(0, 2), learned(one), boxes(end(one)), table(end(one)).filter((entry) => entry[2] > 86)],
    [true, true, true, true, true, true, { rows: 1, seen: { billing: 1 }, says: ['billing'], scores: [{ billing: nine(2 * Math.log(1 / 4)) }] }, { billing: 1, other: 1 }, ['other'], '1 of 2 rows dropped as shipped: every ticket gets a queue; with the rule, 1 of 1 go to a person',
      ['as shipped: 1 row dropped, 1 answer to give, and the ticket goes to a queue', 'with the rule: no row dropped, 2 answers to give, and 1 of 1 ticket goes to a person'],
      ['as shipped the student learns from 1 row: billing 1', 'with the rule it learns from 2 rows: billing 1 and other 1'], [[544, 76, 1, 108 - 86 + 14, DIM]],
      [['refund now', 28, 108, INK], ['billing', 236, 108, DIM], ['a job here', 28, 123, INK], ['none', 236, 123, INK], ['kept', 352, 108, DIM], ['dropped', 352, 123, RED], ['billing', 446, 108, DIM], ['other', 446, 123, GREEN], ['a job', 560, 108, INK],
        ['billing', 770, 108, RED], ['other', 840, 108, GREEN]]],
    'one answer that names a queue and one that does not, and one new ticket: words in the singular, a line that is as long as one row, and a student with one answer, which it gives for a ticket of two words that it has never seen');
  assert.deepEqual([single.traced.rule.says, single.words.includes('A queue is all that it can say: it was never shown a ticket that belongs to none. The rule keeps every row.'),
    single.words.includes('This student has 2 answers. It says other for none of the 1 ticket. For 1 ticket it says what the first student said.'), title(single), told(single)[1],
    none.words.includes('7 answers do, and none says anything else.'), none.words.includes('What shipped kept the rows whose answer is the name of a queue, which is every row here. The student learns from 7 rows, and it has 2 answers to give.'),
    none.words.includes('it becomes the label other. 0 rows have it, and the student learns from 7 rows.'), none.words.includes('This student has 2 answers. It says other for none of the 4 tickets. For 4 tickets it says what the first student said.'), title(none), told(none).slice(0, 2),
    learned(none), table(end(none)).filter((entry) => entry[0] === 'dropped' || entry[3] === GREEN).map((entry) => entry[0]), none.traced.rule.says],
    [['billing'], true, true, '1 of 2 rows dropped as shipped: every ticket gets a queue; with the rule, 0 of 1 go to a person', 'with the rule: no row dropped, 2 answers to give, and 0 of 1 ticket goes to a person', true, true, true, true,
      '0 of 7 rows dropped as shipped: every ticket gets a queue; with the rule, 0 of 4 go to a person', ['as shipped: 0 rows dropped, 2 answers to give, and all 4 tickets go to a queue', 'with the rule: no row dropped, 2 answers to give, and 0 of 4 tickets go to a person'],
      ['as shipped the student learns from 7 rows: billing 4 and shipping 3', 'with the rule it learns from 7 rows: billing 4 and shipping 3'], ['the rule', 'the rule'], SHIPPED_SAYS],
    'when every answer names a queue nothing is dropped, the two students are the same, and no ticket goes to a person');
  assert.deepEqual([renamed.traced.answers.map((row) => row[2]), renamed.traced.shipped.says, renamed.traced.rule.says, renamed.words.includes('It was told to name a queue: pay and send. 2 answers do, and 2 do not: none and billing.'),
    renamed.words.includes('it becomes the label none. 2 rows have it, and the student learns from 4 rows.'), renamed.words.includes('It says none for 1 of the 3 tickets, and that one goes to a person. For 2 tickets it says what the first student said.'),
    renamed.words.includes('writes 0 names of a queue untidily in 12 answers. As shipped 12 rows have the label none; with the names read, 12.'), textsAt(end(renamed), 50)[0][0], textsAt(end(renamed), 342)[0][0], textsAt(end(renamed), 364)[0][0],
    table(end(renamed)).filter((entry) => entry[3] === GREEN).map((entry) => [entry[0], entry[1], entry[2]]), odd.traced.shipped, odd.traced.rule.seen, odd.traced.rule.says, odd.words.includes('1 does not: __proto__.'), learned(odd)],
    [['pay', 'send', 'none', 'none'], ['pay', 'pay', 'send'], ['none', 'pay', 'send'], true, true, true, true, 'the teacher was told to name a queue; an answer that names none is still an answer, and the rule keeps its row as none',
      'practice: 0 of 12 answers name a queue untidily; as shipped 12 rows have the label none', 'practice: with the names read whatever their capitals, blanks and full stops, 12 rows have it',
      [['the rule', 446, 86], ['none', 446, 138], ['none', 446, 153], ['the rule', 840, 86], ['none', 840, 108]],
      { rows: 2, seen: { valueOf: 1, toString: 1 }, says: ['valueOf', 'toString', 'valueOf'], scores: [{ valueOf: nine(Math.log(1 / 2) + Math.log(2 / 6)), toString: nine(Math.log(1 / 2) + Math.log(1 / 6)) }, { valueOf: nine(Math.log(1 / 2) + 2 * Math.log(1 / 6)),
        toString: nine(Math.log(1 / 2) + 2 * Math.log(2 / 6)) }, { valueOf: nine(Math.log(1 / 2) + 2 * Math.log(1 / 6)), toString: nine(Math.log(1 / 2) + 2 * Math.log(1 / 6)) }] }, { valueOf: 1, toString: 1, isProto: 1 }, ['valueOf', 'toString', 'isProto'], true,
      ['as shipped the student learns from 2 rows: valueOf 1 and toString 1', 'with the rule it learns from 3 rows: valueOf 1, toString 1 and isProto 1']],
    'the label for what could not be placed can have any name, also that of an answer; an answer that is the name of another queue than those of the list is placed under it too; and labels and words with the names of what every object has are labels and words like any other');
  assert.deepEqual([tie.traced.shipped.says, tie.traced.shipped.scores.map((found) => found.a === found.b), long.traced.answers.map((row) => row[2]), table(end(long)).filter((entry) => entry[2] === 108).map((entry) => entry[0]), long.words.includes('1 does not: none of these at all, I am afraid.'),
    tidy.traced.practice.shipped, tidy.words.includes('writes 0 names of a queue untidily in 2 answers. As shipped 0 rows have the label other; with the names read, 0.'), textsAt(end(tidy), 342)[0][0], textsAt(end(tidy), 364)[0][0],
    once.traced.practice.shipped.seen, once.traced.practice.answer.seen, once.traced.practice.shipped.says, once.traced.practice.answer.says, once.words.includes('writes 1 name of a queue untidily in 2 answers. As shipped 2 rows have the label other; with the names read, 1.'),
    textsAt(end(once), 342)[0][0], textsAt(end(once), 364)[0][0]],
    [['b', 'b', 'b'], [true, true, true], ['other', 'billing'], ['a ticket whose text is fa...', 'none of thes...', 'dropped', 'other', 'a ticket that is much lon...', 'billing', 'billing'], true,
      { placed: ['billing', 'shipping'], rows: 2, seen: { billing: 1, shipping: 1 }, says: ['billing'], scores: [{ billing: nine(Math.log(1 / 2) + Math.log(2 / 3)), shipping: nine(Math.log(1 / 2) + Math.log(1 / 3)) }] }, true,
      'practice: 0 of 2 answers name a queue untidily; as shipped 0 rows have the label other', 'practice: with the names read whatever their capitals, blanks and full stops, 0 rows have it', { other: 2 }, { billing: 1, other: 1 }, ['other'], ['billing'], true,
      'practice: 1 of 2 answers name a queue untidily; as shipped 2 rows have the label other', 'practice: with the names read whatever their capitals, blanks and full stops, 1 row has it'],
    'of two labels that are as likely the one that came first is said; a long ticket and a long answer are cut in the picture and not in the words under it; and the practice variation has its own answers and tickets');
  assert.deepEqual([lone.words.includes('A teacher answered for 1 old ticket. It was told to name a queue: billing. 1 answer does, and none says anything else.'), lone.words.includes('0 rows have it, and the student learns from 1 row.'),
    lone.words.includes('This student has 1 answer. It says other for none of the 1 ticket. For 1 ticket it says what the first student said.'), title(lone), learned(lone), told(lone).slice(0, 2), lone.traced.shipped, lone.traced.rule.scores,
    alone.words.includes('writes 1 name of a queue untidily in 1 answer. As shipped 1 row has the label other; with the names read, 0.'), textsAt(end(alone), 342)[0][0], textsAt(end(alone), 364)[0][0], alone.traced.practice.shipped.placed, alone.traced.practice.shipped.seen,
    alone.traced.practice.shipped.says, alone.traced.practice.answer.placed, alone.traced.practice.answer.seen, alone.traced.practice.answer.says],
    [true, true, true, '0 of 1 row dropped as shipped: every ticket gets a queue; with the rule, 0 of 1 go to a person', ['as shipped the student learns from 1 row: billing 1', 'with the rule it learns from 1 row: billing 1'],
      ['as shipped: 0 rows dropped, 1 answer to give, and the ticket goes to a queue', 'with the rule: no row dropped, 1 answer to give, and 0 of 1 ticket goes to a person'], { rows: 1, seen: { billing: 1 }, says: ['billing'], scores: [{ billing: nine(Math.log(1 / 2)) }] },
      [{ billing: nine(Math.log(1 / 2)) }], true, 'practice: 1 of 1 answer names a queue untidily; as shipped 1 row has the label other', 'practice: with the names read whatever their capitals, blanks and full stops, 0 rows have it', ['other'], { other: 1 }, ['other'],
      ['billing'], { billing: 1 }, ['billing']],
    'one answer, and a practice variation of one answer: every count of one is said in the singular');
  assert.deepEqual([room.traced.shipped.seen, room.traced.rule.seen, room.traced.rule.says, title(room), learned(room), told(room).slice(0, 2), boxes(end(room)), table(end(room)).filter((entry) => entry[1] === 840).map((entry) => [entry[0], entry[2], entry[3]])],
    [{ q1: 2, q2: 2, q3: 2, q4: 2, eightlet: 1 }, { q1: 2, q2: 2, q3: 2, q4: 2, another1: 2, eightlet: 1 }, ['q1', 'q2', 'q3', 'q4', 'another1', 'q2', 'q3', 'q4'], '2 of 11 rows dropped as shipped: every ticket gets a queue; with the rule, 1 of 8 go to a person',
      ['as shipped the student learns from 9 rows: q1 2, q2 2, q3 2, q4 2 and eightlet 1', 'with the rule it learns from 11 rows: q1 2, q2 2, q3 2, q4 2, another1 2 and eightlet 1'],
      ['as shipped: 2 rows dropped, 5 answers to give, and all 8 tickets go to a queue', 'with the rule: no row dropped, 6 answers to give, and 1 of 8 tickets go to a person'], [[544, 76, 1, 108 + 7 * 15 - 86 + 14, DIM]],
      [['the rule', 86, GREEN], ['q1', 108, DIM], ['q2', 123, DIM], ['q3', 138, DIM], ['q4', 153, DIM], ['another1', 168, GREEN], ['q2', 183, DIM], ['q3', 198, DIM], ['q4', 213, DIM]]],
    'eleven answers, five queues and eight tickets: the line between the two tables is as long as the eight tickets');
  for (const given_ of [one, single, none, renamed, odd, tie, long, tidy, once, room, lone, alone, other({ other: 'another1', queues: ['q1x', 'q2x', 'q3x', 'q4x', 'eightlet'], answers: Array.from({ length: 11 }, (unused, number) => [`w${number}`.repeat(9), number % 2 ? 'q1x' : 'no']),
    tickets: Array.from({ length: 8 }, (unused, number) => `w${number}`.repeat(12)) })]) {
    assert.ok(end(given_).written.every((entry) => rightOf(entry) <= W && entry.x >= 0), 'every text of every other input is inside the picture');
    assert.deepEqual(meeting(end(given_)), [], 'no two texts of a line meet');
    for (const beat of given_.line.beats) assert.ok(/^[A-Z0-9]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
  }
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['answers', 'dropped', 'shipped', 'why', 'kept', 'rule', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.2, 4.4, 4.4, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A teacher answered for 11 old tickets. It was told to name a queue: billing and shipping. 7 answers do, and 4 do not: none, N/A, none of these and not sure.',
    'What shipped kept the rows whose answer is the name of a queue and dropped the 4 others as bad rows. The student learns from 7 rows, and it has 2 answers to give.',
    '4 new tickets come. The student sends each to a queue: it says billing, shipping, shipping and shipping.',
    'A queue is all that it can say: it was never shown a ticket that belongs to none. So "do you have a job for me" and "an agency for software" go to shipping and shipping.',
    'The rule keeps every row. An answer that is no queue is still an answer: it becomes the label other. 4 rows have it, and the student learns from 11 rows.',
    'This student has 3 answers. It says other for 2 of the 4 tickets, and those go to a person. For 2 tickets it says what the first student said.',
    'Practice variation: a teacher that does not keep to the form writes 4 names of a queue untidily in 12 answers. As shipped 9 rows have the label other; with the names read, 5.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  for (const printed of ['11 answers of the teacher: 7 name a queue, and 4 do not: none, N/A, none of these, not sure\n\nticket                        as shipped  with the rule\n',
    'is my invoice wrong           billing     billing\nthe parcel is still not here  shipping    shipping\ndo you have a job for me      shipping    other\nan agency for software        shipping    other\n\n',
    'as shipped the student saw 7 rows and has 2 answers: every ticket goes to a queue\nwith the rule it saw 11 rows and has 3: what the teacher could not place goes to a person\nOK\n',
    trace.tickets.map((text, row) => `${text.padEnd(30)}${trace.shipped.says[row].padEnd(12)}${trace.rule.says[row]}\n`).join(''),
    `${trace.answers.length} answers of the teacher: ${trace.shipped.rows} name a queue, and ${trace.answers.length - trace.shipped.rows} do not: ${unplaced(trace).join(', ')}\n`,
    `as shipped the student saw ${trace.shipped.rows} rows and has ${Object.keys(trace.shipped.seen).length} answers: every ticket goes to a queue\n`, `with the rule it saw ${trace.rule.rows} rows and has ${Object.keys(trace.rule.seen).length}: `])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '12 answers of the teacher: billing 4, shipping 3, and other 5\nis my invoice wrong           billing\nthe parcel is still not here  shipping\ndo you have a job for me      other\nan agency for software        other\nOK\n');
  assert.equal(practiceOutput, `${trace.practice.answers.length} answers of the teacher: billing ${trace.practice.answer.seen.billing}, shipping ${trace.practice.answer.seen.shipping}, and other ${trace.practice.answer.seen.other}\n${
    data.practice.tickets.map((text, row) => `${text.padEnd(30)}${trace.practice.answer.says[row]}\n`).join('')}OK\n`);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('eleven old tickets come with what the teacher said, and what shipped did with each row stands beside it in red', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), table(early), boxes(early), early.written.filter((entry) => entry.y > 280 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], [['old ticket', 28, 86, DIM], ['the teacher says', 236, 86, DIM]], [], 0], 'at first the heading and two heads are there, and no row');
  const some = drawn(1.63, still);
  assert.deepEqual([scene(1.63).answers, table(some), [0.35, 0.45, 1.63, 2.55, 2.65].map((seconds) => scene(seconds).answers)], [6, wantedTable({ answers: 6 }), [0, 1, 6, 10, 11]], 'the rows come one after another');
  const answers = drawn(endOf('answers'));
  assert.deepEqual([table(answers), table(answers).filter((entry) => entry[1] === 236 && entry[2] > 86).map((entry) => entry[3] === INK), boxes(answers)],
    [wantedTable({ answers: 11 }), [false, false, false, false, false, false, false, true, true, true, true], []], 'an answer that names a queue is grey, and one that names none is white');
  const dropping = drawn(at('dropped', 1.63), still);
  assert.deepEqual([scene(at('dropped', 1.63)).dropped, table(dropping), [0.35, 0.45, 1.63, 2.55, 2.65].map((seconds) => scene(at('dropped', seconds)).dropped), table(drawn(at('dropped', 0.35), still))],
    [6, wantedTable({ answers: 11, dropped: 6 }), [0, 1, 6, 10, 11], wantedTable({ answers: 11 })], 'the third column begins with its head in red, and says kept for the first rows');
  const dropped = drawn(endOf('dropped'));
  assert.deepEqual([table(dropped), table(dropped).filter((entry) => entry[1] === 352 && entry[2] > 86).map((entry) => entry[0]).join(' '), table(dropped).filter((entry) => entry[0] === 'dropped').map((entry) => [entry[2], entry[3]]),
    textsAt(drawn(at('dropped', 3.1), still), 290), textsAt(dropped, 290), Math.round(drawn(at('dropped', 3.45), still).written.find((entry) => entry.y === 290).alpha * 100), textsAt(dropped, 308)],
    [wantedTable({ answers: 11, dropped: 11 }), 'kept kept kept kept kept kept kept dropped dropped dropped dropped', [[213, RED], [228, RED], [243, RED], [258, RED]], [], [[LEARNED[0], 28, RED]], 50, []],
    'the four rows whose answer names no queue are dropped, and the student learns from seven rows');
  assert.deepEqual([28 + 28 * 6.3 * 1.1 < 236, 236 + 16 * 6.3 * 1.1 < 352, 352 + 10 * 6.3 * 1.1 < 446, 446 + 8 * 6.3 * 1.1 < 544, 560 + 28 * 6.3 * 1.1 < 770, 770 + 8 * 6.3 * 1.1 < 840, 840 + 8 * 6.3 * 1.1 < W, 108 + 10 * 15, 258 + 3 < 290 - 8, 308 + 3 < 342 - 8,
    76 + 81, 108 + 3 * 15 + 4],
    [true, true, true, true, true, true, true, 258, true, true, 157, 157], 'a text of 28 characters ends before the next column, and so does a label of eight; the eleventh row stands at 258; and the line between the tables ends 4 under the last ticket');
});

test('the student that shipped names a queue for every new ticket, in red, and the student of the rule says other for two of them, in green', () => {
  const board = drawn(at('shipped', 0.35), still);
  assert.deepEqual([table(drawn(at('shipped', 0.25))), boxes(drawn(at('shipped', 0.25))), table(board), boxes(board), [0.35, 0.45, 0.9, 1.25, 1.35].map((seconds) => scene(at('shipped', seconds)).tickets), [1.95, 2.05, 2.7, 3.15, 3.25].map((seconds) => scene(at('shipped', seconds)).shippedSays)],
    [wantedTable({ answers: 11, dropped: 11 }), [], wantedTable({ answers: 11, dropped: 11, board: true }), [[544, 76, 1, 81, DIM]], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4]], 'the second table begins with its line and its first head, before its first ticket');
  const saying = drawn(at('shipped', 2.7), still);
  assert.deepEqual([table(saying), boxes(saying)], [wantedTable({ answers: 11, dropped: 11, board: true, tickets: 4, shippedSays: 2 }), wantedBoxes({ board: true })]);
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([table(shipped), table(shipped).filter((entry) => entry[1] === 770).map((entry) => [entry[0], entry[2], entry[3]]), results(shipped).length],
    [wantedTable({ answers: 11, dropped: 11, board: true, tickets: 4, shippedSays: 4 }), [['shipped', 86, RED], ['billing', 108, RED], ['shipping', 123, RED], ['shipping', 138, RED], ['shipping', 153, RED]], 0],
    'for the ticket about a job and for the one from an agency the student that shipped says shipping');
  assert.deepEqual([results(drawn(at('why', 0.55))).length, results(drawn(at('why', 0.85), still)).map((entry) => [entry.text, entry.x, entry.y, entry.color, Math.round(entry.alpha * 100)]), results(drawn(endOf('why'))).map((entry) => entry.alpha)], [0, [[SHIPPED_LINE, 28, 386, RED, 50]], [1]]);
  const labeling = drawn(at('kept', 1.63), still);
  assert.deepEqual([scene(at('kept', 1.63)).labels, table(labeling), [0.35, 0.45, 1.63, 2.55, 2.65].map((seconds) => scene(at('kept', seconds)).labels), textsAt(drawn(at('kept', 3.1), still), 308), textsAt(drawn(endOf('kept')), 308),
    Math.round(drawn(at('kept', 3.45), still).written.find((entry) => entry.y === 308).alpha * 100), table(drawn(endOf('kept'))).filter((entry) => entry[1] === 446 && entry[3] === GREEN).map((entry) => [entry[0], entry[2]])],
    [6, wantedTable({ answers: 11, dropped: 11, board: true, tickets: 4, shippedSays: 4, labels: 6 }), [0, 1, 6, 10, 11], [], [[LEARNED[1], 28, GREEN]], 50, [['the rule', 86], ['other', 213], ['other', 228], ['other', 243], ['other', 258]]],
    'under the rule each of the four rows that were dropped has the label other, in green, and the student learns from eleven rows');
  const ruling = drawn(at('rule', 1.1), still);
  assert.deepEqual([scene(at('rule', 1.1)).ruleSays, table(ruling), [0.35, 0.45, 1.1, 1.55, 1.65].map((seconds) => scene(at('rule', seconds)).ruleSays)], [2, wantedTable({ answers: 11, dropped: 11, board: true, tickets: 4, shippedSays: 4, labels: 11, ruleSays: 2 }), [0, 1, 2, 3, 4]]);
  const rule = drawn(endOf('rule'));
  assert.deepEqual([table(rule), boxes(rule), table(rule).filter((entry) => entry[1] === 840).map((entry) => [entry[0], entry[2], entry[3]]), results(rule).map((entry) => [entry.text, entry.x, entry.y, entry.color]), results(drawn(at('rule', 2.5), still)).length,
    Math.round(results(drawn(at('rule', 2.85), still))[1].alpha * 100), rule.written.filter((entry) => entry.color === AMBER).length],
    [wantedTable({ answers: 11, dropped: 11, board: true, tickets: 4, shippedSays: 4, labels: 11, ruleSays: 4 }), [[544, 76, 1, 81, DIM]], [['the rule', 86, GREEN], ['billing', 108, DIM], ['shipping', 123, DIM], ['other', 138, GREEN], ['other', 153, GREEN]],
      [[SHIPPED_LINE, 28, 386, RED], [RULE_LINE, 28, 404, GREEN]], 1, 50, 0], 'the second student says what the first said for the two tickets of a queue, in grey, and other for the two others, in green');
});

test('the practice variation has two lines in amber, with the rows under the label other as shipped and with the names read, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4), still)).length, drawn(at('practice', 0.35), still).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65), still).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85), still))[2].alpha * 100)],
    [[[PRACTICE, 28, 342], [PRACTICE_READ, 28, 364]], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50], 'as shipped nine of twelve rows have the label other, and with the four untidy names read, five');
});

test('the steps come in order: the answers, the rows that are dropped, what the student that shipped says, why, the labels of the rule, what its student says, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.answers, now.dropped, now.labels].every((value) => Number.isInteger(value) && value >= 0 && value <= 11) && [now.tickets, now.shippedSays, now.ruleSays].every((value) => Number.isInteger(value) && value >= 0 && value <= 4)
      && (now.board === true || now.board === false), where_);
    assert.ok([now.shippedLearned, now.shippedLine, now.ruleLearned, now.ruleLine, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.dropped > 0) assert.equal(now.answers, 11, where_);
    if (now.shippedLearned > 0) assert.equal(now.dropped, 11, where_);
    if (now.board) assert.equal(now.shippedLearned, 1, where_);
    if (now.tickets > 0) assert.equal(now.board, true, where_);
    if (now.shippedSays > 0) assert.equal(now.tickets, 4, where_);
    if (now.shippedLine > 0) assert.equal(now.shippedSays, 4, where_);
    if (now.labels > 0) assert.equal(now.shippedLine, 1, where_);
    if (now.ruleLearned > 0) assert.equal(now.labels, 11, where_);
    if (now.ruleSays > 0) assert.equal(now.ruleLearned, 1, where_);
    if (now.ruleLine > 0) assert.equal(now.ruleSays, 4, where_);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['answers', 0.4, 'answers'], ['dropped', 0.4, 'dropped'], ['dropped', 3.2, 'shippedLearned'], ['shipped', 0.3, 'board'], ['shipped', 0.4, 'tickets'], ['shipped', 2.0, 'shippedSays'], ['why', 0.6, 'shippedLine'], ['kept', 0.4, 'labels'],
    ['kept', 3.2, 'ruleLearned'], ['rule', 0.4, 'ruleSays'], ['rule', 2.6, 'ruleLine'], ['practice', 0.4, 'practice'], ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.05))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[1.63, 2.55, 2.65].map((seconds) => scene(seconds).answers), [1.63, 2.55, 2.65].map((seconds) => scene(at('dropped', seconds)).dropped), [0.9, 1.25, 1.35].map((seconds) => scene(at('shipped', seconds)).tickets),
    [2.7, 3.15, 3.25].map((seconds) => scene(at('shipped', seconds)).shippedSays), [1.63, 2.55, 2.65].map((seconds) => scene(at('kept', seconds)).labels), [1.1, 1.55, 1.65].map((seconds) => scene(at('rule', seconds)).ruleSays)],
    [[6, 10, 11], [6, 10, 11], [2, 3, 4], [2, 3, 4], [6, 10, 11], [2, 3, 4]], 'the last of eleven rows comes 2.2 seconds after the first, the last ticket 0.9 seconds after the first, and the last word of a student 1.2 seconds after its first');
  // At every moment the picture agrees with itself: the two tables, the line between them, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t, still);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([textsAt(picture, 290).length, textsAt(picture, 308).length, picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).length, results(picture).map((entry) => entry.y)],
      [now.shippedLearned > 0 ? 1 : 0, now.ruleLearned > 0 ? 1 : 0, now.practice > 0 ? 2 : 0, [...(now.shippedLine > 0 ? [386] : []), ...(now.ruleLine > 0 ? [404] : []), ...(now.practiceLine > 0 ? [422] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 280).every((entry) => entry.alpha === 1) && picture.rects.every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the eleven answers with what shipped did and the label of the rule, the four tickets with what both students say, the rows that each learns from, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'answers', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.answers, now.dropped, now.shippedLearned, now.board, now.tickets, now.shippedSays, now.shippedLine, now.labels, now.ruleLearned, now.ruleSays, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [11, 11, 1, true, 4, 4, 1, 11, 1, 4, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, still(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const moving = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.1) drawScene(moving.ctx, scene(t));
  assert.deepEqual([...moving.calls].sort(), ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke'], 'in motion the rings are drawn too, each measured where the canvas can measure');
  const said = written.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'old ticket', 'the teacher says', 'as shipped', 'the rule', 'new ticket', 'shipped', ...ANSWERS.flat(), 'kept', 'dropped', 'other', ...TICKETS, ...LEARNED, PRACTICE, PRACTICE_READ, SHIPPED_LINE, RULE_LINE, PRACTICE_LINE,
    'the rule, and what goes to a person', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, seven heads, four texts for each of eleven answers, three for each of four tickets, two lines of rows, two of the practice variation, three results, and three labels of the key. Every box: the line
  // between the two tables and the three of the key.
  assert.deepEqual([last.written.length, 2 + 7 + 44 + 12 + 2 + 2 + 3 + 3, last.rects.length, 1 + 3], [75, 75, 4, 4]);
  const full = { answers: 11, dropped: 11, labels: 11, board: true, tickets: 4, shippedSays: 4, ruleSays: 4 };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 290), textsAt(last, 308), textsAt(last, 342), textsAt(last, 364)],
    [wantedTable(full), wantedBoxes(full), [[LEARNED[0], 28, RED]], [[LEARNED[1], 28, GREEN]], [[PRACTICE, 28, AMBER]], [[PRACTICE_READ, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped', 55, DIM], ['the rule, and what goes to a person', 355, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 35 * 6.3 * 1.1 < 778, 55 + 10 * 6.3 * 1.1 < 330,
    last.written.every((entry) => entry.align === 'left')], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, still(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const momentsOf = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest: it starts slowly and settles
// slowly, which a run at an even pace does not.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// One part through the moments of a step: when it is drawn, and where.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming
// in, fading in as it comes; gives when it was first drawn.
const settlesOn = (items, rest, what, below = false, soon = 0.45) => {
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(below ? values.map((y) => -y) : values, what);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  return items[0][0];
};
// A text anywhere from DROP px above its place (or, with `below`, under it).
const textOf = (text, x, y, below = false) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && (below ? item.y >= y && item.y <= y + DROP : item.y <= y && item.y >= y - DROP));
// A text that glides along a straight way from one place to another as it fades in, with an eased run, and is in
// place within `soon` seconds of coming; gives when it was first drawn.
const glides = (items, from, to, what, soon = 0.65) => {
  assert.ok(items.length > 0, `${what} is drawn`);
  const shares = items.map(([, item]) => (item.x - from[0]) / (to[0] - from[0]));
  items.forEach(([t, item], k) => assert.ok(within(item.x, from[0] + (to[0] - from[0]) * shares[k], 1e-6) && within(item.y, from[1] + (to[1] - from[1]) * shares[k], 1e-6), `${what} keeps to a straight way, at ${t.toFixed(2)}`));
  oneWay(shares, what);
  assert.ok(howMany(shares) >= 5 && shares[0] >= 0 && shares[0] < 0.05 && within(shares.at(-1), 1), `${what} comes the whole way, from where it was`);
  smooth(shares, what);
  assert.ok(items.find(([, item]) => within(item.x, to[0]) && within(item.y, to[1]))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.1 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  return items[0][0];
};
// A label on its way along its row: the text, in its colour, on the row that it comes from, anywhere but standing in
// full where it comes from, where what the teacher said can be the same word.
const onTheWay = (text, color, from) => (picture) => picture.texts.find((item) => item.text === text && item.color === color && item.alpha > 0 && within(item.y, from[1]) && !(within(item.x, from[0]) && item.alpha === 1));
// A ring that closes in on a box from CLOSE_IN px out, in its colour, with an eased run, and fades once it has closed:
// 0.3 seconds to close, 0.05 closed, and 0.4 to fade; gives when it was first drawn.
const closesOn = (moments, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = moments.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  smooth(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(within(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0], 0.29, 0.03), `the ring on ${what} closes in 0.3 seconds`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  assert.ok(within(items.at(-1)[0] - items[0][0], 0.73, 0.03), `the ring on ${what} is gone 0.75 seconds after it came`);
  return items[0][0];
};
// The rings drawn in a step, each once, by colour and centre.
const ringsOf = (moments) => {
  const seen = [];
  for (const [, picture] of moments) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// Worked out here, where the canvas cannot measure and a sign of a 10.5 px text is 6.3 px wide: the box of a part of
// a text, 2 px out, from its top (9 px over its foot) to a little under its foot.
const partBox = (x, y, before, text) => [x + [...before].length * 6.3 - 2, y - 9 - 2, [...text].length * 6.3 + 4, 11 + 4];
// The line between the two tables as it is drawn: 1 px wide at 544, from 76 down.
const lineOf = (picture) => picture.rects.find((rect) => rect.x === 544 && rect.y === 76 && rect.w === 1 && rect.color === DIM);

test('in motion the old tickets come one after another, each row dropping into its place with what the teacher said, one every 0.22 seconds; then white rings close on the four answers that name no queue, one after another', () => {
  const moments = momentsOf(beatOf('answers'));
  const came = ANSWERS.map(([text, answer], row) => {
    const own = settlesOn(track(moments, textOf(text, 28, Y(row))), Y(row), `old ticket ${row + 1}`);
    assert.ok(within(settlesOn(track(moments, textOf(answer, 236, Y(row))), Y(row), `what the teacher says for old ticket ${row + 1}`), own), `old ticket ${row + 1} and its answer together`);
    return own;
  });
  assert.ok(came.every((t, row) => within(t, at('answers', 0.4 + 2.4 * row / 11), 0.03)), 'a row every 0.22 seconds from 0.4');
  const rung = [7, 8, 9, 10].map((row) => closesOn(moments, INK, partBox(236, Y(row), '', ANSWERS[row][1]), `the answer "${ANSWERS[row][1]}"`));
  assert.ok(rung.every((t, k) => within(t, at('answers', 3.0 + 0.4 * k / 3), 0.03)), 'from 3.0 to 3.4, once every row stands');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('in motion the head as shipped drops into place, and what shipped did with each row drops in beside it one after another, kept in grey and dropped in red; a red ring closes on each row that is dropped as its word lands; the rows that the student learns from rise in, and a red ring closes on how many', () => {
  const moments = momentsOf(beatOf('dropped'));
  const head = settlesOn(track(moments, textOf('as shipped', 352, 86)), 86, 'the head as shipped');
  const came = ANSWERS.map(([text, answer], row) => {
    const items = track(moments, textOf(QUEUES.includes(answer) ? 'kept' : 'dropped', 352, Y(row)));
    assert.ok(items.every(([, item]) => item.color === (QUEUES.includes(answer) ? DIM : RED)), `what shipped did with row ${row + 1}, in its colour all the way`);
    return settlesOn(items, Y(row), `what shipped did with row ${row + 1}`);
  });
  assert.ok(within(head, at('dropped', 0.4), 0.03) && came.every((t, row) => within(t, at('dropped', 0.4 + 2.4 * row / 11), 0.03)), 'the head with the first row at 0.4, and a row every 0.22 seconds');
  const learned = settlesOn(track(moments, textOf(LEARNED[0], 28, 290, true)), 290, 'the rows that the student learns from as shipped', true, 0.55);
  const rung = [7, 8, 9, 10].map((row) => closesOn(moments, RED, partBox(352, Y(row), '', 'dropped'), `row ${row + 1}, dropped`));
  const count = closesOn(moments, RED, partBox(28, 290, 'as shipped the student learns from ', '7 rows'), 'how many rows the student learns from as shipped');
  assert.ok(rung.every((t, k) => within(t, at('dropped', 0.4 + 2.4 * (7 + k) / 11 + 0.4), 0.03)) && within(learned, at('dropped', 3.2), 0.03) && within(count, at('dropped', 3.4), 0.03),
    'each dropped row as its word lands, the line at 3.2, and its count at 3.4');
  assert.equal(ringsOf(moments).length, 4 + 1, 'five rings in this step');
});

test('in motion the line between the tables grows down from its top as the head of the new tickets drops in; the four tickets drop into place one after another; then the head shipped drops in, and what the student that shipped says for each ticket drops in beside it, in red', () => {
  const moments = momentsOf(beatOf('shipped'));
  const line = track(moments, lineOf);
  const heights = line.map(([, rect]) => rect.h);
  oneWay(heights, 'the line between the tables');
  assert.ok(howMany(heights) >= 5 && heights[0] < 0.5 && within(heights.at(-1), 81) && line.every(([, rect]) => rect.alpha === 1), 'the line grows from its top to its length, drawn in full');
  smooth(heights, 'the line between the tables');
  const head = settlesOn(track(moments, textOf('new ticket', 560, 86)), 86, 'the head of the new tickets');
  assert.ok(within(line[0][0], at('shipped', 0.3), 0.03) && within(head, line[0][0]) && within(line.find(([, rect]) => within(rect.h, 81))[0] - line[0][0], 0.39, 0.03), 'the line and its head at 0.3, the line grown in 0.4 seconds');
  const tickets = TICKETS.map((text, row) => settlesOn(track(moments, textOf(text, 560, Y(row))), Y(row), `new ticket ${row + 1}`));
  const one = settlesOn(track(moments, textOf('shipped', 770, 86)), 86, 'the head shipped');
  const says = SHIPPED_SAYS.map((label, row) => {
    const items = track(moments, textOf(label, 770, Y(row)));
    assert.ok(items.every(([, item]) => item.color === RED), `what the student that shipped says for ticket ${row + 1}, in red all the way`);
    return settlesOn(items, Y(row), `what the student that shipped says for ticket ${row + 1}`);
  });
  assert.ok(tickets.every((t, row) => within(t, at('shipped', 0.4 + 0.3 * row), 0.03)) && within(one, at('shipped', 2.0), 0.03) && says.every((t, row) => within(t, at('shipped', 2.0 + 0.4 * row), 0.03)),
    'a ticket every 0.3 seconds from 0.4, and a word every 0.4 seconds from 2.0');
  assert.equal(ringsOf(moments).length, 0, 'no ring in this step');
});

test('in motion the result as shipped rises in; white rings close on the four old tickets that the student was never shown, one after another; then red rings close on the two new tickets that belong to no queue and on the queue that each goes to; then a red ring on where all four tickets go', () => {
  const moments = momentsOf(beatOf('why'));
  const line = settlesOn(track(moments, textOf(SHIPPED_LINE, 28, 386, true)), 386, 'the result as shipped', true, 0.55);
  const never = [7, 8, 9, 10].map((row) => closesOn(moments, INK, partBox(28, Y(row), '', ANSWERS[row][0]), `the old ticket "${ANSWERS[row][0]}"`));
  const belong = [2, 3].map((row) => [closesOn(moments, RED, partBox(560, Y(row), '', TICKETS[row]), `the new ticket "${TICKETS[row]}"`), closesOn(moments, RED, partBox(770, Y(row), '', SHIPPED_SAYS[row]), `the queue that "${TICKETS[row]}" goes to`)]);
  const where = closesOn(moments, RED, partBox(28, 386, 'as shipped: 4 rows dropped, 2 answers to give, and ', 'all 4 tickets go to a queue'), 'where all four tickets go');
  assert.ok(within(line, at('why', 0.6), 0.03) && never.every((t, k) => within(t, at('why', 1.2 + 0.1 * k), 0.03)) && belong.every(([ticket, queue], k) => within(ticket, at('why', 2.2 + 0.3 * k), 0.03) && within(queue, ticket))
    && within(where, at('why', 3.2), 0.03), 'the line at 0.6, the old tickets from 1.2 to 1.5, the new tickets at 2.2 and 2.5 with their queues, and where the tickets go at 3.2');
  assert.equal(ringsOf(moments).length, 4 + 2 * 2 + 1, 'nine rings in this step');
});

test('in motion the head of the rule drops into place, and the label of each row glides along its row from what the teacher said to its place under the rule, one every 0.22 seconds, other in green; a green ring closes on each other as it lands; the rows that the student learns from rise in, and a green ring closes on how many', () => {
  const moments = momentsOf(beatOf('kept'));
  const head = settlesOn(track(moments, textOf('the rule', 446, 86)), 86, 'the head of the rule');
  const came = LABELS.map((label, row) => glides(track(moments, onTheWay(label, label === 'other' ? GREEN : DIM, [236, Y(row)])), [236, Y(row)], [446, Y(row)], `the label of row ${row + 1}`));
  assert.ok(within(head, at('kept', 0.4), 0.03) && came.every((t, row) => within(t, at('kept', 0.4 + 2.4 * row / 11), 0.03)), 'the head with the first label at 0.4, and a label every 0.22 seconds');
  const landing = LABELS.map((label, row) => {
    const items = track(moments, onTheWay(label, label === 'other' ? GREEN : DIM, [236, Y(row)]));
    return items.find(([, item]) => within(item.x, 446))[0] - items[0][0];
  });
  assert.ok(landing.every((seconds) => within(seconds, 0.59, 0.03)), 'each label lands 0.6 seconds after it comes, a glide longer than a drop');
  const learned = settlesOn(track(moments, textOf(LEARNED[1], 28, 308, true)), 308, 'the rows that the student learns from with the rule', true, 0.55);
  const rung = [7, 8, 9, 10].map((row) => closesOn(moments, GREEN, partBox(446, Y(row), '', 'other'), `row ${row + 1}, other`));
  const count = closesOn(moments, GREEN, partBox(28, 308, 'with the rule it learns from ', '11 rows'), 'how many rows the student learns from with the rule');
  assert.ok(rung.every((t, k) => within(t, at('kept', 0.4 + 2.4 * (7 + k) / 11 + 0.6), 0.03)) && within(learned, at('kept', 3.2), 0.03) && within(count, at('kept', 3.4), 0.03),
    'each other as it lands, the line at 3.2, and its count at 3.4');
  assert.equal(ringsOf(moments).length, 4 + 1, 'five rings in this step');
});

test('in motion the head of the rule drops into place over the new tickets, and what its student says for each ticket drops in one after another, other in green; a green ring closes on each other as it lands; the result of the rule rises in, and a green ring closes on how many tickets go to a person', () => {
  const moments = momentsOf(beatOf('rule'));
  const head = settlesOn(track(moments, textOf('the rule', 840, 86)), 86, 'the head of the rule over the new tickets');
  const says = RULE_SAYS.map((label, row) => {
    const items = track(moments, textOf(label, 840, Y(row)));
    assert.ok(items.every(([, item]) => item.color === (label === 'other' ? GREEN : DIM)), `what the student of the rule says for ticket ${row + 1}, in its colour all the way`);
    return settlesOn(items, Y(row), `what the student of the rule says for ticket ${row + 1}`);
  });
  const line = settlesOn(track(moments, textOf(RULE_LINE, 28, 404, true)), 404, 'the result of the rule', true, 0.55);
  const rung = [2, 3].map((row) => closesOn(moments, GREEN, partBox(840, Y(row), '', 'other'), `ticket ${row + 1}, which goes to a person`));
  const count = closesOn(moments, GREEN, partBox(28, 404, 'with the rule: no row dropped, 3 answers to give, and ', '2 of 4 tickets go to a person'), 'how many tickets go to a person');
  assert.ok(within(head, at('rule', 0.4), 0.03) && says.every((t, row) => within(t, at('rule', 0.4 + 0.4 * row), 0.03)) && rung.every((t, k) => within(t, at('rule', 0.4 + 0.4 * (2 + k) + 0.4), 0.03))
    && within(line, at('rule', 2.6), 0.03) && within(count, at('rule', 3.3), 0.03), 'a word every 0.4 seconds from 0.4, each other rung as it lands, the line at 2.6, and its count at 3.3');
  assert.equal(ringsOf(moments).length, 2 + 1, 'three rings in this step');
});

test('in motion the two lines of the practice variation rise in together; amber rings close on how many names of a queue are untidy, on the rows of other as shipped, and on those with the names read; the result rises in, and amber rings close on its two halves', () => {
  const moments = momentsOf(beatOf('practice'));
  const first = settlesOn(track(moments, textOf(PRACTICE, 28, 342, true)), 342, 'the first line of the practice variation', true, 0.55);
  const second = settlesOn(track(moments, textOf(PRACTICE_READ, 28, 364, true)), 364, 'the second line of the practice variation', true, 0.55);
  const line = settlesOn(track(moments, textOf(PRACTICE_LINE, 28, 422, true)), 422, 'the result of the practice variation', true, 0.55);
  const untidy = closesOn(moments, AMBER, partBox(28, 342, 'practice: ', '4 of 12 answers name a queue untidily'), 'how many names of a queue are untidy');
  const asShipped = closesOn(moments, AMBER, partBox(28, 342, 'practice: 4 of 12 answers name a queue untidily; as shipped ', '9 rows have the label other'), 'the rows of other as shipped');
  const read = closesOn(moments, AMBER, partBox(28, 364, 'practice: with the names read whatever their capitals, blanks and full stops, ', '5 rows have it'), 'the rows of other with the names read');
  const same = closesOn(moments, AMBER, partBox(28, 422, 'practice: ', 'an untidy name of a queue is still that queue'), 'the first half of the result');
  const none = closesOn(moments, AMBER, partBox(28, 422, 'practice: an untidy name of a queue is still that queue, and ', 'an answer that names two queues places the ticket in none'), 'the second half of the result');
  assert.ok([[first, 0.4], [second, 0.4], [untidy, 1.2], [asShipped, 1.7], [read, 2.2], [line, 2.6], [same, 3.0], [none, 3.4]].every(([t, seconds]) => within(t, at('practice', seconds), 0.03)),
    'the two lines at 0.4, their rings at 1.2, 1.7 and 2.2, the result at 2.6, and its halves at 3.0 and 3.4');
  assert.equal(ringsOf(moments).length, 5, 'five rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN], [8, 6], 'a part comes 8 px into its place, and a ring closes in from 6 px out');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.answers, ...motion.dropped, ...motion.labels, ...motion.tickets, ...motion.shippedSays, ...motion.ruleSays, ...Object.values(motion.heads), ...Object.values(motion.texts)];
    assert.ok(values.length === 11 * 3 + 4 * 3 + 5 + 6 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
  assert.deepEqual([linesOf(trace), unnamedOf(trace), linesOf(trace).shipped.join(''), linesOf(trace).rule.join(''), `${READ_LEAD}${linesOf(trace).practice[2]}`],
    [{ shipped: ['as shipped: 4 rows dropped, 2 answers to give, and ', 'all 4 tickets go to a queue'], rule: ['with the rule: no row dropped, 3 answers to give, and ', '2 of 4 tickets go to a person'],
      practice: ['4 of 12 answers name a queue untidily', '9 rows have the label other', '5 rows have it'] }, [7, 8, 9, 10], SHIPPED_LINE, RULE_LINE, PRACTICE_READ], 'the pieces that the rings point into make up the lines that are drawn');
});

test('for other answers too every step ends on the picture at rest, and the rings follow the rows: every answer names a queue, one answer of each kind and one ticket, eleven answers with eight tickets, long texts that are cut, a label of another name, and the practice variation with other answers', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const practiced = (changed) => ({ practice: { ...data.practice, ...changed } });
  const variants = {
    none: other({ answers: ANSWERS.slice(0, 7) }),
    one: other({ queues: ['billing'], answers: [['refund now', 'billing'], ['a job here', 'none']], tickets: ['a job'] }),
    room: other({ queues: ['q1', 'q2', 'q3', 'q4', 'eightlet'], other: 'another1', answers: Array.from({ length: 11 }, (unused, number) => [`word${number} common`, number % 5 === 4 ? 'nothing' : (number < 10 ? `q${1 + (number % 4)}` : 'eightlet')]),
      tickets: Array.from({ length: 8 }, (unused, number) => `word${number} extra`) }),
    long: other({ answers: [['a ticket whose text is far too long for its place', 'none of these at all, I am afraid'], ['refund my order', 'billing']], tickets: ['a ticket that is much longer than the picture has room for'] }),
    longCaught: other({ queues: ['billing'], answers: [['refund now', 'billing'], ['a job here', 'none']], tickets: ['a job here and a job there and a job here'] }),
    renamed: other({ other: 'none', queues: ['pay', 'send'], answers: [['refund my order', 'pay'], ['parcel is late', 'send'], ['apply for the job', 'none'], ['the job is open', 'billing']], tickets: ['a job', 'my refund', 'late parcel'] }),
    once: other(practiced({ answers: [['refund', 'Billing'], ['parcel', 'none']], tickets: ['refund'] })),
    alone: other(practiced({ answers: [['refund', 'Billing']], tickets: ['refund'] })),
  };
  for (const some of Object.values(variants)) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const beatIn = (some, kind) => some.line.beats.find((beat) => beat.kind === kind);
  const atIn = (some, kind, seconds) => beatIn(some, kind).start + seconds;
  const stepOf = (some, kind) => momentsOf(beatIn(some, kind), some.of);
  // The rings of a step, each inside the picture.
  const count = (some, kind) => {
    const moments = stepOf(some, kind);
    moments.forEach(([t, drawnThen]) => drawnThen.paths.forEach((path) => assert.ok(path.box[0] >= 0 && path.box[2] <= W && path.box[1] >= 60 && path.box[3] <= H, `a ring inside the picture at ${t.toFixed(2)}`)));
    return ringsOf(moments).length;
  };
  assert.deepEqual(Object.fromEntries(Object.entries(variants).map(([name, some]) => [name, kinds.map((kind) => count(some, kind))])), {
    none: [0, 1, 0, 1, 1, 1, 5], one: [1, 1 + 1, 0, 1 + 2 + 1, 1 + 1, 1 + 1, 5], room: [2, 2 + 1, 0, 2 + 2 + 1, 2 + 1, 1 + 1, 5], long: [1, 1 + 1, 0, 1 + 1, 1 + 1, 1, 5], longCaught: [1, 1 + 1, 0, 1 + 2 + 1, 1 + 1, 1 + 1, 5], renamed: [2, 2 + 1, 0, 2 + 2 + 1, 2 + 1, 1 + 1, 5],
    once: [4, 5, 0, 9, 5, 3, 5], alone: [4, 5, 0, 9, 5, 3, 5] });
  // One answer of each kind and one ticket: the second row at 1.6, the ticket at 0.4, and each ring on its one part.
  const { one } = variants;
  const oneAnswers = stepOf(one, 'answers'), oneWhy = stepOf(one, 'why'), oneRule = stepOf(one, 'rule'), oneShipped = stepOf(one, 'shipped');
  assert.ok(within(settlesOn(track(oneAnswers, textOf('a job here', 28, 123)), 123, 'the second row'), atIn(one, 'answers', 1.6), 0.03) && within(closesOn(oneAnswers, INK, partBox(236, 123, '', 'none'), 'the one answer that names no queue'), atIn(one, 'answers', 3.0), 0.03)
    && within(settlesOn(track(oneShipped, textOf('a job', 560, 108)), 108, 'the one ticket'), atIn(one, 'shipped', 0.4), 0.03) && within(track(oneShipped, lineOf).at(-1)[1].h, 108 - 86 + 14)
    && within(closesOn(oneWhy, INK, partBox(28, 123, '', 'a job here'), 'the old ticket that was dropped'), atIn(one, 'why', 1.2), 0.03) && within(closesOn(oneWhy, RED, partBox(560, 108, '', 'a job'), 'the one new ticket'), atIn(one, 'why', 2.2), 0.03)
    && within(closesOn(oneWhy, RED, partBox(28, 386, 'as shipped: 1 row dropped, 1 answer to give, and ', 'the ticket goes to a queue'), 'where the one ticket goes'), atIn(one, 'why', 3.2), 0.03)
    && within(closesOn(oneRule, GREEN, partBox(840, 108, '', 'other'), 'the one ticket, which goes to a person'), atIn(one, 'rule', 0.8), 0.03)
    && within(closesOn(oneRule, GREEN, partBox(28, 404, 'with the rule: no row dropped, 2 answers to give, and ', '1 of 1 ticket goes to a person'), 'how many go to a person'), atIn(one, 'rule', 3.3), 0.03), 'one of each, at its moment');
  // Eleven answers and eight tickets: the rows that name no queue are the fifth and the tenth; the eighth ticket comes
  // at 1.45, and the line grows as long as eight tickets.
  const { room } = variants;
  const roomDropped = stepOf(room, 'dropped'), roomShipped = stepOf(room, 'shipped'), roomKept = stepOf(room, 'kept');
  assert.ok(within(closesOn(roomDropped, RED, partBox(352, Y(4), '', 'dropped'), 'the fifth row, dropped'), atIn(room, 'dropped', 0.4 + 2.4 * 4 / 11 + 0.4), 0.03) && within(closesOn(roomDropped, RED, partBox(352, Y(9), '', 'dropped'), 'the tenth row, dropped'), atIn(room, 'dropped', 0.4 + 2.4 * 9 / 11 + 0.4), 0.03)
    && within(settlesOn(track(roomShipped, textOf('word7 extra', 560, Y(7))), Y(7), 'the eighth ticket'), atIn(room, 'shipped', 0.4 + 1.2 * 7 / 8), 0.03) && within(track(roomShipped, lineOf).at(-1)[1].h, Y(7) - 86 + 14)
    && within(glides(track(roomKept, onTheWay('another1', GREEN, [236, Y(9)])), [236, Y(9)], [446, Y(9)], 'another1 on the tenth row'), atIn(room, 'kept', 0.4 + 2.4 * 9 / 11), 0.03)
    && within(closesOn(roomKept, GREEN, partBox(446, Y(9), '', 'another1'), 'another1 on the tenth row, as it lands'), atIn(room, 'kept', 0.4 + 2.4 * 9 / 11 + 0.6), 0.03)
    && within(closesOn(stepOf(room, 'rule'), GREEN, partBox(840, Y(4), '', 'another1'), 'the fifth ticket, which goes to a person'), atIn(room, 'rule', 0.4 + 1.6 * 4 / 8 + 0.4), 0.03), 'the rings follow the rows and the tickets');
  // Long texts: a ring closes on a text as it is cut in its column.
  const { long, longCaught } = variants;
  assert.ok(within(closesOn(stepOf(long, 'answers'), INK, partBox(236, 108, '', 'none of thes...'), 'a long answer, cut'), atIn(long, 'answers', 3.0), 0.03)
    && within(closesOn(stepOf(long, 'why'), INK, partBox(28, 108, '', 'a ticket whose text is fa...'), 'a long old ticket, cut'), atIn(long, 'why', 1.2), 0.03)
    && within(closesOn(stepOf(longCaught, 'why'), RED, partBox(560, 108, '', 'a job here and a job ther...'), 'a long new ticket that belongs to no queue, cut'), atIn(longCaught, 'why', 2.2), 0.03), 'the cut texts are rung');
  // A label of another name: it glides from an answer that is the name of no queue here, and is rung where it lands.
  const { renamed } = variants;
  const renamedKept = stepOf(renamed, 'kept');
  assert.ok([2, 3].every((row) => within(glides(track(renamedKept, onTheWay('none', GREEN, [236, Y(row)])), [236, Y(row)], [446, Y(row)], `none on row ${row + 1}`), atIn(renamed, 'kept', 0.4 + 2.4 * row / 4), 0.03)
    && within(closesOn(renamedKept, GREEN, partBox(446, Y(row), '', 'none'), `none on row ${row + 1}, as it lands`), atIn(renamed, 'kept', 0.4 + 2.4 * row / 4 + 0.6), 0.03))
    && within(glides(track(renamedKept, onTheWay('pay', DIM, [236, Y(0)])), [236, Y(0)], [446, Y(0)], 'pay, a queue'), atIn(renamed, 'kept', 0.4), 0.03), 'none glides from what the teacher said, and so does pay, past its own name');
  // The practice variation with other answers: the rings follow its words.
  const { once, alone } = variants;
  const oncePractice = stepOf(once, 'practice'), alonePractice = stepOf(alone, 'practice');
  assert.ok(within(closesOn(oncePractice, AMBER, partBox(28, 342, 'practice: ', '1 of 2 answers name a queue untidily'), 'one untidy name of two'), atIn(once, 'practice', 1.2), 0.03)
    && within(closesOn(oncePractice, AMBER, partBox(28, 342, 'practice: 1 of 2 answers name a queue untidily; as shipped ', '2 rows have the label other'), 'two rows of other as shipped'), atIn(once, 'practice', 1.7), 0.03)
    && within(closesOn(oncePractice, AMBER, partBox(28, 364, READ_LEAD, '1 row has it'), 'one row of other with the names read'), atIn(once, 'practice', 2.2), 0.03)
    && within(closesOn(alonePractice, AMBER, partBox(28, 342, 'practice: ', '1 of 1 answer names a queue untidily'), 'one untidy name of one'), atIn(alone, 'practice', 1.2), 0.03)
    && within(closesOn(alonePractice, AMBER, partBox(28, 364, READ_LEAD, '0 rows have it'), 'no row of other with the names read'), atIn(alone, 'practice', 2.2), 0.03), 'the rings follow the words of the practice variation');
});

test('a ring is measured in the size of the texts, by the canvas where it can measure, and counted in signs where it cannot', () => {
  const fonts = [];
  const measuring = { font: '13px serif', measureText(text) { fonts.push(this.font); return { width: [...text].length * 7 }; } };
  assert.deepEqual([widthOf(measuring, 'abcd'), fonts, measuring.font], [28, ['10.5px ui-monospace, Menlo, Consolas, monospace'], '10.5px ui-monospace, Menlo, Consolas, monospace']);
  assert.ok(within(widthOf({ measureText: () => undefined }, 'abcd'), 4 * CHAR) && within(widthOf({ measureText: () => undefined }, '\u{1f600}\u{1f600}'), 2 * CHAR) && CHAR === 6.3, 'counted in signs, a sign 6.3 px wide');
  // Drawn on a canvas that measures each sign 7 px wide, a ring spans the measured part.
  const boxes = [];
  let at_ = null;
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'measureText' ? (text) => ({ width: [...text].length * 7 }) : (name === 'rect' ? (x, y, w, h) => { at_ = [x, y, w, h]; } : (name === 'stroke' ? () => boxes.push(at_) : () => undefined))),
    set: () => true,
  });
  drawScene(ctx, scene(at('why', 3.2 + 0.32)));
  const box = boxes.find((one) => within(one[1], 386 - 11, 1e-6));
  assert.ok(box && within(box[0], 28 + 'as shipped: 4 rows dropped, 2 answers to give, and '.length * 7 - 2, 1e-6) && within(box[2], 'all 4 tickets go to a queue'.length * 7 + 4, 1e-6), 'the ring on where the tickets go spans its measured part');
});
