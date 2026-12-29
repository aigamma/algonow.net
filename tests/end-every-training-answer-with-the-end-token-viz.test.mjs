// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, asShipped, byTheRule, refusal, learn, follow, reply, rowShipped, rowAnswer, several, times, ending, how, followed, X_NOTE, STEP, ROWS, REPLY, TABLE, CALL, W, H, DROP, CLOSE_IN }
  from '../scenarios/end-every-training-answer-with-the-end-token/visuals/endTokenModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const at = (relative) => new URL(`../scenarios/end-every-training-answer-with-the-end-token/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('answers.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const fine = (value) => Math.round(value * 1000) / 1000;
const END = '<end>', START = '<start>';
const ROWS_OF = expected.rows, ONE = expected.replies[0];
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes.
function recorder() {
  const calls = new Set();
  const written = [], rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The picture at rest at a moment: every part that is there, in its place, as a reader with motion off sees it.
const still = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, { ...of(seconds), motion: undefined }); return out; };
// Places in the picture, worked out here. A token begins 6.6 units after the place of every character before it.
// A training row stands on a line of its own, 17 units under the one before, from 90 on, and begins at 28. The
// tokens of a reply begin at 124, and those of the practice reply at 190.
const rowY = (place) => 90 + 17 * place;
const tokenX = (list, place, from) => fine(from + 6.6 * list.slice(0, place).reduce((sum, token) => sum + token.length + 1, 0));
const lineOf = (list, from, y, colorOf) => list.map((token, place) => [token, tokenX(list, place, from), y, colorOf(place)]);
const texts = (picture, test_) => picture.written.filter(test_).map((entry) => [entry.text, fine(entry.x), entry.y, entry.color]);
const rowTexts = (picture) => texts(picture, (entry) => entry.y >= 90 && entry.y < 180 && entry.x < 460);
const marks = (picture) => picture.rects.filter((rect) => rect.h === 2 && rect.y < 200).map((rect) => [fine(rect.x), rect.y, fine(rect.w), rect.color]);
const notes = (picture) => texts(picture, (entry) => entry.x === 470);
const onLine = (picture, y) => texts(picture, (entry) => entry.y === y);
const tableColumn = (picture, x) => texts(picture, (entry) => entry.x === x && entry.y >= 286 && entry.y < 360).map((entry) => [entry[0], entry[2], entry[3]]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const wantedRows = (count, ends) => ROWS_OF.slice(0, count).flatMap((row, place) => [...lineOf(row, 28, rowY(place), () => DIM), ...(place < ends ? [[END, tokenX([...row, END], row.length, 28), rowY(place), GREEN]] : [])]);
const wantedMarks = ROWS_OF.flatMap((row, place) => row.map((token, which) => [token, which]).filter(([token]) => token === '.').map(([, which]) => [tokenX(row, which, 28), rowY(place) + 3, fine(6.6 - 1), INK]));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.rows.map((row) => row.length), trace.after, trace.refused, trace.replies.map((row) => [row.first, row.shipped.length, row.shippedStops, row.ruled.length, row.ruledStops]), trace.stopped, trace.practice.shipped.after, trace.practice.answer.after,
    trace.practice.shipped.reply.join(' '), trace.practice.answer.reply.join(' ')],
    [[9, 6, 9, 7, 9, 8], { shipped: [['choose', 2]], ruled: [['<end>', 6], ['choose', 2]] }, 'row 0 does not end with <end>', [['reset', 16, false, 9, true], ['refunds', 16, false, 6, true], ['open', 16, false, 6, true], ['the', 16, false, 5, true], ['your', 16, false, 8, true]],
      { shipped: 0, ruled: 5 }, [['user:', 4], ['<end>', 2]], [['<end>', 6]], 'assistant: open the sign in page . user: how do i reset my password assistant: open', 'assistant: open the sign in page .']);
  // The parts of the port, on seeded rows: every count of the table is a pair of neighbours in the rows, the most
  // frequent follower has the highest count and was seen first among equals, a reply never passes its limit and
  // says truly whether it ended on the end token, and a set of the rule passes the check where what shipped does not.
  const next = seeded(1291);
  const words = ['open', 'the', 'page', 'key', 'is', 'sent', 'choose', 'card', '.'];
  for (let round = 0; round < 150; round += 1) {
    const answers = Array.from({ length: 1 + Math.floor(next() * 6) }, () => Array.from({ length: 1 + Math.floor(next() * 9) }, () => words[Math.floor(next() * words.length)]).join(' '));
    const shipped = asShipped(answers), ruled = byTheRule(answers, END), table = learn(ruled, START);
    let pairs = 0;
    for (const row of ruled) pairs += row.length;
    assert.deepEqual([[...table.values()].reduce((sum, after) => sum + [...after.values()].reduce((a, b) => a + b, 0), 0), refusal(ruled, END), refusal(shipped, END) !== null, ruled.every((row, place) => row.slice(0, -1).join(' ') === shipped[place].join(' '))], [pairs, null, true, true], `round ${round}`);
    for (const [token, after] of table) {
      const best = follow(table, token), counts = [...after.values()], most = Math.max(...counts);
      assert.deepEqual([after.get(best), [...after.keys()][counts.indexOf(most)]], [most, best], `the follower of ${token}, round ${round}`);
    }
    const limit = 1 + Math.floor(next() * 20);
    const [tokens, stops] = reply(table, ruled[0][0], limit, END);
    assert.ok(tokens.length <= limit && !tokens.includes(END) && tokens[0] === ruled[0][0] && (stops ? follow(table, tokens[tokens.length - 1]) === END : true) && tokens.every((token, place) => place === 0 || follow(table, tokens[place - 1]) === token), `the reply, round ${round}`);
  }
  const table = learn(byTheRule(data.answers, END), START);
  assert.deepEqual([asShipped(['a  b .']), byTheRule(['a .'], END), refusal([['a', END], []], END), refusal([['a', END], ['a', END, 'b', END]], END), refusal([['a', END, 'b']], END), refusal([[END, 'a', END]], END), refusal([], END), [...table.get('.')], follow(table, '.'), follow(table, START), follow(table, 'the'), follow(table, END),
    follow(table, 'never seen'), follow(new Map([['a', new Map([['b', 2], ['c', 2], ['d', 3]])]]), 'a'), follow(new Map([['a', new Map([['b', 2], ['c', 2]])]]), 'a'), reply(table, 'refunds', 16, END), reply(table, 'refunds', 6, END), reply(table, 'never seen', 16, END), reply(table, 'refunds', 1, END),
    rowShipped([['user', 'hi'], ['assistant', 'yes .']], END), rowAnswer([['user', 'hi'], ['assistant', 'yes .'], ['user', 'ok']], END), rowAnswer([], END), several(1, 'token', 'tokens'), several(9, 'token', 'tokens'), times([['choose', 2]]), times([['<end>', 6], ['choose', 1]]), times([]),
    ending(['a'], true, 16), ending(['a'], false, 16), ending(Array(16).fill('a'), false, 16), how({ stops: true, reply: ['a'] }, 16), how({ stops: false, reply: ['a'] }, 16), how({ stops: false, reply: Array(16).fill('a') }, 16), followed(trace).first],
    [[['a', 'b', '.']], [['a', '.', '<end>']], 'row 1 does not end with <end>', 'row 1 has <end> before its end', 'row 0 does not end with <end>', 'row 0 has <end> before its end', null, [['<end>', 6], ['choose', 2]], '<end>', 'open', 'sign', null, null, 'd', 'b',
      [['refunds', 'take', 'five', 'business', 'days', '.'], true], [['refunds', 'take', 'five', 'business', 'days', '.'], false], [['never seen'], false], [['refunds'], false], ['user:', 'hi', 'assistant:', 'yes', '.', '<end>'], ['user:', 'hi', 'assistant:', 'yes', '.', '<end>', 'user:', 'ok'], [],
      '1 token', '9 tokens', 'choose 2 times', '<end> 6 times, choose 1 time', 'nothing', 'stops by itself', 'nothing follows', 'cut off at 16 tokens', 'stops', 'ends', 'is cut off', 'reset']);
  // Other inputs, on which the words fall another way: a limit of 6 tokens, one answer alone, answers of several
  // steps, and a conversation of one exchange.
  const short = other({ limit: 6 }), single = other({ answers: ['refunds take five business days .'] }), steps = other({ answers: ['open the page . choose a card . save it .', 'open the page . choose a seat .'] }), solo = other({ talks: [[['user', 'where is it'], ['assistant', 'on the page .']]] });
  const last = (some) => drawn(999, some.of);
  assert.deepEqual([short.traced.stopped, short.traced.replies.map((row) => [row.ruled.length, row.ruledStops]), short.words.includes('So a reply that begins with reset does not stop. It goes on, until the limit of 6 tokens cuts it off.'), short.words.includes('The same reply with the rule is still cut off at the limit of 6 tokens.'),
    short.words.includes('the model answers and then goes on. With an end token after every answer, the reply is cut off after 6 tokens.'), onLine(last(short), 242).slice(-1), tableColumn(last(short), 430).map((entry) => [entry[0], entry[2]]), results(last(short))[1].text],
    [{ shipped: 0, ruled: 1 }, [[6, false], [6, false], [6, false], [5, true], [6, false]], true, true, true, [['cut off at 6 tokens', tokenX([...short.traced.replies[0].ruled, 'x'], 6, 124), 242, RED]],
      [['6 tokens, cut off', RED], ['6 tokens, cut off', RED], ['6 tokens, cut off', RED], ['5 tokens, stops', GREEN], ['6 tokens, cut off', RED]], 'with the rule: 1 of 5 replies stops by itself, after the end token that every row now ends with'],
    'a limit of 6 tokens: only the shortest reply stops by itself, the others are cut off with the rule too, and they are red');
  assert.deepEqual([single.traced.after.shipped, single.traced.replies.map((row) => [row.shipped.length, row.shippedStops, row.ruledStops]), single.words.includes('After a period, the rows as shipped have nothing at all: no row says that an answer is over.'),
    single.words.includes('A reply that begins with refunds ends after 6 tokens, because the table has nothing after its last token. That is not a model that stops: it is one that knows nothing more.'), onLine(last(single), 222).slice(-1).map((entry) => entry[0]),
    tableColumn(last(single), 240).map((entry) => entry[0]), notes(last(single)).map((entry) => entry[0]), results(last(single))[0].text],
    [[], [[6, false, true]], true, true, ['nothing follows'], ['6 tokens, nothing follows'], ['after a period comes', 'as shipped: nothing', 'the rule: <end> 1 time', 'the check on what shipped: row 0 does not end with <end>'],
      'as shipped: 0 of 1 reply stop by themselves; 0 are cut off at the limit of 16 tokens'],
    'one answer alone: as shipped the table has nothing after the period, and the reply ends because the model knows nothing more, which the picture does not call stopping');
  assert.deepEqual([steps.traced.stopped, steps.traced.after.ruled, steps.words.includes('After a period, the rows as shipped have choose 2 times, save 1 time, and nothing else'), steps.words.includes('Now a period is followed by choose 2 times, save 1 time, <end> 2 times.'),
    steps.words.includes('The same reply with the rule is still cut off at the limit of 16 tokens.'), solo.traced.practice.shipped.stops, solo.words.includes('the model answers and then stops, since no row here has a second answer. With an end token after every answer, the reply stops after 5 tokens.'),
    onLine(last(solo), 364).map((entry) => entry[3]), results(last(solo))[2].text],
    [{ shipped: 0, ruled: 0 }, [['choose', 2], ['save', 1], ['<end>', 2]], true, true, true, true, true, [AMBER, AMBER, AMBER, AMBER, AMBER, AMBER], 'practice: an end token after every answer: the reply stops after 5 tokens; one for a conversation: it stops after 5'],
    'answers of several steps: another step follows a period as often as the end token, and the most frequent token never ends the reply; a conversation of one exchange: one end token is enough, and nothing in the practice line is red');
  for (const some of [short, single, steps, solo]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.end, data.start, data.limit, data.answers.length, data.answers[1], data.talks.length], ['<end>', '<start>', 16, 6, 'refunds take five business days .', 2], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'table', 'shipped', 'rule', 'stops', 'all', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["Orbit's training rows: 6 answers of the support team, each as its tokens and nothing after them.", 'After a period, the rows as shipped have choose 2 times, and nothing else: no row says that an answer is over.',
    'So a reply that begins with reset does not stop. After its period the model goes on with choose, and on, until the limit of 16 tokens cuts it off.', 'Now a period is followed by <end> 6 times, choose 2 times. And a check refuses the rows that shipped: row 0 does not end with <end>.',
    'The same reply with the rule: reset your password on the sign in page . and then the end token. The model stops by itself after 9 tokens.', 'Of 5 replies, one for every first word of the rows, 0 stop by themselves as shipped, and 5 with the rule.',
    'With one end token after its last turn, the model answers and then writes the next question of the user itself. With an end token after every answer, the reply stops after 7 tokens.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['as shipped: 6 answers, and the set is refused by the check: row 0 does not end with <end>', 'the rule: 6 answers, each with <end> after its last word', 'reset                      16 tokens, cut off  9 tokens, stops', 'the                        16 tokens, cut off  5 tokens, stops',
    'as shipped: reset your password on the sign in page . choose update card . choose update card', 'the rule: reset your password on the sign in page .\n', 'replies that stop by themselves: 0 of 5 as shipped, 5 of 5 with the rule\nOK']) assert.ok(output.includes(printed), printed);
  for (const printed of ['a conversation of three exchanges: 3 end tokens', 'a reply: assistant: open the sign in page . (7 tokens, stops)']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the training rows stand token by token, a bar marks every period, and as shipped only one word ever follows one', () => {
  const start = drawn(endOf('start'));
  assert.deepEqual([rowTexts(start), texts(start, (entry) => entry.y === 72), marks(start), notes(start)], [wantedRows(6, 0), [['training rows', 28, 72, DIM]], [], []], 'six rows of dim tokens, and nothing after the last token of a row');
  const some = beatOf('start').start + 0.3 + 0.8;
  assert.deepEqual([scene(some).rows, rowTexts(still(some))], [3, wantedRows(3, 0)], 'the rows come one after another');
  const table = drawn(endOf('table'));
  assert.deepEqual([marks(table), notes(table), rowTexts(table).length, ROWS_OF.flat().filter((token) => token === '.').length],
    [wantedMarks, [['after a period comes', 470, 72, DIM], ['as shipped: choose 2 times', 470, 90, RED]], 48, 8], 'eight periods, each with a bar under it; after six of them a row ends, and after the other two comes choose');
  assert.deepEqual([marks(still(beatOf('table').start + 1.2)).length, notes(still(beatOf('table').start + 1.2)).length], [8, 0], 'the periods are marked before the count is written');
  assert.deepEqual([tokenX(ROWS_OF[0], 1, 28), tokenX(ROWS_OF[0], 8, 28), tokenX(ROWS_OF[2], 4, 28), STEP, ROWS, 28 + 6.6 * 50 < 470], [67.6, 292, 173.2, 6.6, { head: 72, first: 90, row: 17, after: 470 }, true]);
});

