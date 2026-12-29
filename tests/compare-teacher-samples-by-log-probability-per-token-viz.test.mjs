// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, total, perToken, tokens, kept, shortestKept, longEnough, nine, several, two, have, quoted, shortest, joined, short, highOf, yOfRow, X_NOTE, ROWS, W, H, STEP_MS, DROP, CLOSE_IN, GLIDE }
  from '../scenarios/compare-teacher-samples-by-log-probability-per-token/visuals/perTokenModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/compare-teacher-samples-by-log-probability-per-token/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('samples.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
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
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The picture at rest with the same counts: the scene drawn without its motion. Every step ends on it, and the tests
// of what stands there at a moment read it; the tests of the motion further down read the moving picture.
const still = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, { ...of(seconds), motion: undefined }); return out; };
// Places in the picture, worked out here. A row is 22 high and a ticket stands 10 apart from the one before it, so
// the nine samples stand at 104, 126, 148, then 180, 202, 224, then 256, 278, 300. The text of a sample begins at
// 96. Its tokens begin at 340, one every 10: a tick of 2 under the line of the text, and a column over it that is 2
// high for every tenth that the log probability is under 0. The number of tokens ends at 500, the total at 590, the
// number per token at 680, and the word "kept" begins at 730 as shipped and at 820 with the rule.
const ROW_Y = [104, 126, 148, 180, 202, 224, 256, 278, 300];
const TEXTS = ['Thanks.', 'Your refund was sent on Monday.', 'It can take a while, so please wait and see.', 'Use the link on the sign in page.', 'Sorry.', 'Please contact us.', 'Yes, from ten to four.', 'It may be.',
  'We are open on Sundays from ten in the morning until four.'];
