// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, nextToken, pad, generate, alone, same, fit, several, words, padded, xOfCell, yOfRow, X_NOTE, HALF, GRID, ALONE, W, H }
  from '../scenarios/pad-on-the-left-when-a-model-writes-on-from-a-batch/visuals/leftPadModel.js';

const from = (relative) => new URL(`../scenarios/pad-on-the-left-when-a-model-writes-on-from-a-batch/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('batch.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', READ = '#1b2334', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const PAD = '<pad>', END = '<end>';
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes, but for the one box that clears the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. The half as shipped begins at 42 and the half of the rule at 482. The
// cells of a row stand 58 apart and a cell is 54 wide and 20 high, 14 above the line of its row; the rows stand at
// 110, 140, and 170. The text of a cell is centered in it. The bar where the model writes on stands 3 before the
// first cell after the prompt, from 4 above the first row to 4 under the last.
const xOf = (half, place) => half + place * 58;
const yOf = (row) => 110 + row * 30;
const inHalf = (half) => (entry) => entry.x >= half && entry.x < half + 430;
// A cell as the picture has it: its token, the left edge of its box, the line of its row, the color of the box, and the color of the token.
function cellsOf(picture, half) {
  const boxes = picture.rects.filter((rect) => rect.w === 54 && rect.h === 20 && inHalf(half)(rect));
  const texts = picture.written.filter((entry) => entry.align === 'center' && inHalf(half)(entry));
  assert.equal(boxes.length, texts.length, 'every cell has a box and a token');
  return boxes.map((box, at) => [texts[at].text, box.x, box.y + 14, box.color, texts[at].color, texts[at].x - box.x, texts[at].y - box.y]);
}
const cell = (token, half, place, row, box, ink) => [token, xOf(half, place), yOf(row), box, ink, 27, 14];
// The cells of the rows of a batch that have come in: a pad is dark with a gray token, a token of the prompt gray with a white one.
const wantedRows = (half, rows, count) => rows.slice(0, count).flatMap((row, at) => row.map((token, place) => cell(token, half, place, at, token === PAD ? READ : TRACK, token === PAD ? DIM : INK)));
// The cells of what was written: after the three cells of the prompt, in the color of the half, with a dark token.
const wantedWritten = (half, answers, color, upTo, width = 3) => answers.flatMap((answer, at) => answer.slice(0, Math.max(0, upTo(at))).map((token, place) => cell(token, half, width + place, at, color, BG)));
const nothingOf = (picture) => picture.written.filter((entry) => entry.text === 'nothing').map((entry) => [entry.x, entry.y, entry.color]);
const barsOf = (picture) => picture.rects.filter((rect) => rect.w === 2 && rect.y < 430).map((rect) => [rect.x, rect.y, rect.h, rect.color]);
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
const aloneOf = (picture) => picture.written.filter((entry) => entry.y >= 240 && entry.y < 340).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const wantedAlone = (count) => (count > 0 ? [['asked alone, with no pad:', 28, 248, DIM], ...expected.prompts.slice(0, count).flatMap((prompt, at) => [[prompt.join(' '), 42, 268 + at * 18, INK], [`gives ${expected.alone[at].join(' ')}`, 242, 268 + at * 18, DIM]])] : []);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The right end of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const rightOf = (entry) => { const wide = entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1); return entry.align === 'center' ? entry.x + wide / 2 : entry.x + wide; };
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced, given); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
// What the table writes after a token, worked out another way: follow the chain word by word.
function chain(last, limit) {
  const out = [];
  let token = last;
  while (out.length < limit && Object.prototype.hasOwnProperty.call(data.next, token) && data.next[token] !== END) { token = data.next[token]; out.push(token); }
  return out;
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.prompts, trace.width, trace.alone, trace.right.rows, trace.right.answers, trace.right.same, trace.left.rows, trace.left.answers, trace.left.same, trace.practice.shipped.rows, trace.practice.shipped.answers,
    trace.practice.shipped.same, trace.practice.answer.rows, trace.practice.answer.answers, trace.practice.answer.same],
    [[['refunds', 'take'], ['exports'], ['trials', 'last', 'two']], 3, [['five', 'days'], ['are', 'sent', 'by', 'mail'], ['weeks']], [['refunds', 'take', PAD], ['exports', PAD, PAD], ['trials', 'last', 'two']], [[], [], ['weeks']], 1,
      [[PAD, 'refunds', 'take'], [PAD, PAD, 'exports'], ['trials', 'last', 'two']], [['five', 'days'], ['are', 'sent', 'by', 'mail'], ['weeks']], 3, [['refunds', 'take'], ['exports', 'are'], [PAD, 'trials']],
      [['five', 'days'], ['sent', 'by', 'mail'], ['last', 'two', 'weeks']], 2, [['take', 'five'], ['exports', 'are'], [PAD, 'trials']], [['days'], ['sent', 'by', 'mail'], ['last', 'two', 'weeks']], 3]);
  // The parts of the port on seeded batches, against answers worked out another way.
  const next = seeded(1471);
  const vocabulary = [...Object.keys(data.next), 'zebra'];
  const model = nextToken(data);
  for (let round = 0; round < 400; round += 1) {
    const where = `round ${round}`;
    const batch = Array.from({ length: Math.floor(next() * 5) }, () => Array.from({ length: 1 + Math.floor(next() * 4) }, () => vocabulary[Math.floor(next() * vocabulary.length)]));
    const limit = Math.floor(next() * 7);
    const kept = JSON.stringify(batch);
    const width = Math.max(0, ...batch.map((row) => row.length));
    const left = pad(data, batch, 'left'), right = pad(data, batch, 'right');
    // Padding: every row has the width of the longest, its own tokens in their order at one end, and pads at the other.
    assert.deepEqual([left.map((row) => row.length), right.map((row) => row.length), left.map((row, at) => row.slice(width - batch[at].length)), right.map((row, at) => row.slice(0, batch[at].length)),
      left.map((row, at) => row.slice(0, width - batch[at].length).every((token) => token === PAD)), right.map((row, at) => row.slice(batch[at].length).every((token) => token === PAD)), JSON.stringify(batch)],
      [batch.map(() => width), batch.map(() => width), batch, batch, batch.map(() => true), batch.map(() => true), kept], where);
    // Writing on: the chain of the last token, up to the limit; with the pads on the right, nothing for a row that is not the widest.
    const wanted = batch.map((row) => chain(row[row.length - 1], limit));
    const got = generate(data, model, right, limit);
    assert.deepEqual([alone(data, model, batch, limit), generate(data, model, left, limit), got, same(got, wanted), JSON.stringify(left) === JSON.stringify(pad(data, batch, 'left'))],
      [wanted, wanted, batch.map((row, at) => (row.length === width ? wanted[at] : [])), batch.filter((row, at) => row.length === width || wanted[at].length === 0).length, true], where);
    // The cut of the practice variation: the first tokens as the file ships, and the last ones in the answer.
    const size = 1 + Math.floor(next() * 4);
    for (const row of batch) assert.deepEqual([fit(row, size, 'shipped'), fit(row, size, 'answer'), JSON.stringify(batch)], [row.filter((token, place) => place < size), row.filter((token, place) => place >= row.length - size), kept], where);
  }
  const counted = [];
  const once = (row) => { counted.push(row.length); return counted.length === 1 ? END : 'x'; };
  assert.deepEqual([generate(data, once, [['a']], 3), counted, generate(data, () => PAD, [['a']], 2), model(['refunds', PAD]), model(['zebra']), model(['toString']), model(['exports', 'refunds']), same([[], ['a']], [[], ['a']]), same([['a', 'b']], [['a\nb']]),
    same([['a']], [['b']]), several(1, 'row', 'rows'), several(0, 'row', 'rows'), words([]), words(['a', 'b']), padded(data, trace.right.rows), padded(data, trace.left.rows), padded(data, [[], [PAD]]), xOfCell(42, 0), xOfCell(482, 6), yOfRow(0), yOfRow(2)],
    [[[]], [1], [[PAD, PAD]], END, END, END, 'take', 2, 0, 0, '1 row', '0 rows', 'nothing', 'a b', 2, 0, 1, 42, 830, 110, 170]);
  // Other inputs, on which the words fall another way.
  const none = other({ prompts: [] }), one = other({ prompts: [['exports']] }), even = other({ prompts: [['refunds', 'take'], ['exports', 'are'], ['trials', 'last']] }), two = other({ prompts: [['refunds'], ['trials', 'last', 'two']] }),
    six = other({ prompts: [['refunds'], ['exports'], ['trials'], ['refunds', 'take'], ['exports', 'are'], ['trials', 'last', 'two']] }), wide = other({ prompts: [['exports'], ['zebra', 'zebra', 'zebra', 'zebra', 'exports', 'are']] }),
    done = other({ prompts: [['refunds', 'take', 'five', 'days'], ['mail']] }), short = other({ limit: 2 }), practiceeven = other({ practice: { prompts: [['refunds', 'take'], ['exports']], width: 2 } }),
    practiceone = other({ practice: { prompts: [['refunds', 'take', 'five']], width: 1 } });
  const end = (given) => drawn(999, given.of);
  assert.deepEqual([none.words.includes('Here there is no prompt.'), none.words.includes('the width of the longest, 0 tokens.'), none.words.includes('Here no row needs a pad'), cellsOf(end(none), 42), cellsOf(end(none), 482), barsOf(end(none)), aloneOf(end(none)),
    onLine(end(none), 76), end(none).written[0].text, results(end(none)).map((entry) => entry.text).slice(0, 2)],
    [true, true, true, [], [], [], [], [], '0 prompts in one batch; the same as alone: 0 with pads on the right, 0 with pads on the left', ['as shipped, pads on the right: 0 of 0 prompts get what the prompt gets alone', 'with the rule, pads on the left: 0 of 0']],
    'with no prompt both halves are empty');
  assert.deepEqual([one.words.includes('Asked alone, the prompt is continued like this: exports, are sent by mail.'), one.words.includes('the width of the longest, 1 token.'), one.words.includes('Here no row needs a pad, so every prompt gets what it gets alone.'),
    cellsOf(end(one), 42), cellsOf(end(one), 482), barsOf(end(one)), nothingOf(end(one)), results(end(one)).map((entry) => entry.text)[0], end(one).written[0].text],
    [true, true, true, [cell('exports', 42, 0, 0, TRACK, INK), ...['are', 'sent', 'by', 'mail'].map((token, place) => cell(token, 42, 1 + place, 0, RED, BG))],
      [cell('exports', 482, 0, 0, TRACK, INK), ...['are', 'sent', 'by', 'mail'].map((token, place) => cell(token, 482, 1 + place, 0, GREEN, BG))], [[42 + 58 - 3, 92, 28, INK], [482 + 58 - 3, 92, 28, INK]], [],
      'as shipped, pads on the right: 1 of 1 prompt gets what the prompt gets alone', '1 prompt in one batch; the same as alone: 1 with pads on the right, 1 with pads on the left'],
    'one prompt needs no pad, and gets its answer on both sides');
  assert.deepEqual([even.traced.right.same, even.words.includes('Here no row needs a pad, so every prompt gets what it gets alone.'), cellsOf(end(even), 42).filter((row) => row[0] === PAD), nothingOf(end(even)), barsOf(end(even)),
    two.words.includes('There 1 of the 2 rows has a pad, which the model never saw in that place: 1 of 2 gets what the prompt gets alone.'), nothingOf(end(two)), barsOf(end(two)), two.words.includes('refunds, take five days; trials last two, weeks.')],
    [3, true, [], [], [[42 + 116 - 3, 92, 88, INK], [482 + 116 - 3, 92, 88, INK]], true, [[xOf(42, 3) + 4, yOf(0), RED]], [[42 + 174 - 3, 92, 58, INK], [482 + 174 - 3, 92, 58, INK]], true],
    'prompts of one length need no pad; with two rows the bar spans two rows, and one row that ends with a pad is said as one');
  assert.deepEqual([end(six).written[1].text, cellsOf(end(six), 42).filter((row) => row[1] === 42).map((row) => row[0]), nothingOf(end(six)).length, barsOf(end(six)), aloneOf(end(six)).length, six.traced.right.same, six.traced.left.same,
    six.words.includes('There 5 of the 6 rows have a pad'), six.of(999).alone, six.of(999).rightRows, six.of(999).leftRows, results(end(six)).map((entry) => entry.text)[0]],
    ['a cell for each token of a row: the prompt, the pads, and then what the model writes (4 of 6 rows)', ['refunds', 'exports', 'trials', 'refunds'], 4, [[42 + 174 - 3, 92, 118, INK], [482 + 174 - 3, 92, 118, INK]], 9, 1, 6, true, 4, 4, 4,
      'as shipped, pads on the right: 1 of 6 prompts get what the prompt gets alone'],
    'with six prompts four rows are drawn and the line under the heading says so; the results count all six');
  assert.deepEqual([wide.traced.width, cellsOf(end(wide), 482).filter((row) => row[3] === GREEN).map((row) => [row[0], row[1], row[2]]), end(wide).written.filter((entry) => entry.text.startsWith('+')).map((entry) => [entry.text, entry.x, entry.y, entry.color]),
    cellsOf(end(wide), 42).filter((row) => row[3] === RED).map((row) => [row[0], row[1], row[2]]), barsOf(end(wide))],
    [6, [['are', xOf(482, 6), yOf(0)], ['sent', xOf(482, 6), yOf(1)]], [['+2', xOf(42, 6), yOf(1) + 14, DIM], ['+3', xOf(482, 6), yOf(0) + 14, DIM], ['+2', xOf(482, 6), yOf(1) + 14, DIM]], [['sent', xOf(42, 6), yOf(1)]],
      [[42 + 348 - 3, 92, 58, INK], [482 + 348 - 3, 92, 58, INK]]],
    'a row of more than seven cells shows seven, and a count of the tokens that have no room stands under the last one');
  assert.deepEqual([done.words.includes('refunds take five days, nothing; mail, nothing.'), done.traced.right.same, nothingOf(end(done)), short.traced.alone[1], short.words.includes('exports, are sent;'), cellsOf(end(short), 482).filter((row) => row[3] === GREEN).length,
    practiceeven.words.includes('Cut at its end, 2 of 2 prompts get the answer of the whole prompt; cut at its start, 2.'), results(end(practiceeven)).map((entry) => entry.text)[2],
    practiceone.words.includes('Cut at its end, 0 of 1 prompt gets the answer of the whole prompt; cut at its start, 1.'), results(end(practiceone)).map((entry) => entry.text)[2]],
    [true, 2, [[xOf(42, 4) + 4, yOf(0), RED], [xOf(42, 4) + 4, yOf(1), RED], [xOf(482, 4) + 4, yOf(0), GREEN], [xOf(482, 4) + 4, yOf(1), GREEN]], ['are', 'sent'], true, 5, true,
      'practice: cut at its start, 2 of 2 prompts get the answer of the whole prompt; cut at its end, 2', true, 'practice: cut at its start, 1 of 1 prompt gets the answer of the whole prompt; cut at its end, 0'],
    'a prompt that is complete gets nothing on either side, and that is what it gets alone; a limit of two cuts an answer; the practice words follow the practice prompts');
  // Two prompts of a width of three, so that the prompts and the width are different numbers; four prompts, which the picture has room for; a prompt that fills a half; and the moments before the tokens are written.
  const four = other({ prompts: [['refunds'], ['exports'], ['trials'], ['refunds', 'take']] }), full = other({ prompts: [['zebra', 'zebra', 'zebra', 'zebra', 'zebra', 'exports', 'are'], ['exports']] });
  const plus = (picture) => picture.written.filter((entry) => entry.text.startsWith('+')).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([two.words.includes('Asked alone, the 2 prompts are continued like this:'), two.words.includes('the width of the longest, 3 tokens.'), end(two).written[0].text, results(end(two)).map((entry) => entry.text)[1],
    end(four).written[1].text, cellsOf(end(four), 42).filter((row) => row[1] === 42).length, full.traced.width, barsOf(end(full)), nothingOf(end(full)), cellsOf(end(full), 482).length, plus(end(full)),
    plus(drawn(wide.line.beats[4].start + 0.6, wide.of)), wide.of(wide.line.beats[4].start + 0.6).steps, nothingOf(drawn(done.line.beats[3].start + 4.0, done.of)).filter((row) => row[2] === GREEN).length, done.of(done.line.beats[3].start + 4.0).leftRows],
    [true, true, '2 prompts in one batch; the same as alone: 1 with pads on the right, 2 with pads on the left', 'with the rule, pads on the left: 2 of 2', 'a cell for each token of a row: the prompt, the pads, and then what the model writes', 4, 7, [], [], 14,
      [['+3', xOf(42, 6), yOf(0) + 14], ['+3', xOf(482, 6), yOf(0) + 14], ['+4', xOf(482, 6), yOf(1) + 14]], [['+2', xOf(42, 6), yOf(1) + 14]], 1, 0, 2],
    'two prompts are plural and their width is another number; four rows are all drawn; a prompt of seven tokens fills a half, which then has no bar and no word, only a count; and a count or the word nothing does not stand before the writing has come to it');
  for (const given of [none, one, even, two, six, wide, done, short, practiceeven, practiceone, four, full]) {
    assert.ok(!/undefined|null|NaN/.test(given.words), given.words);
    for (let t = 0; t <= given.line.duration; t += 0.7) assert.ok(drawn(t, given.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightOf(entry) <= W), `at ${t.toFixed(1)}`);
  }
  assert.deepEqual([data.prompts, data.limit, data.pad, data.end, Object.keys(data.next).length, data.practice], [[['refunds', 'take'], ['exports'], ['trials', 'last', 'two']], 6, PAD, END, 13, { prompts: [['refunds', 'take', 'five'], ['exports', 'are'], ['trials']], width: 2 }],
    'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'batch', 'shipped', 'rule', 'write', 'result', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Orbit scores its model by what it writes on from a prompt. Asked alone, the 3 prompts are continued like this: refunds take, five days; exports, are sent by mail; trials last two, weeks.',
    'To ask in one batch, the shorter prompts are padded to the width of the longest, 3 tokens. As shipped, the pads go on the right, as they do in training.',
    'The model writes on from the right end of a row. There 2 of the 3 rows have a pad, which the model never saw in that place: 1 of 3 gets what the prompt gets alone.',
    'With the rule the pads go on the left. Now every row ends with the last token of its prompt.',
    'The model adds one token to every row at a time, and every prompt gets what it gets alone.',
    'The same as alone: 1 of 3 with the pads on the right, and 3 of 3 with the pads on the left. Nothing about the model changed.',
    'Practice variation: a prompt that is too long is cut for the same reason at its start. Cut at its end, 2 of 3 prompts get the answer of the whole prompt; cut at its start, 3.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['3 prompts, padded to the width of the longest: 3 tokens\n\n',
    'as shipped, the pads go on the right\n  refunds take <pad>     gives nothing\n  exports <pad> <pad>    gives nothing\n  trials last two        gives weeks\n  the same as the prompt gets alone: 1 of 3\n',
    'with the rule, the pads go on the left\n  <pad> refunds take     gives five days\n  <pad> <pad> exports    gives are sent by mail\n  trials last two        gives weeks\n  the same as the prompt gets alone: 3 of 3\nOK\n'])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '  take five              gives days\n  exports are            gives sent by mail\n  <pad> trials           gives last two weeks\nthe same as the whole prompt gets alone: 3 of 3\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('what each prompt gets alone comes first, and then the batch with the pads on the right, for which two rows get nothing', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.rects.filter((rect) => rect.y < 430), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), early.written.filter((entry) => entry.y > 60 && entry.y < 430)],
    [[], [['3 prompts in one batch; the same as alone: 1 with pads on the right, 3 with pads on the left', 28, 30, INK], ['a cell for each token of a row: the prompt, the pads, and then what the model writes', 28, 50, DIM]], []]);
  const some = drawn(beatOf('start').start + 1.2);
  assert.deepEqual([scene(beatOf('start').start + 1.2).alone, aloneOf(some), cellsOf(some, 42)], [2, wantedAlone(2), []], 'what the prompts get alone comes in line by line');
  const start = drawn(endOf('start'));
  assert.deepEqual([aloneOf(start), aloneOf(start).filter((row) => row[1] === 242).map((row) => row[0]), onLine(start, 76)], [wantedAlone(3), ['gives five days', 'gives are sent by mail', 'gives weeks'], []]);
  const part = drawn(beatOf('batch').start + 1.2);
  assert.deepEqual([scene(beatOf('batch').start + 1.2).rightRows, cellsOf(part, 42), barsOf(part), onLine(part, 76), cellsOf(part, 482)], [2, wantedRows(42, expected.right.rows, 2), [], [['as shipped: the pads on the right', 42, INK]], []],
    'the rows come in one after another, and the bar stands once all of them are there');
  const batch = drawn(endOf('batch'));
  assert.deepEqual([cellsOf(batch, 42), cellsOf(batch, 42).filter((row) => row[0] === PAD).map((row) => [row[1], row[2], row[3], row[4]]), barsOf(batch), nothingOf(batch), results(batch).length],
    [wantedRows(42, expected.right.rows, 3), [[xOf(42, 2), yOf(0), READ, DIM], [xOf(42, 1), yOf(1), READ, DIM], [xOf(42, 2), yOf(1), READ, DIM]], [[42 + 174 - 3, 92, 88, INK]], [], 0],
    'nine cells: the pads are dark and stand at the right end of the first two rows, and the bar stands after the third cell');
  const first = drawn(beatOf('shipped').start + 0.6);
  assert.deepEqual([scene(beatOf('shipped').start + 0.6).rightAnswers, nothingOf(first), cellsOf(first, 42).length], [1, [[xOf(42, 3) + 4, yOf(0), RED]], 9]);
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([cellsOf(shipped, 42), nothingOf(shipped), cellsOf(shipped, 42).filter((row) => row[3] === RED), results(shipped).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('shipped').start + 2.7)).length, cellsOf(shipped, 482),
    X_NOTE, HALF, GRID, ALONE],
    [[...wantedRows(42, expected.right.rows, 3), ...wantedWritten(42, expected.right.answers, RED, () => 7)], [[xOf(42, 3) + 4, yOf(0), RED], [xOf(42, 3) + 4, yOf(1), RED]], [cell('weeks', 42, 3, 2, RED, BG)],
      [['as shipped, pads on the right: 1 of 3 prompts get what the prompt gets alone', RED]], 0, [], 28, { shipped: 42, rule: 482, head: 76 }, { top: 110, pitch: 30, rows: 4, wide: 54, step: 58, high: 20, up: 14, most: 7 },
      { head: 248, top: 268, pitch: 18 }],
    'the word nothing stands after the two rows that end with a pad, and the third row gets a red cell with its word');
  assert.deepEqual([42 + 7 * 58 < 482, 482 + 6 * 58 + 54 < W, 7 * 6.3 * 1.1 < 54, yOf(3) + 6 < 248 - 9, 76 + 3 < 92, 268 + 3 * 18 + 3 < 364 - 9, 242 + 22 * 6.3 * 1.1 < W, 42 + 15 * 6.3 * 1.1 < 242], [true, true, true, true, true, true, true, true],
    'seven cells of a half end before the next half and before the right edge, a token of seven letters has room in its cell, and four rows end over the lines of what the prompts get alone');
});

test('with the pads on the left every row ends with its prompt, and one token is added to every row at a time', () => {
  const part = drawn(beatOf('rule').start + 1.2);
  assert.deepEqual([scene(beatOf('rule').start + 1.2).leftRows, cellsOf(part, 482), barsOf(part), onLine(part, 76)],
    [2, wantedRows(482, expected.left.rows, 2), [[42 + 174 - 3, 92, 88, INK]], [['as shipped: the pads on the right', 42, INK], ['with the rule: the pads on the left', 482, INK]]]);
  const rule = drawn(endOf('rule'));
  assert.deepEqual([cellsOf(rule, 482), cellsOf(rule, 482).filter((row) => row[0] === PAD).map((row) => [row[1], row[2]]), cellsOf(rule, 482).filter((row) => row[1] === xOf(482, 2)).map((row) => row[0]), barsOf(rule), cellsOf(rule, 42).length],
    [wantedRows(482, expected.left.rows, 3), [[xOf(482, 0), yOf(0)], [xOf(482, 0), yOf(1)], [xOf(482, 1), yOf(1)]], ['take', 'exports', 'two'], [[42 + 174 - 3, 92, 88, INK], [482 + 174 - 3, 92, 88, INK]], 10],
    'the pads stand at the left end, and the last cell of every row is the last token of its prompt: take, exports, and two');
  const one = drawn(beatOf('write').start + 0.6);
  assert.deepEqual([scene(beatOf('write').start + 0.6).steps, cellsOf(one, 482).filter((row) => row[3] === GREEN)], [1, [cell('five', 482, 3, 0, GREEN, BG), cell('are', 482, 3, 1, GREEN, BG), cell('weeks', 482, 3, 2, GREEN, BG)]],
    'the first step adds one token to each of the three rows');
  const two = drawn(beatOf('write').start + 1.4);
  assert.deepEqual([scene(beatOf('write').start + 1.4).steps, cellsOf(two, 482).filter((row) => row[3] === GREEN).map((row) => row[0])], [2, ['five', 'days', 'are', 'sent', 'weeks']]);
  const write = drawn(endOf('write'));
  assert.deepEqual([cellsOf(write, 482), cellsOf(write, 482).filter((row) => row[3] === GREEN).length, nothingOf(write), results(write).length],
    [[...wantedRows(482, expected.left.rows, 3), ...wantedWritten(482, expected.left.answers, GREEN, () => 4)], 7, [[xOf(42, 3) + 4, yOf(0), RED], [xOf(42, 3) + 4, yOf(1), RED]], 1],
    'seven green cells: five days, are sent by mail, and weeks');
  const result = drawn(endOf('result'));
  assert.deepEqual([results(result).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('result').start + 0.4)).length],
    [[['as shipped, pads on the right: 1 of 3 prompts get what the prompt gets alone', RED], ['with the rule, pads on the left: 3 of 3', GREEN]], 1]);
});

test('the practice variation has a line and a result', () => {
  assert.deepEqual([onLine(drawn(endOf('result')), 364), onLine(drawn(endOf('practice')), 364), results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.2)).length],
    [[], [['practice: a prompt that is too long is cut at its start, so that its last tokens are kept', 28, AMBER]], ['practice: cut at its start, 3 of 3 prompts get the answer of the whole prompt; cut at its end, 2', AMBER], 2]);
});

test('the steps come in order: alone, the rows as shipped, what is written for them, the rows of the rule, the tokens, the results, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.alone, now.rightRows, now.rightAnswers, now.leftRows, now.steps].every(Number.isInteger) && now.alone >= 0 && now.alone <= 3 && now.rightRows >= 0 && now.rightRows <= 3 && now.rightAnswers >= 0 && now.rightAnswers <= 3
      && now.leftRows >= 0 && now.leftRows <= 3 && now.steps >= 0 && now.steps <= 4, where);
    if (now.rightRows > 0) assert.equal(now.alone, 3, where);
    if (now.rightAnswers > 0) assert.equal(now.rightRows, 3, where);
    if (now.shippedLine > 0) assert.equal(now.rightAnswers, 3, where);
    if (now.leftRows > 0) assert.equal(now.shippedLine, 1, where);
    if (now.steps > 0) assert.equal(now.leftRows, 3, where);
    if (now.writing > 0) assert.equal(now.leftRows, 3, where);
    assert.equal(now.steps > 0, now.writing > 0, where);
    if (now.ruleLine > 0) assert.equal(now.steps, 4, where);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  assert.deepEqual([scene(beatOf('start').start + 0.3).alone, scene(beatOf('start').start + 0.5).alone, scene(beatOf('batch').start + 0.3).rightRows, scene(beatOf('batch').start + 0.5).rightRows, scene(beatOf('shipped').start + 0.4).rightAnswers,
    scene(beatOf('shipped').start + 0.6).rightAnswers, scene(beatOf('rule').start + 0.3).leftRows, scene(beatOf('rule').start + 0.5).leftRows, scene(beatOf('write').start + 0.3).steps, scene(beatOf('write').start + 0.5).steps],
    [0, 1, 0, 1, 0, 1, 0, 1, 0, 1], 'the first line, row, answer, and token are there as soon as their step begins, and not one step later');
  // At every moment the picture agrees with itself: the rows that have come in, what is written for them so far,
  // the bars of the halves that are complete, and each line of text with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual([cellsOf(picture, 42), cellsOf(picture, 482), nothingOf(picture), barsOf(picture), aloneOf(picture)],
      [[...wantedRows(42, expected.right.rows, now.rightRows), ...wantedWritten(42, expected.right.answers, RED, (at) => (at < now.rightAnswers ? 7 : 0))],
        [...wantedRows(482, expected.left.rows, now.leftRows), ...wantedWritten(482, expected.left.answers, GREEN, () => now.steps)],
        [0, 1].filter((at) => at < now.rightAnswers).map((at) => [xOf(42, 3) + 4, yOf(at), RED]),
        [...(now.rightRows === 3 ? [[42 + 174 - 3, 92, 88, INK]] : []), ...(now.leftRows === 3 ? [[482 + 174 - 3, 92, 88, INK]] : [])], wantedAlone(now.alone)], where);
    assert.deepEqual([onLine(picture, 76).length, onLine(picture, 364).length, results(picture).length],
      [(now.rightRows > 0 ? 1 : 0) + (now.leftRows > 0 ? 1 : 0), now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && !entry.text.startsWith('+')), where);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 345).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where}`);
  }
});