test('a reply as shipped goes on until the limit cuts it off, and with the end token in every row it stops by itself', () => {
  const half = beatOf('shipped').start + 0.3 + 1.5;
  assert.deepEqual([scene(half).shippedReply, onLine(still(half), 222)], [8, [['as shipped', 28, 222, RED], ...lineOf(ONE.shipped.slice(0, 8), 124, 222, () => INK)]], 'the reply is written token by token');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([onLine(shipped, 204), onLine(shipped, 222), onLine(shipped, 242).length, ONE.shipped.slice(9).join(' ')],
    [[['a reply that begins with reset', 28, 204, DIM]], [['as shipped', 28, 222, RED], ...lineOf(ONE.shipped, 124, 222, () => INK), ['cut off at 16 tokens', tokenX([...ONE.shipped, 'x'], 16, 124), 222, RED]], 0, 'choose update card . choose update card'],
    'sixteen tokens: the first answer, and then one step of another answer, twice over, until the limit');
  assert.deepEqual([onLine(still(beatOf('shipped').start + 3.7), 222).length, scene(beatOf('shipped').start + 3.7).shippedReply], [17, 16], 'the note about the limit comes after the last token');
  const rule = drawn(endOf('rule'));
  assert.deepEqual([rowTexts(rule), notes(rule), marks(rule).length],
    [wantedRows(6, 6), [['after a period comes', 470, 72, DIM], ['as shipped: choose 2 times', 470, 90, RED], ['the rule: <end> 6 times, choose 2 times', 470, 108, GREEN], ['the check on what shipped: row 0 does not end with <end>', 470, 134, RED]], 8],
    'the end token stands in green after the last token of every row, and now it follows a period three times as often as another step');
  const part = beatOf('rule').start + 0.3 + 0.6;
  assert.deepEqual([scene(part).ends, rowTexts(still(part)).filter((entry) => entry[0] === END).length, notes(still(part)).length], [3, 3, 2], 'the end tokens come row by row, and the count after the last');
  const stops = drawn(endOf('stops'));
  const endAt = tokenX([...ONE.ruled, END], 9, 124);
  assert.deepEqual([onLine(stops, 242)], [[['the rule', 28, 242, GREEN], ...lineOf(ONE.ruled, 124, 242, () => INK), [END, endAt, 242, GREEN], ['stops by itself', tokenX([...ONE.ruled, END, 'x'], 10, 124), 242, GREEN]]], 'nine tokens, the end token in green, and the note that the model stopped');
  const before = beatOf('stops').start + 0.3 + 1.8 * 8.5 / 10;
  assert.deepEqual([scene(before).ruledReply, onLine(still(before), 242).length, onLine(still(beatOf('stops').start + 2.4), 242).length], [9, 10, 11], 'the end token comes after the last word of the reply, and the note after the end token');
  assert.deepEqual([REPLY, 124 + 6.6 * 82 + 21 * 6.3 * 1.1 < W, 28 + 10 * 6.3 * 1.1 < 124], [{ head: 204, shipped: 222, ruled: 242, left: 124 }, true, true]);
});