const SHOWN = ['Thanks.', 'Your refund was sent on Monday.', 'It can take a while, so please...', 'Use the link on the sign in page.', 'Sorry.', 'Please contact us.', 'Yes, from ten to four.', 'It may be.', 'We are open on Sundays from te...'];
const TOKENS = [2, 7, 12, 9, 2, 4, 7, 4, 13];
const TOTALS = ['-0.90', '-1.40', '-8.40', '-1.98', '-1.10', '-2.00', '-1.05', '-2.80', '-3.85'];
const EACHS = ['-0.45', '-0.20', '-0.70', '-0.22', '-0.55', '-0.50', '-0.15', '-0.70', '-0.30'];
const SHIPPED = [0, 4, 6], RULE = [1, 3, 6], SHORT = [0, 4, 5, 7];
const LOGPROBS = data.tickets.flat().map((sample) => sample.logprobs);
// The height of a column, from the hundredths of a log probability: two for every tenth, to the next whole number.
const high = (logprob) => Math.max(1, Math.min(18, Math.round(Math.round(-logprob * 100) / 5)));
const TITLE = '3 tickets: by the total the shortest sample is kept 2 times, and per token 0 times';
const SECOND = 'a tick for each token of a sample, and over it a column: the higher the column, the less likely the teacher found the token';
const MEANS = '-0.20 a token: a typical token of "Your refund was sent on Monday." had a probability of 0.82';
const PRACTICE = 'practice: a sample that is too short is left out of the choice, unless no sample of its ticket is long enough';
const PRACTICE_MARK = 'practice: an amber number marks a sample under 5 tokens, which is left out where its ticket has one that is long enough';
const SHIPPED_LINE = 'as shipped: by the total, the picks have 2, 2 and 7 tokens, and 2 of 3 are the shortest sample of their ticket';
const RULE_LINE = 'with the rule: per token, the picks have 7, 9 and 7 tokens, and 0 of 3 are the shortest sample of their ticket';
const PRACTICE_LINE = 'practice: in its own tickets, per token alone, the picks have 2, 2 and 2 tokens; with the change, 6, 2 and 5';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color, entry.align]);
// The texts of the rows that begin or end at a place: the text and its line, and its color.
const column = (picture, x) => picture.written.filter((entry) => entry.x === x && entry.y >= 100 && entry.y <= 305).map((entry) => [entry.text, entry.y, entry.color, entry.align]);
const wantedColumn = (values, seen, color, align) => values.slice(0, seen).map((value, row) => [String(value), ROW_Y[row], typeof color === 'function' ? color(row) : color, align]);
const tokenRects = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
const wantedRects = (seen) => LOGPROBS.slice(0, seen).flatMap((logprobs, row) => logprobs.flatMap((logprob, token) => [[340 + 10 * token, ROW_Y[row] + 1, 8, 2, TRACK], [340 + 10 * token, ROW_Y[row] - high(logprob), 8, high(logprob), DIM]]));
const heads = (totals, eachs, shipped, rule) => [['sample', 96, DIM, 'left'], ['its tokens', 340, DIM, 'left'], ['total', 590, totals ? RED : DIM, 'right'], ['per token', 680, eachs ? GREEN : DIM, 'right'], ['as shipped', 730, shipped ? RED : DIM, 'left'],
  ['the rule', 820, rule ? GREEN : DIM, 'left']];
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => (entry.align === 'center' ? entry.x + wideOf(entry) / 2 : (entry.align === 'right' ? entry.x : entry.x + wideOf(entry)));
const leftOf = (entry) => (entry.align === 'center' ? entry.x - wideOf(entry) / 2 : (entry.align === 'right' ? entry.x - wideOf(entry) : entry.x));
// No two texts of one line meet.
const meeting = (picture) => {
  const found = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [leftOf(entry), rightOf(entry), entry.text]).sort((one, two_) => one[0] - two_[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found;
};
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name) => (error) => error.name === name;
const s = (text, logprobs) => ({ text, logprobs });
const flat = (count, value) => Array.from({ length: count }, () => value);
const close = (one, other_) => Math.abs(one - other_) <= 1e-9 * Math.max(1, Math.abs(one), Math.abs(other_));

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const samples = trace.tickets.flatMap((ticket) => ticket.samples);
  assert.deepEqual([samples.map((sample) => sample.text), samples.map((sample) => sample.tokens), samples.map((sample) => sample.total), samples.map((sample) => sample.each), samples.map((sample, row) => (sample.short ? row : -1)).filter((row) => row >= 0),
    trace.tickets.map((ticket, number) => 3 * number + ticket.shipped), trace.tickets.map((ticket, number) => 3 * number + ticket.rule), trace.shipped, trace.rule, trace.practice, samples.map((sample) => sample.logprobs)],
    [TEXTS, TOKENS, [-0.9, -1.4, -8.4, -1.98, -1.1, -2, -1.05, -2.8, -3.85], [-0.45, -0.2, -0.7, -0.22, -0.55, -0.5, -0.15, -0.7, -0.296153846], SHORT, SHIPPED, RULE, { shortest: 2, tokens: [2, 2, 7] }, { shortest: 0, tokens: [7, 9, 7], probability: 0.818730753 },
      { least: 5, shipped: [{ text: 'Done.', tokens: 2, each: -0.075 }, { text: 'Yes.', tokens: 2, each: -0.2 }, { text: 'Ok.', tokens: 2, each: -0.03 }],
        answer: [{ text: 'Your order was shipped today.', tokens: 6, each: -0.25 }, { text: 'Yes.', tokens: 2, each: -0.2 }, { text: 'Please try that again.', tokens: 5, each: -0.2 }] }, LOGPROBS]);
  assert.deepEqual([TOTALS.map(Number), EACHS.map(Number), LOGPROBS.map((logprobs) => logprobs.length), SHOWN.map((text) => text.length <= 33), TEXTS.map((text, row) => (text.length > 33 ? `${text.slice(0, 30)}...` : text))],
    [samples.map((sample) => Number(sample.total.toFixed(2))), samples.map((sample) => Number(sample.each.toFixed(2))), TOKENS, Array(9).fill(true), SHOWN], 'the numbers of the picture are those of the trace with two decimals, and a text of more than 33 letters is cut to 30 and three points');
  // The functions, against what they must give, worked out another way: the total from whole hundredths, and the
  // pick of a ticket as the sample that no other sample beats.
  const next = seeded(1551);
  for (let round = 0; round < 300; round += 1) {
    const where_ = `round ${round}`;
    const tickets = Array.from({ length: 1 + Math.floor(next() * 4) }, () => Array.from({ length: 1 + Math.floor(next() * 4) }, (unused, place) => s(`sample ${place}`, Array.from({ length: Math.floor(next() * 12) }, () => -(1 + Math.floor(next() * 150)) / 100))));
    for (const samples_ of tickets) {
      for (const sample of samples_) {
        const hundredths = sample.logprobs.reduce((sum, value) => sum + Math.round(value * 100), 0);
        assert.ok(close(total(sample), hundredths / 100) && tokens(sample) === sample.logprobs.length && (sample.logprobs.length === 0 ? perToken(sample) === -Infinity : close(perToken(sample), hundredths / 100 / sample.logprobs.length)), where_);
      }
    }
    for (const [score, exact] of [[total, (sample) => sample.logprobs.reduce((sum, value) => sum + Math.round(value * 100), 0)],
      [perToken, (sample) => (sample.logprobs.length === 0 ? -Infinity : sample.logprobs.reduce((sum, value) => sum + Math.round(value * 100), 0) / sample.logprobs.length)]]) {
      const picks = kept(tickets, score);
      tickets.forEach((samples_, number) => {
        const place = samples_.indexOf(picks[number]);
        assert.ok(place >= 0 && samples_.every((sample) => exact(sample) <= exact(picks[number]) + 1e-9), where_);
      });
      const fewest = tickets.filter((samples_, number) => samples_.every((sample) => sample.logprobs.length >= picks[number].logprobs.length)).length;
      assert.equal(shortestKept(tickets, picks), fewest, where_);
    }
    const least = Math.floor(next() * 8);
    for (const samples_ of tickets) {
      const enough = longEnough(samples_, least, 'answer');
      const wanted = samples_.filter((sample) => sample.logprobs.length >= least);
      assert.deepEqual([enough, longEnough(samples_, least, 'shipped') === samples_], [wanted.length ? wanted : samples_, true], where_);
    }
  }
  const a = s('a', [-0.5]), b = s('b', [-0.25, -0.75]), c = s('c', [-0.2]), d = s('d', [-0.9]), none = s('', []);
  assert.deepEqual([total(none), perToken(none), tokens(none), total(b), perToken(b), tokens(b), kept([], total), kept([[d]], total), kept([[a, b]], perToken), kept([[b, a]], perToken), kept([[a, c], [d]], total), kept([[none, c]], total), kept([[none, c]], perToken),
    kept([[c, none]], total), kept([[none, s('also', [])]], perToken)[0].text, kept([[a, b, c]], tokens), shortestKept([], []), shortestKept([[a, b], [b, a, b]], [a, a]), shortestKept([[a, b], [b, a, b]], [b, b]), shortestKept([[a, c]], [c]),
    shortestKept([[none, c]], [none]), longEnough([a, b, c], 2, 'answer'), longEnough([a, b, c], 3, 'answer'), longEnough([], 3, 'answer'), longEnough([a, b, c], 1, 'answer'), longEnough([a, b, c], 0, 'shipped'), longEnough([a, b], 2, 'answer') === longEnough([a, b], 2, 'answer')],
    [0, -Infinity, 0, -1, -0.5, 2, [], [d], [a], [b], [c, d], [none], [c], [none], '', [b], 0, 2, 0, 1, 1, [b], [a, b, c], [], [a, b, c], [a, b, c], false],
    'the sum of no tokens is 0, the highest total there is; of samples that are level the first is kept; a pick that is level with the shortest sample counts; and the answer of the practice builds a new list');
  for (const call of [() => kept([[]], total), () => kept([[a], []], perToken), () => shortestKept([[a]], []), () => shortestKept([], [a]), () => shortestKept([[]], [a])]) assert.throws(call, named('ValueError'));
  assert.deepEqual([[0.123456789012, -8.4000000000000004, 1 / 3, -Infinity, 0.30000000000000004, 12.3456789012, 0.000123456789012].map(nine), [-0.9, -0.2961538, 0, -1.985, -Infinity, 12.3456].map(two), several(1, 'ticket', 'tickets'), several(0, 'ticket', 'tickets'), several(3, 'ticket', 'tickets'),
    joined([]), joined([7]), joined([2, 7]), joined([2, 2, 7]), joined([1, 2, 3, 4]), have([7]), have([1]), have([2, 7]), have([2, 2, 7]), shortest(0, 3), shortest(1, 3), shortest(2, 3), shortest(1, 1), quoted({ text: 'Yes.', tokens: 2 }), quoted({ text: '', tokens: 0 }),
    short('x'.repeat(33)), short('x'.repeat(34)), short(''), [-0.05, -0.1, -0.15, -0.2, -0.25, -0.3, -0.33, -0.35, -0.4, -0.5, -0.6, -0.7, -0.8, -0.9, -0.02, -0.04, -0.85, -0.89, -1, -2.5, 0].map(highOf),
    [yOfRow(0, 0), yOfRow(2, 0), yOfRow(3, 1), yOfRow(8, 2), yOfRow(1, 1)], X_NOTE, ROWS],
    [[0.123456789, -8.4, 0.333333333, -Infinity, 0.3, 12.3456789, 0.000123456789], ['-0.90', '-0.30', '0.00', '-1.99', '-inf', '12.35'], '1 ticket', '0 tickets', '3 tickets', '', '7', '2 and 7', '2, 2 and 7', '1, 2, 3 and 4', 'the pick has 7 tokens', 'the pick has 1 token', 'the picks have 2 and 7 tokens',
      'the picks have 2, 2 and 7 tokens', '0 of 3 are the shortest sample of their ticket', '1 of 3 is the shortest sample of its ticket', '2 of 3 are the shortest sample of their ticket', '1 of 1 is the shortest sample of its ticket', '"Yes."', 'the empty sample',
      'x'.repeat(33), `${'x'.repeat(30)}...`, '', [1, 2, 3, 4, 5, 6, 7, 7, 8, 10, 12, 14, 16, 18, 1, 1, 17, 18, 18, 18, 1], [104, 148, 180, 300, 136], 28,
      { room: 9, head: 78, first: 104, pitch: 22, gap: 10, text: 96, letters: 33, columns: 340, wide: 8, step: 10, scale: 20, high: 18, most: 13, count: 500, total: 590, each: 680, shipped: 730, rule: 820, note: 322 }]);
  assert.deepEqual(LOGPROBS.flat().map(highOf), LOGPROBS.flat().map(high), 'the height of every column of the lesson, against the hundredths of its log probability');
  // Inputs that the picture refuses, each with the name of its error.
  for (const [changed, name, message] of [[{ tickets: [] }, 'IndexError', 'list index out of range'], [{ tickets: [[]] }, 'ValueError', 'max() arg is an empty sequence'], [{ tickets: [...data.tickets, [s('x', [-1])]] }, 'ValueError', 'more than 9 samples'],
    [{ tickets: [[s('', []), s('', [])]] }, 'ValueError', 'a ticket whose samples have no tokens'], [{ tickets: [data.tickets[0], [s('', [])]] }, 'ValueError', 'a ticket whose samples have no tokens'],
    [{ practice: { least: 5, tickets: [[]] } }, 'ValueError', 'max() arg is an empty sequence']]) assert.throws(() => buildTrace({ ...data, ...changed }), (error) => error.name === name && error.message === message, JSON.stringify(changed).slice(0, 80));
  assert.equal(buildTrace({ ...data, tickets: [...data.tickets.slice(0, 2), data.tickets[2].slice(0, 3)] }).tickets.length, 3, 'nine samples are not more than nine');

  // Other inputs, on which the words fall another way.
  const one = other({ tickets: [data.tickets[0]] }), uneven = other({ tickets: [data.tickets[0].slice(0, 2), data.tickets[1], data.tickets[2].slice(0, 1)] }),
    agree = other({ tickets: [[s('Yes.', [-0.1, -0.1]), s('It is so, as far as we can tell.', flat(9, -0.5))], [s('No.', [-0.2, -0.1]), s('Not that we know of.', flat(6, -0.6))]] }), third = other({ tickets: [data.tickets[2], data.tickets[0]] }),
    empty = other({ tickets: [[s('', []), s('Yes.', [-0.1, -0.2])], data.tickets[1]] }), long = other({ tickets: [[s('A reply that goes on for a good while and says rather little in the end.', flat(20, -0.3)), s('Ok.', [-0.4, -0.4])]] }),
    apart = other({ tickets: [data.tickets[0], data.tickets[1]] }), practiceOne = other({ practice: { least: 5, tickets: [data.practice.tickets[0]] } }), practiceNone = other({ practice: { least: 50, tickets: data.practice.tickets } }),
    least4 = other({ practice: { least: 4, tickets: data.practice.tickets } }), likely = other({ tickets: [[s('One token.', [-0.9]), s('Two of them.', [-0.1, -0.1])]] }),
    practiceMean = other({ practice: { least: 5, tickets: [[s('Five tokens that are likely.', flat(5, -0.3)), s('Ten tokens, each of them a little more likely than those.', flat(10, -0.2)), s('Two.', [-0.25, -0.25])]] } });
  const end = (given) => drawn(999, given.of);
  const title = (given) => end(given).written[0].text;
  const lines = (given) => results(end(given)).map((entry) => entry.text);
  assert.deepEqual([one.words.includes('For 1 ticket the teacher wrote samples, 3 in all, and one of them is kept as the target for the student.'), one.words.includes('For 1 of 1 ticket the sample that is kept is the shortest of its ticket.'),
    one.words.includes('For 0 of 1 ticket the pick is the shortest sample.'), title(one), lines(one).slice(0, 2), column(end(one), 28), column(end(one), 96).length, [one.of(999).rows, one.of(999).totals, one.of(999).shippedPicks, one.of(999).eachs, one.of(999).rulePicks],
    column(end(one), 730), column(end(one), 820)],
    [true, true, true, '1 ticket: by the total the shortest sample is kept 1 time, and per token 0 times', ['as shipped: by the total, the pick has 2 tokens, and 1 of 1 is the shortest sample of its ticket',
      'with the rule: per token, the pick has 7 tokens, and 0 of 1 are the shortest sample of their ticket'], [['ticket 1', 104, DIM, 'left']], 3, [3, 3, 1, 3, 1], [['kept', 104, RED, 'left']], [['kept', 126, GREEN, 'left']]],
    'one ticket: three rows, one pick for each way, and words in the singular');
  assert.deepEqual([uneven.traced.tickets.map((ticket) => ticket.samples.length), column(end(uneven), 96).map((entry) => entry[1]), column(end(uneven), 28), uneven.traced.shipped, uneven.traced.rule.shortest, title(uneven), lines(uneven)[1],
    uneven.words.includes('For 3 of 3 tickets the sample that is kept is the shortest of its ticket.'), uneven.words.includes('For 1 of 3 tickets the pick is the shortest sample, and for 1 of them both ways keep the same sample.'),
    column(end(uneven), 730).map((entry) => entry[1]), column(end(uneven), 820).map((entry) => entry[1]), [uneven.of(999).rows, uneven.of(999).totals, uneven.of(999).eachs, uneven.of(999).shippedPicks, uneven.of(999).rulePicks]],
    [[2, 3, 1], [104, 126, 158, 180, 202, 234], [['ticket 1', 104, DIM, 'left'], ['ticket 2', 158, DIM, 'left'], ['ticket 3', 234, DIM, 'left']], { shortest: 3, tokens: [2, 2, 7] }, 1,
      '3 tickets: by the total the shortest sample is kept 3 times, and per token 1 time', 'with the rule: per token, the picks have 7, 9 and 7 tokens, and 1 of 3 is the shortest sample of its ticket', true, true, [104, 180, 234], [126, 158, 234], [6, 6, 6, 3, 3]],
    'tickets of two, three and one samples: every ticket begins a row and a gap after the one before it, and a ticket with one sample keeps it either way');
  assert.deepEqual([agree.words.includes('For ticket 1 "Yes." has the highest total, with 2 tokens. For 2 of 2 tickets the sample that is kept is the shortest of its ticket.'),
    agree.words.includes('Per token, ticket 1 keeps the same sample, with -0.10 a token. For 2 of 2 tickets the pick is the shortest sample, and for 2 of them both ways keep the same sample.'),
    agree.words.includes('-0.10 a token means that a typical token of that text had a probability of 0.90.'), textsAt(end(agree), 322)[0][0], third.words.includes('For ticket 1 "Yes, from ten to four." has the highest total, with 7 tokens. For 1 of 2 tickets'),
    third.words.includes('Per token, ticket 1 keeps the same sample, with -0.15 a token. For 0 of 2 tickets the pick is the shortest sample, and for 1 of them both ways keep the same sample.'), lines(third)[0],
    apart.words.includes('For 0 of 2 tickets the pick is the shortest sample.'), apart.words.includes('both ways keep'), likely.traced.tickets[0], likely.words.includes('For ticket 1 "Two of them." has the highest total, with 2 tokens. For 0 of 1 ticket'),
    column(end(likely), 730), column(end(likely), 820), other({ tickets: [[s('Yes', [-0.1]), s('Yes, it is.', flat(5, -0.2))]] }).words.includes('For ticket 1 "Yes" has the highest total, with 1 token. For 1 of 1 ticket')],
    [true, true, true, '-0.10 a token: a typical token of "Yes." had a probability of 0.90', true, true, 'as shipped: by the total, the picks have 7 and 2 tokens, and 1 of 2 is the shortest sample of its ticket', true, false,
      { samples: [{ text: 'One token.', logprobs: [-0.9], tokens: 1, total: -0.9, each: -0.9, short: true }, { text: 'Two of them.', logprobs: [-0.1, -0.1], tokens: 2, total: -0.2, each: -0.1, short: true }], shipped: 1, rule: 1 }, true,
      [['kept', 126, RED, 'left']], [['kept', 126, GREEN, 'left']], true],
    'where the short sample is also the most likely per token both ways keep it; where no ticket has one pick for both ways, the caption does not speak of it; and a shorter sample does not win by the total when its one token is unlikely');
  assert.deepEqual([empty.traced.tickets[0].shipped, empty.traced.tickets[0].rule, empty.words.includes('For ticket 1 the empty sample has the highest total, with 0 tokens.'), empty.words.includes('Per token, ticket 1 keeps "Yes." with -0.15 a token, where the empty sample has -inf.'),
    column(end(empty), 590).slice(0, 2), column(end(empty), 680).slice(0, 2), column(end(empty), 500).slice(0, 2), tokenRects(end(empty)).filter((rect) => rect[1] < 110).length, lines(empty)[0],
    [empty.of(999).rows, empty.of(999).totals, empty.of(999).eachs, empty.of(999).shippedPicks], column(end(empty), 96).map((entry) => entry[1])],
    [0, 1, true, true, [['0.00', 104, RED, 'right'], ['-0.30', 126, DIM, 'right']], [['-inf', 104, DIM, 'right'], ['-0.15', 126, GREEN, 'right']], [['0', 104, AMBER, 'right'], ['2', 126, AMBER, 'right']], 0,
      'as shipped: by the total, the picks have 0 and 2 tokens, and 2 of 2 are the shortest sample of their ticket', [5, 5, 5, 2], [104, 126, 158, 180, 202]],
    'a sample with no tokens has a total of 0.00, which is kept as shipped, and minus infinity per token; it has no columns');
  assert.deepEqual([column(end(long), 96), tokenRects(end(long)).filter((rect) => rect[1] <= 105).length, tokenRects(end(long)).filter((rect) => rect[1] <= 105).at(-1), end(long).written.filter((entry) => entry.text === '+').map((entry) => [entry.x, entry.y, entry.color, entry.align]),
    column(end(long), 500), end(one).written.filter((entry) => entry.text === '+').length, long.words.includes('Per token, ticket 1 keeps "A reply that goes on for a good while and says rather little in the end." with -0.30 a token, where "Ok." has -0.40.'),
    textsAt(end(long), 322)[0][0]],
    [[['A reply that goes on for a goo...', 104, INK, 'left'], ['Ok.', 126, INK, 'left']], 26, [460, 98, 8, 6, DIM], [[472, 104, DIM, 'left']], [['20', 104, DIM, 'right'], ['2', 126, AMBER, 'right']], 0, true,
      '-0.30 a token: a typical token of "A reply that goes on for a goo..." had a probability of 0.74'],
    'of a sample of 20 tokens the first 13 have a tick and a column, a plus sign says that there are more, and the number beside it is 20; a caption has the whole text, and the picture cuts it');
  assert.deepEqual([practiceOne.words.includes('Per token alone, the pick has 2 tokens; with the change, 6.'), lines(practiceOne)[2], practiceNone.words.includes('samples under 50 tokens are left out of the choice'),
    practiceNone.words.includes('Per token alone, the picks have 2, 2 and 2 tokens; with the change, 2, 2 and 2.'), column(end(practiceNone), 500).every((entry) => entry[2] === AMBER), textsAt(end(practiceNone), 364)[0][0],
    least4.traced.practice.answer.map((pick) => pick.tokens), column(end(least4), 500).filter((entry) => entry[2] === AMBER).map((entry) => entry[1]), lines(least4)[2], textsAt(end(least4), 364)[0][0],
    practiceMean.traced.practice, lines(practiceMean)[2]],
    [true, 'practice: in its own tickets, per token alone, the pick has 2 tokens; with the change, 6', true, true, true, 'practice: an amber number marks a sample under 50 tokens, which is left out where its ticket has one that is long enough', [6, 2, 5], [104, 202],
      'practice: in its own tickets, per token alone, the picks have 2, 2 and 2 tokens; with the change, 6, 2 and 5', 'practice: an amber number marks a sample under 4 tokens, which is left out where its ticket has one that is long enough',
      { least: 5, shipped: [{ text: 'Ten tokens, each of them a little more likely than those.', tokens: 10, each: -0.2 }], answer: [{ text: 'Ten tokens, each of them a little more likely than those.', tokens: 10, each: -0.2 }] },
      'practice: in its own tickets, per token alone, the pick has 10 tokens; with the change, 10'],
    'a least number that no sample reaches leaves every pick as it was and marks every sample; with a least number of 4 a sample of exactly four tokens is not marked; and the practice compares per token, where the total would keep the sample of two tokens');
  for (const given of [one, uneven, agree, third, empty, long, apart, practiceOne, practiceNone, least4, likely, practiceMean]) {
    assert.ok(end(given).written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), 'every text of every other input is inside the picture');
    assert.deepEqual(meeting(end(given)), [], 'no two texts of a line meet');
    for (const beat of given.line.beats) assert.ok(/^[A-Z0-9-]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
  }
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'total', 'shipped', 'each', 'rule', 'means', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['For each of 3 tickets the teacher wrote samples, 9 in all, and one of them is kept as the target for the student. A column stands for each token: the less likely the teacher found the token, the higher its column.',
    'What shipped compared the samples by their total log probability, the sum over the tokens. No log probability is above 0, so every token more lowers the total.',
    'For ticket 1 "Thanks." has the highest total, with 2 tokens. For 2 of 3 tickets the sample that is kept is the shortest of its ticket.',
    'The rule divides the total by the number of tokens. That is the log probability per token: how likely the teacher found a typical token of the text, whatever its length.',
    'Per token, ticket 1 keeps "Your refund was sent on Monday." with -0.20 a token, where "Thanks." has -0.45. For 0 of 3 tickets the pick is the shortest sample, and for 1 of them both ways keep the same sample.',
    '-0.20 a token means that a typical token of that text had a probability of 0.82. Per token says nothing about the length: a text of 2 likely tokens can still win.',
    'Practice variation: samples under 5 tokens are left out of the choice, unless no sample of the ticket is long enough. Per token alone, the picks have 2, 2 and 2 tokens; with the change, 6, 2 and 5.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  const first = trace.tickets[0].samples;
  const row = (sample) => `  ${String(sample.tokens).padStart(6)}  ${two(sample.total).padStart(6)}  ${two(sample.each).padStart(7)}  ${sample.text}\n`;
  const picked = (way) => trace.tickets.map((ticket, number) => `  ticket ${number + 1}  ${String(ticket.samples[ticket[way]].tokens).padStart(2)} tokens  ${ticket.samples[ticket[way]].text}\n`).join('');
  for (const printed of ['3 tickets, and 3 samples of the teacher for each, with the log probability of every token\n\nthe samples of ticket 1\n  tokens   total  a token\n',
    '       2   -0.90    -0.45  Thanks.\n       7   -1.40    -0.20  Your refund was sent on Monday.\n      12   -8.40    -0.70  It can take a while, so please wait and see.\n',
    'as shipped, the sample with the highest total is kept\n  ticket 1   2 tokens  Thanks.\n  ticket 2   2 tokens  Sorry.\n  ticket 3   7 tokens  Yes, from ten to four.\n  the shortest sample of its ticket was kept 2 times of 3\n',
    'with the rule, the sample with the highest log probability per token is kept\n  ticket 1   7 tokens  Your refund was sent on Monday.\n  ticket 2   9 tokens  Use the link on the sign in page.\n  ticket 3   7 tokens  Yes, from ten to four.\n',
    '  the shortest sample of its ticket was kept 0 times of 3\n  per token, the sample of ticket 1 has -0.20: a typical token of it had a probability of 0.82\nOK\n',
    first.map(row).join(''), `${picked('shipped')}  the shortest sample of its ticket was kept ${trace.shipped.shortest} times of ${trace.tickets.length}\n`,
    `${picked('rule')}  the shortest sample of its ticket was kept ${trace.rule.shortest} times of ${trace.tickets.length}\n  per token, the sample of ticket 1 has ${two(first[trace.tickets[0].rule].each)}: a typical token of it had a probability of ${two(trace.rule.probability)}\n`])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, 'samples under 5 tokens are left out of the choice, unless no sample of the ticket is long enough\n  ticket 1 keeps a sample of 6 tokens, -0.25 a token: Your order was shipped today.\n'
    + '  ticket 2 keeps a sample of 2 tokens, -0.20 a token: Yes.\n  ticket 3 keeps a sample of 5 tokens, -0.20 a token: Please try that again.\nOK\n');
  assert.equal(practiceOutput, `samples under ${trace.practice.least} tokens are left out of the choice, unless no sample of the ticket is long enough\n`
    + `${trace.practice.answer.map((pick, number) => `  ticket ${number + 1} keeps a sample of ${pick.tokens} tokens, ${two(pick.each)} a token: ${pick.text}\n`).join('')}OK\n`);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('by the total the word kept stands at a sample of two tokens for each of the first two tickets, in red', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), textsAt(early, 78), early.written.filter((entry) => entry.y > 90 && entry.y < 430).length, tokenRects(early).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], heads(false, false, false, false), 0, 0], 'at first the heading and the six heads of the table are there, all in grey, and no sample');
  const some = still(1.5);
  assert.deepEqual([scene(1.5).rows, column(some, 96), column(some, 28), column(some, 500), tokenRects(some), column(some, 590), [scene(0.35).rows, scene(0.45).rows, scene(2.5).rows, scene(3.05).rows, scene(4.3).rows]],
    [4, wantedColumn(SHOWN, 4, INK, 'left'), [['ticket 1', 104, DIM, 'left'], ['ticket 2', 180, DIM, 'left']], wantedColumn(TOKENS, 4, DIM, 'right'), wantedRects(4), [], [0, 1, 8, 9, 9]],
    'the samples come one after another: the text, a tick and a column for each token, and the number of tokens; the name of a ticket comes with its first sample');
  const start = drawn(endOf('start'));
  assert.deepEqual([tokenRects(start).length, tokenRects(start).filter((rect) => rect[4] === TRACK).length, tokenRects(start).filter((rect) => rect[4] === DIM).map((rect) => rect[3]).slice(0, 9), Math.max(...tokenRects(start).map((rect) => rect[3])),
    tokenRects(start).filter((rect) => rect[4] === DIM).every((rect) => rect[1] + rect[3] === ROW_Y.find((y) => y >= rect[1] && y - 19 < rect[1])), tokenRects(start).filter((rect) => rect[0] === 340 && rect[4] === DIM).map((rect) => [rect[1], rect[3]])],
    [120, 60, [12, 6, 4, 2, 6, 5, 3, 7, 1], 18, true, [[92, 12], [122, 4], [130, 18], [174, 6], [186, 16], [214, 10], [254, 2], [262, 16], [294, 6]]],
    'sixty tokens: the two of Thanks. are 12 and 6 high, where the seven of the answer are between 1 and 7; every column stands on the line of its sample');
  const totals = still(at('total', 1.4));
  assert.deepEqual([scene(at('total', 1.4)).totals, column(totals, 590), textsAt(totals, 78), textsAt(still(at('total', 0.35)), 78)[2], [scene(at('total', 0.35)).totals, scene(at('total', 0.45)).totals, scene(at('total', 2.65)).totals], column(totals, 730)],
    [5, wantedColumn(TOTALS, 5, DIM, 'right'), heads(true, false, false, false), ['total', 590, DIM, 'right'], [0, 1, 9], []], 'the totals come row by row, in grey, and the head of their column turns red with the first');
  const picking = still(at('shipped', 1.3));
  assert.deepEqual([scene(at('shipped', 1.3)).shippedPicks, column(picking, 730), column(picking, 590), textsAt(picking, 78)[4], textsAt(still(at('shipped', 0.35)), 78)[4],
    [scene(at('shipped', 0.35)).shippedPicks, scene(at('shipped', 0.45)).shippedPicks, scene(at('shipped', 0.8)).shippedPicks, scene(at('shipped', 1.9)).shippedPicks, scene(at('shipped', 2.3)).shippedPicks], results(picking).length],
    [2, [['kept', 104, RED, 'left'], ['kept', 202, RED, 'left']], wantedColumn(TOTALS, 9, (row) => (row === 0 || row === 4 ? RED : DIM), 'right'), ['as shipped', 730, RED, 'left'], ['as shipped', 730, DIM, 'left'], [0, 1, 1, 3, 3], 0],
    'for one ticket after another the highest total turns red and the word kept appears beside it: first Thanks., then Sorry.');
  const fading = results(still(at('shipped', 3.05)));
  assert.deepEqual([fading.length, Math.round(fading[0].alpha * 100)], [1, 50], 'a result fades in: half there in the middle of its half second');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([column(shipped, 730), column(shipped, 590), results(shipped).map((entry) => [entry.text, entry.x, entry.y, entry.color]), column(shipped, 680), column(shipped, 820), SHIPPED.map((row) => TOKENS[row]),
    [0, 1, 2].map((number) => Math.max(...TOTALS.slice(3 * number, 3 * number + 3).map(Number)))],
    [[['kept', 104, RED, 'left'], ['kept', 202, RED, 'left'], ['kept', 256, RED, 'left']], wantedColumn(TOTALS, 9, (row) => (SHIPPED.includes(row) ? RED : DIM), 'right'), [[SHIPPED_LINE, 28, 386, RED]], [], [], [2, 2, 7], [-0.9, -1.1, -1.05]],
    'the highest totals are -0.90, -1.10 and -1.05: for the third ticket that is the answer of seven tokens, since its sample of four tokens is unlikely');
  assert.deepEqual([28 + 8 * 6.3 * 1.1 < 96, 96 + 33 * 6.3 * 1.1 < 340, 340 + 13 * 10 <= 500 - 2 * 6.3 * 1.1, 500 < 590 - 5 * 6.3 * 1.1, 590 < 680 - 9 * 6.3 * 1.1, 680 < 730, 730 + 10 * 6.3 * 1.1 < 820, 820 + 8 * 6.3 * 1.1 < W, 300 + 3 < 322 - 8, 322 + 3 < 342 - 8,
    104 + 22 * 8 + 10 * 2, 18 < 22 - 3, ROW_Y.map((y, row) => y - (104 + 22 * row + 10 * Math.floor(row / 3)))],
    [true, true, true, true, true, true, true, true, true, true, 300, true, Array(9).fill(0)],
    'the name of a ticket ends before the texts, a text of 33 letters before the tokens, thirteen tokens before the number beside them, and no column of numbers runs into the next; the highest column leaves the row above alone');
});

