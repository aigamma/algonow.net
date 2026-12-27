// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, asShipped, byTheRule, refusal, learn, follow, reply, rowShipped, rowAnswer, several, times, ending, how, followed, X_NOTE, STEP, ROWS, REPLY, TABLE, CALL, W, H }
  from '../scenarios/end-every-training-answer-with-the-end-token/visuals/endTokenModel.js';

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
  assert.deepEqual([scene(some).rows, rowTexts(drawn(some))], [3, wantedRows(3, 0)], 'the rows come one after another');
  const table = drawn(endOf('table'));
  assert.deepEqual([marks(table), notes(table), rowTexts(table).length, ROWS_OF.flat().filter((token) => token === '.').length],
    [wantedMarks, [['after a period comes', 470, 72, DIM], ['as shipped: choose 2 times', 470, 90, RED]], 48, 8], 'eight periods, each with a bar under it; after six of them a row ends, and after the other two comes choose');
  assert.deepEqual([marks(drawn(beatOf('table').start + 1.2)).length, notes(drawn(beatOf('table').start + 1.2)).length], [8, 0], 'the periods are marked before the count is written');
  assert.deepEqual([tokenX(ROWS_OF[0], 1, 28), tokenX(ROWS_OF[0], 8, 28), tokenX(ROWS_OF[2], 4, 28), STEP, ROWS, 28 + 6.6 * 50 < 470], [67.6, 292, 173.2, 6.6, { head: 72, first: 90, row: 17, after: 470 }, true]);
});

test('a reply as shipped goes on until the limit cuts it off, and with the end token in every row it stops by itself', () => {
  const half = beatOf('shipped').start + 0.3 + 1.5;
  assert.deepEqual([scene(half).shippedReply, onLine(drawn(half), 222)], [8, [['as shipped', 28, 222, RED], ...lineOf(ONE.shipped.slice(0, 8), 124, 222, () => INK)]], 'the reply is written token by token');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([onLine(shipped, 204), onLine(shipped, 222), onLine(shipped, 242).length, ONE.shipped.slice(9).join(' ')],
    [[['a reply that begins with reset', 28, 204, DIM]], [['as shipped', 28, 222, RED], ...lineOf(ONE.shipped, 124, 222, () => INK), ['cut off at 16 tokens', tokenX([...ONE.shipped, 'x'], 16, 124), 222, RED]], 0, 'choose update card . choose update card'],
    'sixteen tokens: the first answer, and then one step of another answer, twice over, until the limit');
  assert.deepEqual([onLine(drawn(beatOf('shipped').start + 3.7), 222).length, scene(beatOf('shipped').start + 3.7).shippedReply], [17, 16], 'the note about the limit comes after the last token');
  const rule = drawn(endOf('rule'));
  assert.deepEqual([rowTexts(rule), notes(rule), marks(rule).length],
    [wantedRows(6, 6), [['after a period comes', 470, 72, DIM], ['as shipped: choose 2 times', 470, 90, RED], ['the rule: <end> 6 times, choose 2 times', 470, 108, GREEN], ['the check on what shipped: row 0 does not end with <end>', 470, 134, RED]], 8],
    'the end token stands in green after the last token of every row, and now it follows a period three times as often as another step');
  const part = beatOf('rule').start + 0.3 + 0.6;
  assert.deepEqual([scene(part).ends, rowTexts(drawn(part)).filter((entry) => entry[0] === END).length, notes(drawn(part)).length], [3, 3, 2], 'the end tokens come row by row, and the count after the last');
  const stops = drawn(endOf('stops'));
  const endAt = tokenX([...ONE.ruled, END], 9, 124);
  assert.deepEqual([onLine(stops, 242)], [[['the rule', 28, 242, GREEN], ...lineOf(ONE.ruled, 124, 242, () => INK), [END, endAt, 242, GREEN], ['stops by itself', tokenX([...ONE.ruled, END, 'x'], 10, 124), 242, GREEN]]], 'nine tokens, the end token in green, and the note that the model stopped');
  const before = beatOf('stops').start + 0.3 + 1.8 * 8.5 / 10;
  assert.deepEqual([scene(before).ruledReply, onLine(drawn(before), 242).length, onLine(drawn(beatOf('stops').start + 2.4), 242).length], [9, 10, 11], 'the end token comes after the last word of the reply, and the note after the end token');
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
  assert.deepEqual([scene(part).shippedRows, tableColumn(drawn(part), 240).length, tableColumn(drawn(part), 430).length, results(drawn(part)).length], [3, 3, 0, 0], 'the column as shipped fills first, and its result comes after its last row');
  assert.deepEqual([tableColumn(drawn(beatOf('all').start + 2.0), 430).length, results(drawn(beatOf('all').start + 2.0)).map((entry) => entry.color)], [2, [RED]], 'the column of the rule comes after the result as shipped');
  const practice = drawn(endOf('practice'));
  const said = expected.practice.shipped.reply;
  assert.deepEqual([onLine(practice, 364), said.indexOf('.'), said.slice(7, 10), results(practice).map((entry) => [entry.text, entry.color])[2]],
    [[['practice, one end token:', 28, 364, AMBER], ...lineOf(said, 190, 364, (place) => (place > 6 ? RED : AMBER))], 6, ['user:', 'how', 'do'], ['practice: an end token after every answer: the reply stops after 7 tokens; one for a conversation: it is cut off after 16', AMBER]],
    'the answer of the assistant in amber up to its period, and after it, in red, a question of the user that the model wrote itself');
  const half = beatOf('practice').start + 0.4 + 1.0;
  assert.deepEqual([scene(half).practiceReply, onLine(drawn(half), 364).length, results(drawn(half)).length], [8, 9, 2], 'the practice reply is written token by token, and its result comes after the last');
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
    const picture = drawn(t);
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