test('a table gives every reply both ways, and the practice line a model that writes the turn of the user', () => {
  const all = drawn(endOf('all'));
  assert.deepEqual([onLine(all, 270), tableColumn(all, 28), tableColumn(all, 240), tableColumn(all, 430), results(all).map((entry) => [entry.text, entry.color])],
    [[['a reply that begins with', 28, 270, DIM], ['as shipped', 240, 270, RED], ['with the rule', 430, 270, GREEN]], expected.replies.map((row, place) => [row.first, 286 + 14 * place, place === 0 ? INK : DIM]),
      expected.replies.map((row, place) => [`${row.shipped.length} tokens, cut off`, 286 + 14 * place, RED]), expected.replies.map((row, place) => [`${row.ruled.length} tokens, stops`, 286 + 14 * place, GREEN]),
      [['as shipped: 0 of 5 replies stop by themselves; 5 are cut off at the limit of 16 tokens', RED], ['with the rule: 5 of 5 replies stop by themselves, after the end token that every row now ends with', GREEN]]],
    'five replies: 16 tokens and cut off as shipped, and 9, 6, 6, 5, and 8 tokens with the rule');
  const part = beatOf('all').start + 0.3 + 0.4;
  assert.deepEqual([scene(part).shippedRows, tableColumn(still(part), 240).length, tableColumn(still(part), 430).length, results(still(part)).length], [3, 3, 0, 0], 'the column as shipped fills first, and its result comes after its last row');
  assert.deepEqual([tableColumn(still(beatOf('all').start + 2.0), 430).length, results(still(beatOf('all').start + 2.0)).map((entry) => entry.color)], [2, [RED]], 'the column of the rule comes after the result as shipped');
  const practice = drawn(endOf('practice'));
  const said = expected.practice.shipped.reply;
  assert.deepEqual([onLine(practice, 364), said.indexOf('.'), said.slice(7, 10), results(practice).map((entry) => [entry.text, entry.color])[2]],
    [[['practice, one end token:', 28, 364, AMBER], ...lineOf(said, 190, 364, (place) => (place > 6 ? RED : AMBER))], 6, ['user:', 'how', 'do'], ['practice: an end token after every answer: the reply stops after 7 tokens; one for a conversation: it is cut off after 16', AMBER]],
    'the answer of the assistant in amber up to its period, and after it, in red, a question of the user that the model wrote itself');
  const half = beatOf('practice').start + 0.4 + 1.0;
  assert.deepEqual([scene(half).practiceReply, onLine(still(half), 364).length, results(still(half)).length], [8, 9, 2], 'the practice reply is written token by token, and its result comes after the last');
  assert.deepEqual([TABLE, CALL, 190 + 6.6 * 84 < W, 430 + 15 * 6.3 * 1.1 < W, 240 + 18 * 6.3 * 1.1 < 430, 28 + 24 * 6.3 * 1.1 < 240], [{ head: 270, first: 286, row: 14, shipped: 240, ruled: 430 }, { y: 364, left: 190 }, true, true, true, true]);
});