test('per token the word kept stands at the whole answers, in green, and never at the shortest sample', () => {
  const eachs = still(at('each', 1.4));
  assert.deepEqual([scene(at('each', 1.4)).eachs, column(eachs, 680), textsAt(eachs, 78), textsAt(still(at('each', 0.35)), 78)[3], [scene(at('each', 0.35)).eachs, scene(at('each', 0.45)).eachs, scene(at('each', 2.65)).eachs], column(eachs, 820)],
    [5, wantedColumn(EACHS, 5, DIM, 'right'), heads(true, true, true, false), ['per token', 680, DIM, 'right'], [0, 1, 9], []], 'the numbers per token come row by row, and the head of their column turns green with the first');
  const picking = still(at('rule', 1.3));
  assert.deepEqual([scene(at('rule', 1.3)).rulePicks, column(picking, 820), column(picking, 680), textsAt(picking, 78)[5], textsAt(still(at('rule', 0.35)), 78)[5],
    [scene(at('rule', 0.35)).rulePicks, scene(at('rule', 0.45)).rulePicks, scene(at('rule', 0.8)).rulePicks, scene(at('rule', 1.9)).rulePicks], results(picking).length],
    [2, [['kept', 126, GREEN, 'left'], ['kept', 180, GREEN, 'left']], wantedColumn(EACHS, 9, (row) => (row === 1 || row === 3 ? GREEN : DIM), 'right'), ['the rule', 820, GREEN, 'left'], ['the rule', 820, DIM, 'left'], [0, 1, 1, 3], 1]);
  const rule = drawn(endOf('rule'));
  assert.deepEqual([column(rule, 820), column(rule, 680), column(rule, 730), column(rule, 590), results(rule).map((entry) => [entry.text, entry.x, entry.y, entry.color]), Math.round(results(still(at('rule', 3.05)))[1].alpha * 100), textsAt(rule, 322),
    RULE.map((row) => TOKENS[row]), [0, 1, 2].map((number) => Math.max(...EACHS.slice(3 * number, 3 * number + 3).map(Number))), RULE.filter((row) => SHIPPED.includes(row))],
    [[['kept', 126, GREEN, 'left'], ['kept', 180, GREEN, 'left'], ['kept', 256, GREEN, 'left']], wantedColumn(EACHS, 9, (row) => (RULE.includes(row) ? GREEN : DIM), 'right'), [['kept', 104, RED, 'left'], ['kept', 202, RED, 'left'], ['kept', 256, RED, 'left']],
      wantedColumn(TOTALS, 9, (row) => (SHIPPED.includes(row) ? RED : DIM), 'right'), [[SHIPPED_LINE, 28, 386, RED], [RULE_LINE, 28, 404, GREEN]], 50, [], [7, 9, 7], [-0.2, -0.22, -0.15], [6]],
    'the highest numbers per token are -0.20, -0.22 and -0.15: the answers of seven, nine and seven tokens; in the row of the seventh sample the word kept stands twice');
  const means = drawn(endOf('means'));
  assert.deepEqual([textsAt(means, 322), textsAt(still(at('means', 0.35)), 322), Math.round(still(at('means', 0.65)).written.filter((entry) => entry.y === 322)[0].alpha * 100), textsAt(means, 342), Math.exp(-0.2).toFixed(2)],
    [[[MEANS, 28, GREEN, 'left']], [], 50, [], '0.82'], 'e to the power of -0.20 is 0.82');
});