test('the final scene holds both halves, what the prompts get alone, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.alone, now.rightRows, now.rightAnswers, now.shippedLine, now.leftRows, now.steps, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [3, 3, 3, 1, 3, 4, 1, 1, 1]);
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
  for (const text of ['3 prompts in one batch; the same as alone: 1 with pads on the right, 3 with pads on the left', 'a cell for each token of a row: the prompt, the pads, and then what the model writes', 'as shipped: the pads on the right',
    'with the rule: the pads on the left', 'refunds', PAD, 'nothing', 'weeks', 'mail', 'asked alone, with no pad:', 'trials last two', 'gives are sent by mail',
    'practice: a prompt that is too long is cut at its start, so that its last tokens are kept', 'as shipped, pads on the right: 1 of 3 prompts get what the prompt gets alone', 'with the rule, pads on the left: 3 of 3',
    'practice: cut at its start, 3 of 3 prompts get the answer of the whole prompt; cut at its end, 2', 'a pad', 'written as shipped', 'written with the rule', 'the model writes on from here', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, two heads, ten cells and twice the word nothing as shipped, sixteen cells with the rule, seven texts of what the prompts get alone, the practice line, three results, and five labels of the key.
  assert.deepEqual([last.written.length, 2 + 2 + 10 + 2 + 16 + 7 + 1 + 3 + 5, last.rects.length, 10 + 16 + 2 + 5], [48, 48, 33, 33]);
  assert.deepEqual([cellsOf(last, 42), cellsOf(last, 482), nothingOf(last), barsOf(last), aloneOf(last), onLine(last, 76)],
    [[...wantedRows(42, expected.right.rows, 3), ...wantedWritten(42, expected.right.answers, RED, () => 7)], [...wantedRows(482, expected.left.rows, 3), ...wantedWritten(482, expected.left.answers, GREEN, () => 4)],
      [[xOf(42, 3) + 4, yOf(0), RED], [xOf(42, 3) + 4, yOf(1), RED]], [[42 + 174 - 3, 92, 88, INK], [482 + 174 - 3, 92, 88, INK]], wantedAlone(3), [['as shipped: the pads on the right', 42, INK], ['with the rule: the pads on the left', 482, INK]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 16, 10, READ], [120, 442, 16, 10, RED], [300, 442, 16, 10, GREEN], [500, 441, 2, 12, INK], [778, 444, 18, 6, AMBER]],
      [['a pad', 52, DIM], ['written as shipped', 143, DIM], ['written with the rule', 323, DIM], ['the model writes on from here', 510, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 510 + 29 * 6.3 * 1.1 < 778, 323 + 21 * 6.3 * 1.1 < 500,
    143 + 18 * 6.3 * 1.1 < 300, 52 + 5 * 6.3 * 1.1 < 120], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