test('the steps come in order: the rows, the periods, a reply as shipped, the end tokens, the reply again, all replies, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.rows, now.shippedReply, now.ends, now.ruledReply, now.shippedRows, now.ruledRows, now.practiceReply].every((count) => Number.isInteger(count) && count >= 0) && now.rows <= 6 && now.shippedReply <= 16 && now.ends <= 6 && now.ruledReply <= 10 && now.practiceReply <= 16, where);
    if (now.periods > 0) assert.equal(now.rows, 6, where);
    if (now.shippedAfter > 0) assert.equal(now.periods, 1, where);
    if (now.shippedReply > 0) assert.equal(now.shippedAfter, 1, where);
    if (now.cutOff > 0) assert.equal(now.shippedReply, 16, where);
    if (now.ends > 0) assert.equal(now.cutOff, 1, where);
    if (now.ruledAfter > 0) assert.equal(now.ends, 6, where);
    if (now.checkLine > 0) assert.equal(now.ruledAfter, 1, where);
    if (now.ruledReply > 0) assert.equal(now.checkLine, 1, where);
    if (now.stopsNote > 0) assert.equal(now.ruledReply, 10, where);
    if (now.shippedRows > 0) assert.equal(now.stopsNote, 1, where);
    if (now.shippedLine > 0) assert.equal(now.shippedRows, 5, where);
    if (now.ruledRows > 0) assert.equal(now.shippedLine, 1, where);
    if (now.ruleLine > 0) assert.equal(now.ruledRows, 5, where);
    if (now.practiceReply > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practiceReply, 16, where);
  }
  // At every moment the picture agrees with itself: the tokens of every row that has come, an end token for every
  // row that has had its turn, as many tokens of each reply as were written, a cell for every reply in the table,
  // and each result with its step.
  const tokensIn = (count) => ROWS_OF.slice(0, count).reduce((sum, row) => sum + row.length, 0);
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = still(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([rowTexts(picture).filter((entry) => entry[0] !== END).length, rowTexts(picture).filter((entry) => entry[0] === END).length, marks(picture).length], [tokensIn(now.rows), now.ends, now.periods > 0 ? 8 : 0], where);
    assert.deepEqual([onLine(picture, 222).length, onLine(picture, 242).length], [now.shippedReply > 0 ? 1 + now.shippedReply + (now.cutOff > 0 ? 1 : 0) : 0, now.ruledReply > 0 ? 1 + now.ruledReply + (now.stopsNote > 0 ? 1 : 0) : 0], where);
    assert.deepEqual([notes(picture).length, tableColumn(picture, 240).length, tableColumn(picture, 430).length], [(now.shippedAfter > 0 ? 2 : 0) + (now.ruledAfter > 0 ? 1 : 0) + (now.checkLine > 0 ? 1 : 0), now.shippedRows, now.ruledRows], where);
    assert.equal(onLine(picture, 364).length, now.practiceReply > 0 ? 1 + now.practiceReply : 0, where);
    assert.deepEqual([texts(picture, (entry) => entry.y === 72 && entry.x === 28).length, onLine(picture, 204).length, onLine(picture, 270).length], [now.rows > 0 ? 1 : 0, now.shippedReply > 0 ? 1 : 0, (now.shippedRows > 0 ? 2 : 0) + (now.ruledRows > 0 ? 1 : 0)], where);
    assert.equal(results(picture).length, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), where);
  }
});