test('the practice variation has two lines, an amber number at every sample under five tokens, and a result', () => {
  const practice = drawn(endOf('practice'));
  const before = drawn(endOf('means'));
  assert.deepEqual([textsAt(practice, 342), textsAt(practice, 364), column(practice, 500), column(before, 500), results(practice).map((entry) => [entry.text, entry.color])[2], results(still(at('practice', 2.4))).length, textsAt(still(at('practice', 0.35)), 364),
    column(still(at('practice', 0.35)), 500).filter((entry) => entry[2] === AMBER).length, column(still(at('practice', 0.45)), 500).filter((entry) => entry[2] === AMBER).length,
    still(at('practice', 0.65)).written.filter((entry) => entry.y === 342 || entry.y === 364).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(still(at('practice', 2.85)))[2].alpha * 100), TOKENS.map((count, row) => (count < 5 ? row : -1)).filter((row) => row >= 0)],
    [[[PRACTICE, 28, AMBER, 'left']], [[PRACTICE_MARK, 28, AMBER, 'left']], wantedColumn(TOKENS, 9, (row) => (SHORT.includes(row) ? AMBER : DIM), 'right'), wantedColumn(TOKENS, 9, DIM, 'right'), [PRACTICE_LINE, AMBER], 2, [], 0, 4, [50, 50], 50, SHORT],
    'the numbers 2, 2, 4 and 4 turn amber: the samples that the practice variation would leave out of the choice');
});