test('the final scene holds the rows with their end tokens, the reply both ways, the table, the practice line, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.rows, now.periods, now.shippedAfter, now.shippedReply, now.cutOff, now.ends, now.ruledAfter, now.checkLine, now.ruledReply, now.stopsNote, now.shippedRows, now.shippedLine, now.ruledRows, now.ruleLine, now.practiceReply, now.practiceLine];
  assert.deepEqual(fields(end), [6, 1, 1, 16, 1, 6, 1, 1, 10, 1, 5, 1, 5, 1, 16, 1]);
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
  for (const needs of ['fillRect', 'fillText']) assert.ok(calls.has(needs), needs);
  const said = written.map((entry) => entry.text);
  for (const text of ['a model that never saw an answer end: where does its reply stop?', 'the training rows, what follows a period in them, and a reply, token by token', 'as shipped: 0 of 5 replies stop by themselves; 5 are cut off at the limit of 16 tokens',
    'with the rule: 5 of 5 replies stop by themselves, after the end token that every row now ends with', 'practice: an end token after every answer: the reply stops after 7 tokens; one for a conversation: it is cut off after 16', 'a period', 'as shipped: no end', 'the rule: the end token',
    'practice: a conversation']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 449, 18, 2, INK], [140, 444, 18, 6, RED], [330, 444, 18, 6, GREEN], [560, 444, 18, 6, AMBER]], [['a period', 54, DIM], ['as shipped: no end', 165, DIM], ['the rule: the end token', 355, DIM], ['practice: a conversation', 585, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 585 + 24 * 6.3 * 1.1 < W, 355 + 23 * 6.3 * 1.1 < 560, 165 + 18 * 6.3 * 1.1 < 330], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const when = (kind, seconds) => beatOf(kind).start + seconds;
const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat, of = scene) => {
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
// A text that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming in; gives when it was first drawn.
const settles = (frames, find, rest, what, below = false, soon = 0.5) => {
  const items = frames.map(([t, picture]) => [t, picture.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(below ? values.map((y) => -y) : values, what);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  return items[0][0];
};
// A text that fades in from nearly nothing to full, never back.
const fades = (frames, find, what) => {
  const alphas = frames.map(([, picture]) => picture.texts.find((item) => item.alpha > 0 && find(item))).filter(Boolean).map((item) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
};
// A bar that grows: its length in each frame where it is drawn, from under a third of its full length to all of it,
// smoothly. Gives when it was first drawn and when it was whole.
const growing = (frames, find, length, full, what) => {
  const items = frames.map(([t, picture]) => [t, picture.rects.find(find)]).filter(([, rect]) => rect);
  const values = items.map(([, rect]) => length(rect));
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values, what);
  assert.ok(values[0] < full / 3 && within(values.at(-1), full, 1e-6) && howMany(values) >= 5, `${what} grows to its full length`);
  smooth(values, what);
  return [items[0][0], items.find(([, rect]) => within(length(rect), full, 1e-6))[0]];
};
// A ring that closes in on a box from CLOSE_IN px out, in its colour, and fades once it has closed; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = frames.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  assert.ok(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0] <= 0.35, `the ring on ${what} has closed within 0.35 seconds of coming in`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  return items[0][0];
};
// The rings drawn in a step, each once, by colour and centre: a centre within half a pixel of one already found is the
// same ring, whatever the rounding of its sides.
const ringsOf = (frames) => {
  const seen = [];
  for (const [, picture] of frames) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// Worked out here, where the canvas cannot measure and a sign is CHAR wide: the box of a run of tokens of a line, from
// the left of the first to the right of the last, 2 px out; of a part of a line of text, `pad` px out; and of a column
// of cells of the table, 4 px out.
const CHAR = 6.3;
const runBox = (list, from, to, x, y) => { const left = tokenX(list, from, x), right = tokenX(list, to, x) + list[to].length * CHAR; return [left - 2, y - 11, right - left + 4, 15]; };
const partBox = (x, y, before, text, pad) => [x + before.length * CHAR - pad, y - 11, text.length * CHAR + 2 * pad, 15];
const columnBox = (from, to, x, cells) => [x - 4, 286 + 14 * from - 11, Math.max(...cells.map((cell) => cell.length)) * CHAR + 8, 14 * (to - from) + 15];
// A text of a line that drops into its place: found by its text and its place, anywhere from DROP px above it.
const dropping = (text, x, y) => (item) => item.text === text && within(item.x, x, 1e-6) && item.y <= y && item.y >= y - DROP;
// In every frame, the texts of a line are all where they rest: they stand still.
const stands = (frames, x0, x1, y) => frames.every(([, picture]) => picture.texts.filter((item) => item.x >= x0 && item.x < x1 && Math.abs(item.y - y) < 7).every((item) => item.y === y));

test('in motion each training row drops into its line as it fades in, one after another from the top, every token of the row with it, and nothing is ringed yet', () => {
  const frames = framesOf(beatOf('start'));
  const came = ROWS_OF.map((row, place) => {
    const y = rowY(place);
    const own = settles(frames, dropping(row[0], 28, y), y, `row ${place}`);
    fades(frames, dropping(row[0], 28, y), `row ${place}`);
    const last = row.length - 1;
    assert.ok(within(settles(frames, dropping(row[last], tokenX(row, last, 28), y), y, `the last token of row ${place}`), own), `the tokens of row ${place} drop together`);
    assert.ok(frames.every(([, picture]) => new Set(picture.texts.filter((item) => item.alpha > 0 && item.x < 460 && item.y <= y && item.y >= y - DROP).map((item) => item.y)).size <= 1), `every token of row ${place} is at one height`);
    return own;
  });
  oneWay(came, 'the rows, from the top');
  assert.ok(howMany(came) === 6 && within(came[0], when('start', 0.3), 0.03), 'the rows come one after another, the first as the step begins to fill');
  assert.ok(within(settles(frames, dropping('training rows', 28, 72), 72, 'the name of the rows'), came[0]), 'the name of the rows drops with the first');
  assert.equal(ringsOf(frames).length, 0, 'no ring in this step');
});

test('in motion the marks under the periods grow from their left together, the count as shipped drops in, and red rings close on the two places where another step follows a period and on what that comes to; then on the last token of every row, with nothing after it', () => {
  const frames = framesOf(beatOf('table'));
  const periods = ROWS_OF.flatMap((row, place) => row.map((token, which) => [token, which]).filter(([token]) => token === '.').map(([, which]) => [place, which]));
  const grown = periods.map(([place, which]) => growing(frames, (rect) => rect.h === 2 && rect.color === INK && within(rect.x, tokenX(ROWS_OF[place], which, 28), 1e-6) && rect.y === rowY(place) + 3, (rect) => rect.w, 6.6 - 1, `the mark under the period of row ${place}, token ${which}`));
  assert.ok(periods.length === 8 && grown.every(([first, whole]) => within(first, when('table', 0.3), 0.03) && within(whole, when('table', 0.8), 0.03)), 'the eight marks grow together, as the step begins, and are whole half a second later');
  const count = settles(frames, dropping('as shipped: choose 2 times', 470, 90), 90, 'the count as shipped');
  fades(frames, dropping('as shipped: choose 2 times', 470, 90), 'the count as shipped');
  assert.ok(within(settles(frames, dropping('after a period comes', 470, 72), 72, 'the name of the counts'), count), 'the name of the counts drops with the count');
  const follows = periods.filter(([place, which]) => which + 1 < ROWS_OF[place].length);
  const red = follows.map(([place, which]) => closesOn(frames, RED, runBox(ROWS_OF[place], which, which + 1, 28, rowY(place)), `the period of row ${place} and ${ROWS_OF[place][which + 1]} after it`));
  const said = closesOn(frames, RED, partBox(470, 90, 'as shipped: ', 'choose 2 times', 2), 'what follows a period as shipped');
  assert.ok(follows.length === 2 && red.every((ring) => within(ring, said)) && said > count + 0.5, 'the two places and what they come to are ringed together, once the count is in place');
  const ends = ROWS_OF.map((row, place) => closesOn(frames, RED, runBox(row, row.length - 1, row.length - 1, 28, rowY(place)), `the last token of row ${place}`));
  assert.ok(ends.every((ring) => within(ring, ends[0])) && ends[0] > said + 0.9, 'then the last token of every row, all together');
  assert.ok(ROWS_OF.every((row, place) => stands(frames, 28, 460, rowY(place))), 'the rows stand still');
  assert.equal(ringsOf(frames).length, 9, 'nine rings in this step');
});

test('in motion the reply as shipped is written token by token, each dropping into its place as it fades in; a red ring closes on its period and the token after it once that is in, then on all it says after its period; and the note of the limit drops in after its last token', () => {
  const frames = framesOf(beatOf('shipped'));
  const came = ONE.shipped.map((token, place) => {
    const own = settles(frames, dropping(token, tokenX(ONE.shipped, place, 124), 222), 222, `token ${place} of the reply as shipped`);
    fades(frames, dropping(token, tokenX(ONE.shipped, place, 124), 222), `token ${place} of the reply as shipped`);
    return own;
  });
  oneWay(came, 'the tokens, from the left');
  assert.ok(howMany(came) === 16 && within(came[0], when('shipped', 0.3), 0.03), 'one token after another, the first as the step begins to fill');
  assert.ok(within(settles(frames, dropping('as shipped', 28, 222), 222, 'the name of the reply'), came[0]) && within(settles(frames, dropping('a reply that begins with reset', 28, 204), 204, 'what the reply begins with'), came[0]), 'the names of the reply drop with its first token');
  const period = ONE.shipped.indexOf('.');
  const next = closesOn(frames, RED, runBox(ONE.shipped, period, period + 1, 124, 222), 'the period of the reply and the token after it');
  assert.ok(period === 8 && next > came[period + 1] + 0.35 && next - came[period + 1] < 0.5, 'the period and the token after it are ringed once that token is in place');
  const rest = closesOn(frames, RED, runBox(ONE.shipped, period + 1, 15, 124, 222), 'all the reply says after its period');
  assert.ok(rest > came[15] + 0.35 && rest - came[15] < 0.5, 'all it says after its period is ringed once its last token is in place');
  const limit = settles(frames, dropping('cut off at 16 tokens', tokenX([...ONE.shipped, 'x'], 16, 124), 222), 222, 'the note of the limit');
  fades(frames, dropping('cut off at 16 tokens', tokenX([...ONE.shipped, 'x'], 16, 124), 222), 'the note of the limit');
  assert.ok(limit > came[15] + 0.35, 'the note of the limit comes after the last token');
  assert.ok(ROWS_OF.every((row, place) => stands(frames, 28, 460, rowY(place))), 'the rows stand still');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('in motion the end token of the rule drops in after the last token of each row as it fades in, one row after another; the count of the rule drops in and a green ring closes on how often the end token follows a period now; then the check drops in and a red ring closes on what it refuses', () => {
  const frames = framesOf(beatOf('rule'));
  const came = ROWS_OF.map((row, place) => {
    const y = rowY(place), x = tokenX([...row, END], row.length, 28);
    const own = settles(frames, (item) => dropping(END, x, y)(item) && item.color === GREEN, y, `the end token of row ${place}`);
    fades(frames, dropping(END, x, y), `the end token of row ${place}`);
    return own;
  });
  oneWay(came, 'the end tokens, from the top');
  assert.ok(howMany(came) === 6 && within(came[0], when('rule', 0.3), 0.03), 'row after row, the first as the step begins to fill');
  const count = settles(frames, dropping('the rule: <end> 6 times, choose 2 times', 470, 108), 108, 'the count of the rule');
  assert.ok(count > came[5] + 0.3, 'the count comes after the last end token');
  const green = closesOn(frames, GREEN, partBox(470, 108, 'the rule: ', '<end> 6 times', 2), 'how often the end token follows a period');
  const check = settles(frames, dropping('the check on what shipped: row 0 does not end with <end>', 470, 134), 134, 'the check');
  const red = closesOn(frames, RED, partBox(470, 134, 'the check on what shipped: ', 'row 0 does not end with <end>', 2), 'what the check refuses');
  assert.ok(count + 0.5 < green && green < check && check + 0.5 < red, 'the count, its ring, the check, its ring');
  assert.ok(ROWS_OF.every((row, place) => frames.every(([, picture]) => picture.texts.filter((item) => item.text !== END && item.x < 460 && Math.abs(item.y - rowY(place)) < 7).every((item) => item.y === rowY(place)))), 'the tokens of the rows stand still');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('in motion the reply with the rule is written token by token, its end token last, each dropping in as it fades in; a green ring closes on the end token once it is in; then the note that the model stopped drops in, and a green ring closes on it', () => {
  const frames = framesOf(beatOf('stops'));
  const whole = [...ONE.ruled, END];
  const came = whole.map((token, place) => {
    const own = settles(frames, dropping(token, tokenX(whole, place, 124), 242), 242, `token ${place} of the reply with the rule`);
    fades(frames, dropping(token, tokenX(whole, place, 124), 242), `token ${place} of the reply with the rule`);
    return own;
  });
  oneWay(came, 'the tokens, from the left');
  assert.ok(howMany(came) === 10 && within(came[0], when('stops', 0.3), 0.03), 'one token after another, the end token last');
  assert.ok(within(settles(frames, dropping('the rule', 28, 242), 242, 'the name of the reply'), came[0]), 'the name drops with the first token');
  const end = closesOn(frames, GREEN, runBox(whole, 9, 9, 124, 242), 'the end token of the reply');
  assert.ok(end > came[9] + 0.35 && end - came[9] < 0.45, 'the end token is ringed once it is in place');
  const x = tokenX([...whole, 'x'], 10, 124);
  const note = settles(frames, dropping('stops by itself', x, 242), 242, 'the note that the model stopped');
  const ring = closesOn(frames, GREEN, partBox(x, 242, '', 'stops by itself', 2), 'the note that the model stopped');
  assert.ok(end < note && note + 0.5 < ring, 'the end token, then the note, then its ring');
  assert.ok(stands(frames, 28, W, 222), 'the reply as shipped stands still');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('in motion the column as shipped fills reply by reply, each dropping in as it fades in; its line rises in and a red ring closes on the replies cut off at the limit; then the column of the rule fills, a green ring closes on all its replies, which stop by themselves, and its line rises in', () => {
  const frames = framesOf(beatOf('all'));
  const shipped = expected.replies.map((row, place) => {
    const y = 286 + 14 * place;
    const own = settles(frames, dropping(row.first, 28, y), y, `the first word of reply ${place}`);
    assert.ok(within(settles(frames, dropping(`${row.shipped.length} tokens, cut off`, 240, y), y, `reply ${place} as shipped`), own), `reply ${place} as shipped drops with its first word`);
    fades(frames, dropping(`${row.shipped.length} tokens, cut off`, 240, y), `reply ${place} as shipped`);
    return own;
  });
  oneWay(shipped, 'the column as shipped, from the top');
  assert.ok(howMany(shipped) === 5 && within(shipped[0], when('all', 0.3), 0.03), 'reply after reply');
  const line = settles(frames, (item) => item.text === 'as shipped: 0 of 5 replies stop by themselves; 5 are cut off at the limit of 16 tokens' && item.x === 28, 386, 'the line as shipped', true, 0.4);
  const cut = closesOn(frames, RED, partBox(28, 386, 'as shipped: 0 of 5 replies stop by themselves; ', '5 are cut off at the limit of 16 tokens', 2), 'the replies cut off at the limit');
  const ruled = expected.replies.map((row, place) => {
    const y = 286 + 14 * place;
    const own = settles(frames, dropping(`${row.ruled.length} tokens, stops`, 430, y), y, `reply ${place} with the rule`);
    fades(frames, dropping(`${row.ruled.length} tokens, stops`, 430, y), `reply ${place} with the rule`);
    return own;
  });
  oneWay(ruled, 'the column of the rule, from the top');
  assert.ok(howMany(ruled) === 5 && within(ruled[0], when('all', 1.7), 0.03), 'reply after reply');
  const green = closesOn(frames, GREEN, columnBox(0, 4, 430, expected.replies.map((row) => `${row.ruled.length} tokens, stops`)), 'the replies of the rule, which stop by themselves');
  const rule = settles(frames, (item) => item.text === 'with the rule: 5 of 5 replies stop by themselves, after the end token that every row now ends with' && item.x === 28, 404, 'the line of the rule', true, 0.6);
  assert.ok(shipped[4] < line && line + 0.3 < cut && cut < ruled[0] && ruled[4] + 0.35 < green && green < rule, 'the column, its line and its ring; then the other column, its ring, and its line');
  assert.ok(stands(frames, 28, W, 222) && stands(frames, 28, W, 242), 'the reply both ways stands still');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('in motion the reply of the practice is written token by token, each dropping in as it fades in; a red ring closes on all the model writes after its own answer once its last token is in; then the line of the practice rises in, and an amber ring closes on where the reply stops with an end token after every answer', () => {
  const frames = framesOf(beatOf('practice'));
  const said = expected.practice.shipped.reply;
  const came = said.map((token, place) => {
    const own = settles(frames, dropping(token, tokenX(said, place, 190), 364), 364, `token ${place} of the practice reply`);
    fades(frames, dropping(token, tokenX(said, place, 190), 364), `token ${place} of the practice reply`);
    return own;
  });
  oneWay(came, 'the tokens, from the left');
  assert.ok(howMany(came) === 16 && within(came[0], when('practice', 0.4), 0.03), 'one token after another');
  assert.ok(within(settles(frames, dropping('practice, one end token:', 28, 364), 364, 'the name of the practice'), came[0]), 'the name drops with the first token');
  const own = closesOn(frames, RED, runBox(said, 7, 15, 190, 364), 'what the model writes after its own answer');
  assert.ok(said.indexOf('.') === 6 && own > came[15] + 0.35 && own - came[15] < 0.45, 'ringed once the last token is in place');
  const line = settles(frames, (item) => item.text === 'practice: an end token after every answer: the reply stops after 7 tokens; one for a conversation: it is cut off after 16' && item.x === 28, 422, 'the line of the practice', true, 0.6);
  const stops = closesOn(frames, AMBER, partBox(28, 422, 'practice: an end token after every answer: ', 'the reply stops after 7 tokens', 2), 'where the reply stops with an end token after every answer');
  assert.ok(own < line && line + 0.5 < stops, 'the red ring, then the line, then its ring');
  assert.ok(stands(frames, 28, W, 386) && stands(frames, 28, W, 404), 'the lines of the results stand still');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.rows, ...motion.ends, ...motion.shippedReply, ...motion.ruledReply, ...motion.shippedRows, ...motion.ruledRows, ...motion.practiceReply, motion.marks, ...Object.values(motion.texts)];
    assert.ok(values.length === 6 + 6 + 16 + 10 + 5 + 5 + 16 + 1 + 8 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other inputs too every step ends on the picture at rest; a reply that the rule does not stop gets a red ring on its note, only the replies that stop are ringed green, and nothing is ringed red as cut off when no reply is', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const short = other({ limit: 6 }), single = other({ answers: ['refunds take five business days .'] }), steps = other({ answers: ['open the page . choose a card . save it .', 'open the page . choose a seat .'] }), solo = other({ talks: [[['user', 'where is it'], ['assistant', 'on the page .']]] });
  for (const given of [short, single, steps, solo]) {
    for (const beat of given.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(given.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, given.of)), picture(restingAt(end, given.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const framesIn = (given, kind) => framesOf(given.line.beats.find((beat) => beat.kind === kind), given.of);
  // Answers of several steps: three places where another step follows a period, and a reply with the rule that is cut off.
  const table = framesIn(steps, 'table');
  steps.traced.rows.forEach((row, place) => row.forEach((token, which) => { if (token === '.' && which + 1 < row.length) closesOn(table, RED, runBox(row, which, which + 1, 28, rowY(place)), `the period of row ${place}, token ${which}`); }));
  assert.equal(ringsOf(table).length, 3 + 1 + 2, 'three places, what they come to, and the last token of each row');
  const ruled = steps.traced.replies[0].ruled, stops = framesIn(steps, 'stops');
  assert.ok(!steps.traced.replies[0].ruledStops && ruled.length === 16);
  closesOn(stops, RED, partBox(tokenX([...ruled, 'x'], 16, 124), 242, '', 'cut off at 16 tokens', 2), 'the note that the reply with the rule is cut off');
  assert.equal(ringsOf(stops).length, 1, 'no end token to ring');
  assert.equal(ringsOf(framesIn(steps, 'all')).filter((ring) => ring.color === GREEN).length, 0, 'no reply stops with the rule, so none is ringed green');
  // A limit of 6 tokens: only the reply that begins with the stops with the rule, and only it is ringed green.
  const all = framesIn(short, 'all');
  assert.deepEqual(short.traced.replies.map((row) => row.ruledStops), [false, false, false, true, false]);
  closesOn(all, GREEN, columnBox(3, 3, 430, ['5 tokens, stops']), 'the one reply that stops with the rule');
  assert.equal(ringsOf(all).filter((ring) => ring.color === GREEN).length, 1);
  // One answer alone: the reply ends because nothing follows, no reply is cut off, and nothing is ringed red as cut off.
  assert.equal(ringsOf(framesIn(single, 'all')).filter((ring) => ring.color === RED).length, 0, 'nothing is cut off, so nothing is ringed red');
  assert.equal(ringsOf(framesIn(single, 'shipped')).length, 0, 'a reply with nothing after its period has nothing to ring');
  // A conversation of one exchange: the practice reply stops, so nothing of it is ringed red.
  assert.deepEqual(ringsOf(framesIn(solo, 'practice')).map((ring) => ring.color), [AMBER]);
  // Replies that stop with the rule and others that are cut off, by turns: each that stops is ringed on its own.
  const gaps = other({ limit: 6, answers: ['open a billing page and choose update card .', 'refunds take days .', 'exports go by mail to you .', 'keys stay here .'] });
  assert.deepEqual(gaps.traced.replies.map((row) => [row.first, row.ruled.length, row.ruledStops]), [['open', 6, false], ['refunds', 4, true], ['exports', 6, false], ['keys', 4, true]]);
  const turns = framesIn(gaps, 'all');
  for (const place of [1, 3]) closesOn(turns, GREEN, columnBox(place, place, 430, ['4 tokens, stops']), `reply ${place}, which stops with the rule`);
  assert.equal(ringsOf(turns).filter((ring) => ring.color === GREEN).length, 2, 'two green rings, one for each reply that stops');
  for (const beat of gaps.line.beats) assert.equal(picture(drawnAt(beat.start + beat.duration - 1e-6, gaps.of)), picture(restingAt(beat.start + beat.duration - 1e-6, gaps.of)), `${beat.kind}: the picture at rest`);
});