test('the steps come in order: the samples, the totals, what shipped keeps, the numbers per token, what the rule keeps, what a number per token means, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.rows, now.totals, now.eachs].every((value) => Number.isInteger(value) && value >= 0 && value <= 9) && [now.shippedPicks, now.rulePicks].every((value) => Number.isInteger(value) && value >= 0 && value <= 3), where_);
    assert.ok([now.shippedLine, now.ruleLine, now.means, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.totals > 0) assert.equal(now.rows, 9, where_);
    if (now.shippedPicks > 0) assert.equal(now.totals, 9, where_);
    if (now.shippedLine > 0) assert.equal(now.shippedPicks, 3, where_);
    if (now.eachs > 0) assert.equal(now.shippedLine, 1, where_);
    if (now.rulePicks > 0) assert.equal(now.eachs, 9, where_);
    if (now.ruleLine > 0) assert.equal(now.rulePicks, 3, where_);
    if (now.means > 0) assert.equal(now.ruleLine, 1, where_);
    if (now.practice > 0) assert.equal(now.means, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['start', 0.4, 'rows'], ['total', 0.4, 'totals'], ['shipped', 0.4, 'shippedPicks'], ['shipped', 2.8, 'shippedLine'], ['each', 0.4, 'eachs'], ['rule', 0.4, 'rulePicks'], ['rule', 2.8, 'ruleLine'], ['means', 0.4, 'means'],
    ['practice', 0.4, 'practice'], ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.05))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([scene(1.5).rows, scene(at('total', 1.4)).totals, scene(at('each', 1.4)).eachs, scene(at('shipped', 1.3)).shippedPicks, scene(at('rule', 1.3)).rulePicks], [4, 5, 5, 2, 2], 'the rows, the numbers and the picks come at an even pace');
  // At every moment the picture agrees with itself: the heads, the rows that have come, the numbers, the picks, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = still(t);
    const moving = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([textsAt(picture, 78), column(picture, 96), column(picture, 28), tokenRects(picture)],
      [heads(now.totals > 0, now.eachs > 0, now.shippedPicks > 0, now.rulePicks > 0), wantedColumn(SHOWN, now.rows, INK, 'left'), [0, 1, 2].filter((number) => 3 * number < now.rows).map((number) => [`ticket ${number + 1}`, ROW_Y[3 * number], DIM, 'left']), wantedRects(now.rows)], where_);
    assert.deepEqual([column(picture, 500), column(picture, 590), column(picture, 680), column(picture, 730), column(picture, 820)],
      [wantedColumn(TOKENS, now.rows, (row) => (now.practice > 0 && SHORT.includes(row) ? AMBER : DIM), 'right'), wantedColumn(TOTALS, now.totals, (row) => (SHIPPED.slice(0, now.shippedPicks).includes(row) ? RED : DIM), 'right'),
        wantedColumn(EACHS, now.eachs, (row) => (RULE.slice(0, now.rulePicks).includes(row) ? GREEN : DIM), 'right'), SHIPPED.slice(0, now.shippedPicks).map((row) => ['kept', ROW_Y[row], RED, 'left']), RULE.slice(0, now.rulePicks).map((row) => ['kept', ROW_Y[row], GREEN, 'left'])], where_);
    assert.deepEqual([textsAt(picture, 322).length, textsAt(picture, 342).length, textsAt(picture, 364).length, results(picture).map((entry) => entry.y)],
      [now.means > 0 ? 1 : 0, now.practice > 0 ? 1 : 0, now.practice > 0 ? 1 : 0, [...(now.shippedLine > 0 ? [386] : []), ...(now.ruleLine > 0 ? [404] : []), ...(now.practiceLine > 0 ? [422] : [])]], where_);
    assert.deepEqual([picture.rects.filter((rect) => rect.y < 430).length, picture.written.length],
      [2 * TOKENS.slice(0, now.rows).reduce((sum, count) => sum + count, 0),
        2 + 6 + Math.ceil(now.rows / 3) + 2 * now.rows + now.totals + now.eachs + now.shippedPicks + now.rulePicks + (now.means > 0 ? 1 : 0) + (now.practice > 0 ? 2 : 0) + results(picture).length + 4], where_);
    assert.ok(moving.written.every((entry) => rightOf(entry) <= W && leftOf(entry) >= 0), where_);
    assert.deepEqual([meeting(picture), meeting(moving)], [[], []], where_);
    assert.ok(moving.written.filter((entry) => entry.y === 451 || entry.y < 310).every((entry) => entry.alpha === 1) && moving.written.length === picture.written.length && moving.rects.length === picture.rects.length,
      `what does not fade in is drawn in full, also while it moves, and the moving picture draws every text and box of the picture at rest, ${where_}`);
  }
});

test('the final scene holds the nine samples with their tokens and both numbers, the picks of both ways, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'start', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.rows, now.totals, now.shippedPicks, now.shippedLine, now.eachs, now.rulePicks, now.ruleLine, now.means, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [9, 9, 3, 1, 9, 3, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.deepEqual([...calls].sort(), ['beginPath', 'fill', 'fillRect', 'fillText', 'rect', 'stroke'], 'boxes and texts, and the lines and rings of the motion');
  const said = written.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'sample', 'its tokens', 'total', 'per token', 'as shipped', 'the rule', 'ticket 1', 'ticket 3', ...SHOWN, ...TOTALS, ...EACHS, 'kept', MEANS, PRACTICE, PRACTICE_MARK, SHIPPED_LINE, RULE_LINE, PRACTICE_LINE, 'a token',
    'the highest total: kept as shipped', 'the highest per token: kept with the rule', 'practice'])
    assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, six heads, three names of tickets, four texts for each of nine samples, the word kept three times for each way, what a number per token means, two lines of the practice variation, three
  // results, and four labels of the key. Every box: a tick and a column for each of sixty tokens, and the five of the key.
  assert.deepEqual([last.written.length, 2 + 6 + 3 + 36 + 6 + 1 + 2 + 3 + 4, last.rects.length, 120 + 5, TOKENS.reduce((sum, count) => sum + count, 0)], [63, 63, 125, 125, 60]);
  assert.deepEqual([textsAt(last, 78), column(last, 96), column(last, 28), tokenRects(last), column(last, 500), column(last, 590), column(last, 680), column(last, 730), column(last, 820)],
    [heads(true, true, true, true), wantedColumn(SHOWN, 9, INK, 'left'), [['ticket 1', 104, DIM, 'left'], ['ticket 2', 180, DIM, 'left'], ['ticket 3', 256, DIM, 'left']], wantedRects(9), wantedColumn(TOKENS, 9, (row) => (SHORT.includes(row) ? AMBER : DIM), 'right'),
      wantedColumn(TOTALS, 9, (row) => (SHIPPED.includes(row) ? RED : DIM), 'right'), wantedColumn(EACHS, 9, (row) => (RULE.includes(row) ? GREEN : DIM), 'right'), SHIPPED.map((row) => ['kept', ROW_Y[row], RED, 'left']), RULE.map((row) => ['kept', ROW_Y[row], GREEN, 'left'])]);
  assert.deepEqual([textsAt(last, 322), textsAt(last, 342), textsAt(last, 364)], [[[MEANS, 28, GREEN, 'left']], [[PRACTICE, 28, AMBER, 'left']], [[PRACTICE_MARK, 28, AMBER, 'left']]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color, entry.align])],
    [[[30, 449, 8, 2, TRACK], [30, 440, 8, 8, DIM], [140, 446, 18, 2, RED], [450, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]],
      [['a token', 46, DIM, 'left'], ['the highest total: kept as shipped', 165, DIM, 'left'], ['the highest per token: kept with the rule', 475, DIM, 'left'], ['practice', 803, DIM, 'left']]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 475 + 41 * 6.3 * 1.1 < 778, 165 + 34 * 6.3 * 1.1 < 450, 46 + 7 * 6.3 * 1.1 < 140,
    last.written.filter((entry) => entry.align === 'left').every((entry) => [28, 46, 96, 165, 340, 475, 730, 803, 820].includes(entry.x)), last.written.filter((entry) => entry.align === 'right').every((entry) => [500, 590, 680].includes(entry.x)),
    last.written.filter((entry) => entry.align !== 'left' && entry.align !== 'right').length],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true, true, 0]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, scene(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const restingAt = (seconds) => frame(W, H, (moment) => ({ ...scene(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// A text that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming in; gives when it was first drawn.
const settles = (frames, find, rest, what, below = false, soon = 0.5) => {
  const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.alpha > 0 && find(item))]).filter(([, item]) => item);
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  return items[0][0];
};
// A ring that closes in on a box from CLOSE_IN px out, in its colour, and fades once it has closed; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (drawn) => drawn.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = frames.map(([t, drawn]) => [t, own(drawn)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2]), `the ring on ${what} is seen closing in`);
  assert.ok(items.find(([, item]) => within(item.box[2] - item.box[0], box[2]))[0] - items[0][0] <= 0.35, `the ring on ${what} has closed within 0.35 seconds of coming in`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2])).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  return items[0][0];
};
// The rings drawn in a step, each once, by colour and centre.
const boxesOf = (frames) => new Set(frames.flatMap(([, drawn]) => drawn.paths.filter((item) => item.kind === 'stroke' && item.alpha > 0)
  .map((item) => `${item.color} ${((item.box[0] + item.box[2]) / 2).toFixed(1)} ${((item.box[1] + item.box[3]) / 2).toFixed(1)}`)));
// Worked out apart from the model, at 6.3 px a character: the box of a number that ends at x, or of a text that begins
// at x, 4 px wider on each side, and 15 high from 11 over its line.
const endsAt = (x, y, text) => { const wide = Math.ceil(text.length * 6.3); return [x - wide - 4, y - 11, wide + 8, 15]; };
const beginsAt = (x, y, text) => { const wide = Math.ceil(text.length * 6.3); return [x - 4, y - 11, wide + 8, 15]; };
const rowIn = (y) => (item) => item.y <= y && item.y >= y - DROP;

test('in motion the samples drop into their rows one after another, the name of a ticket with its first sample, and the columns of a sample grow up from their ticks, from its first token to its last', () => {
  const frames = framesOf(beatOf('start'));
  const came = SHOWN.map((text, row) => {
    const own = settles(frames, (item) => item.text === text && item.x === 96, ROW_Y[row], `the sample ${text}`);
    const count = settles(frames, (item) => item.text === String(TOKENS[row]) && item.x === 500 && rowIn(ROW_Y[row])(item), ROW_Y[row], `the number of tokens of ${text}`);
    assert.ok(within(count, own), `the number of tokens comes with the text of ${text}`);
    if (row % 3 === 0) assert.ok(within(settles(frames, (item) => item.text === `ticket ${row / 3 + 1}` && item.x === 28, ROW_Y[row], `the name of ticket ${row / 3 + 1}`), own), 'the name of a ticket comes with its first sample');
    return own;
  });
  oneWay(came, 'the samples, in their order');
  assert.equal(howMany(came), 9);
  LOGPROBS.forEach((logprobs, row) => {
    const grown = logprobs.map((logprob, token) => {
      const items = frames.map(([t, drawn]) => [t, drawn.rects.find((rect) => rect.color === DIM && rect.x === 340 + 10 * token && rect.w === 8 && within(rect.y + rect.h, ROW_Y[row], 1e-6))]).filter(([, rect]) => rect);
      const heights = items.map(([, rect]) => rect.h);
      oneWay(heights, `the column of token ${token} of row ${row}`);
      assert.ok(heights[0] < 0.25 && within(heights.at(-1), high(logprob)), `the column of token ${token} of row ${row} grows from its tick to its height, standing on the line of its sample`);
      if (high(logprob) >= 6) assert.ok(howMany(heights) >= 5, `the column of token ${token} of row ${row} is seen growing`);
      assert.ok(within(items[0][0], came[row], 1e-9), `the columns of row ${row} come with its text`);
      return items.find(([, rect]) => within(rect.h, high(logprob)))[0];
    });
    oneWay(grown, `the columns of row ${row}, from its first token`);
    assert.ok(howMany(grown) === grown.length && grown.at(-1) - came[row] <= 0.8, `the columns of row ${row} are whole one after another, within 0.8 seconds of its coming`);
  });
});

test('in motion a red line runs along the ticks of each sample before its total comes, the sum over its tokens; the total drops in, and the line fades once the total is in place', () => {
  const frames = framesOf(beatOf('total'));
  const came = TOTALS.map((value, row) => {
    const wide = 10 * (TOKENS[row] - 1) + 8;
    const items = frames.map(([t, drawn]) => [t, drawn.paths.find((item) => item.kind === 'fill' && item.color === RED && item.alpha > 0 && within(item.box[0], 340, 1e-6) && within(item.box[1], ROW_Y[row] + 1, 1e-6) && within(item.box[3], ROW_Y[row] + 3, 1e-6))])
      .filter(([, item]) => item);
    const widths = items.map(([, item]) => item.box[2] - item.box[0]);
    oneWay(widths, `the line along row ${row}`);
    assert.ok(howMany(widths) >= 5 && widths[0] < wide / 4 && within(widths.at(-1), wide), `the line along row ${row} runs from its first tick to the end of its last`);
    const whole = items.find(([, item]) => within(item.box[2] - item.box[0], wide))[0];
    const dropped = settles(frames, (item) => item.text === value && item.x === 590 && rowIn(ROW_Y[row])(item), ROW_Y[row], `the total ${value}`);
    const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], wide)).map(([t, item]) => [t, item.alpha]);
    oneWay(alphas.map(([, alpha]) => -alpha), `the line along row ${row}, fading`);
    const fades = alphas.find(([, alpha]) => alpha < 1);
    assert.ok(whole <= dropped && dropped - whole <= 0.05, `the line along row ${row} is whole as its total comes in`);
    assert.ok(fades[0] - dropped >= 0.3 && alphas.at(-1)[1] < 0.1, `the line along row ${row} fades once the total is in place`);
    return dropped;
  });
  oneWay(came, 'the totals, in their order');
  assert.equal(howMany(came), 9);
  assert.equal(boxesOf(frames).size, 0, 'no ring in this step');
});

test('in motion, as shipped, a red ring closes on the highest total of one ticket after another as the word kept drops in beside it; the rings fade, and the result rises in', () => {
  const frames = framesOf(beatOf('shipped'));
  const came = SHIPPED.map((row) => {
    const ringed = closesOn(frames, RED, endsAt(590, ROW_Y[row], TOTALS[row]), `the total ${TOTALS[row]}`);
    const word = settles(frames, (item) => item.text === 'kept' && item.x === 730 && rowIn(ROW_Y[row])(item), ROW_Y[row], `the word kept as shipped in row ${row}`);
    assert.ok(within(ringed, word, 0.03), `the ring on ${TOTALS[row]} comes with its word kept`);
    return word;
  });
  oneWay(came, 'the tickets, in their order');
  assert.equal(howMany(came), 3);
  const told = settles(frames, (item) => item.text === SHIPPED_LINE, 386, 'the result as shipped', true, 0.6);
  assert.ok(came.at(-1) < told, 'the picks, then the result');
  assert.equal(boxesOf(frames).size, 3, 'a ring for each ticket');
});

test('in motion each number per token slides in from the left into its place, row by row', () => {
  const frames = framesOf(beatOf('each'));
  const came = EACHS.map((value, row) => {
    const items = frames.map(([t, drawn]) => [t, drawn.texts.find((item) => item.text === value && item.y === ROW_Y[row] && item.x <= 680 + 1e-9 && item.x >= 680 - GLIDE - 1e-6)]).filter(([, item]) => item);
    const xs = items.map(([, item]) => item.x);
    oneWay(xs, `the number per token of row ${row}`);
    assert.ok(howMany(xs) >= 5 && within(xs[0], 680 - GLIDE, 1) && within(xs.at(-1), 680), `the number per token of row ${row} slides ${GLIDE} px into place`);
    assert.ok(items.find(([, item]) => within(item.x, 680))[0] - items[0][0] <= 0.5, `the number per token of row ${row} is in place within half a second of coming in`);
    return items[0][0];
  });
  oneWay(came, 'the numbers per token, in their order');
  assert.equal(howMany(came), 9);
  assert.equal(boxesOf(frames).size, 0, 'no ring in this step');
  assert.ok(680 - GLIDE - 5 * 6.3 * 1.1 > 590, 'a number per token stays clear of the totals as it slides');
});

test('in motion, with the rule, a green ring closes on the highest number per token of one ticket after another as the word kept drops in beside it; the rings fade, and the result rises in', () => {
  const frames = framesOf(beatOf('rule'));
  const came = RULE.map((row) => {
    const ringed = closesOn(frames, GREEN, endsAt(680, ROW_Y[row], EACHS[row]), `the number per token ${EACHS[row]}`);
    const word = settles(frames, (item) => item.text === 'kept' && item.x === 820 && rowIn(ROW_Y[row])(item), ROW_Y[row], `the word kept with the rule in row ${row}`);
    assert.ok(within(ringed, word, 0.03), `the ring on ${EACHS[row]} comes with its word kept`);
    return word;
  });
  oneWay(came, 'the tickets, in their order');
  assert.equal(howMany(came), 3);
  const told = settles(frames, (item) => item.text === RULE_LINE, 404, 'the result of the rule', true, 0.6);
  assert.ok(came.at(-1) < told, 'the picks, then the result');
  assert.equal(boxesOf(frames).size, 3, 'a ring for each ticket');
});

test('in motion what a number per token means rises in, then a green ring closes on the -0.20 it speaks of, and then on the text of that sample', () => {
  const frames = framesOf(beatOf('means'));
  const told = settles(frames, (item) => item.text === MEANS, 322, 'what -0.20 a token means', true, 0.6);
  const onNumber = closesOn(frames, GREEN, endsAt(680, ROW_Y[1], '-0.20'), 'the -0.20 of the answer');
  const onText = closesOn(frames, GREEN, beginsAt(96, ROW_Y[1], 'Your refund was sent on Monday.'), 'the text of the answer');
  assert.ok(told < onNumber && onNumber < onText, 'the line, then the number, then the text');
  assert.equal(boxesOf(frames).size, 2, 'two rings in this step');
});

test('in motion the two lines of the practice variation drop in, then an amber ring closes on the number of tokens of each sample under five, one after another, and the result rises in', () => {
  const frames = framesOf(beatOf('practice'));
  const first = settles(frames, (item) => item.text === PRACTICE, 342, 'the first line of the practice variation', false, 0.6);
  const second = settles(frames, (item) => item.text === PRACTICE_MARK, 364, 'the second line of the practice variation', false, 0.6);
  assert.ok(within(first, second), 'the two lines come together');
  const rings = SHORT.map((row) => closesOn(frames, AMBER, endsAt(500, ROW_Y[row], String(TOKENS[row])), `the ${TOKENS[row]} tokens of row ${row}`));
  oneWay(rings, 'the rings, from the top');
  assert.ok(howMany(rings) === 4 && first < rings[0], 'four rings one after another, once the lines are there');
  const told = settles(frames, (item) => item.text === PRACTICE_LINE, 422, 'the result of the practice variation', true, 0.6);
  assert.ok(rings[0] < told, 'the rings begin before the result');
  assert.equal(boxesOf(frames).size, 4, 'a ring for each sample under five tokens');
});

test('every step ends on the picture at rest: no ring and no line are left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  const picture = (drawn) => JSON.stringify([drawn.rects, drawn.strokes, drawn.texts, drawn.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual([motion.rings, motion.sweeps.filter(Boolean)], [[], []], `${beat.kind}: no ring and no line`);
    const values = [...motion.rows, ...motion.bars.flat(), ...motion.totals, ...motion.eachs, ...motion.shipped, ...motion.rule, ...Object.values(motion.lines)];
    assert.ok(values.length === 9 + 60 + 9 + 9 + 3 + 3 + 5 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});
