// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, words, shared, best, asShipped, byTheRule, searchAll, several, all, turnOf, scoreOf, unitOf, ordinal, X_NOTE, ROWS, COLS, TEXT, W, H }
  from '../scenarios/search-a-follow-up-with-the-question-before-it/visuals/followUpModel.js';

const from = (relative) => new URL(`../scenarios/search-a-follow-up-with-the-question-before-it/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('conversation.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const NAMES = expected.pages.map((page) => page[0]), TURNS = expected.turns, Q = data.questions;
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
// Places in the picture, worked out here. A page has a row 26 under the row before it, the first at 124: its name
// at 28, a bar 14 high from 150 in which a word of the question is 130 wide and a word of the question before it
// 65, the score at 625, the place among the best at 676, and the mark of the page that answers at 726.
const rowY = (place) => 124 + place * 26;
const barsOf = (picture, place) => picture.rects.filter((rect) => rect.y === rowY(place)).map((rect) => [rect.x, rect.w, rect.h, rect.color]);
const wantedBars = (turn, place, ruled, base = 1, half = 1, unit = 130) => {
  const first = Math.round(turn.last[place] * unit * base), second = ruled ? Math.round((turn.earlier[place] * unit * half) / 2) : 0;
  return [...(first > 0 ? [[150, first, 14, TRACK]] : []), ...(second > 0 ? [[150 + first, second, 14, GREEN]] : [])];
};
const marksOf = (picture, place) => picture.written.filter((entry) => entry.y === rowY(place) + 11 && entry.x > 600).map((entry) => [entry.text, entry.x, entry.color]);
// The marks of a row as they must be: the score when it is not zero, the place among the pages that are given, and
// the mark of the page that answers the question, green when it is among them and red when it is not.
const wantedMarks = (turn, place, ruled) => {
  const given = ruled ? turn.rule.names : turn.shipped.names, isFound = ruled ? turn.rule.found : turn.shipped.found, score = ruled ? turn.last[place] + turn.earlier[place] / 2 : turn.last[place];
  const name = NAMES[place], rank = given.indexOf(name);
  return [...(score > 0 ? [[String(score), 625, DIM]] : []), ...(rank >= 0 ? [[['1st', '2nd', '3rd'][rank], 676, INK]] : []), ...(name === turn.wanted ? [[isFound ? 'answers it' : 'answers it: not found', 726, isFound ? GREEN : RED]] : [])];
};
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The right end of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const rightOf = (entry) => entry.x + entry.text.length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.found, trace.turns.map((turn) => [turn.shipped.names, turn.rule.names]), trace.turns[1].last, trace.turns[1].earlier, trace.turns[1].words, trace.turns[1].before, trace.practice.shipped, trace.practice.answer, unitOf(trace)],
    [{ shipped: 2, rule: 4 }, [[['schedule', 'export'], ['schedule', 'export']], [['report', 'calendar'], ['schedule', 'report']], [['plans', 'students'], ['plans', 'students']], [['card', 'archive'], ['students', 'card']]], [2, 0, 3, 3, 0, 0, 0, 0], [3, 3, 0, 0, 0, 0, 0, 0],
      ['get', 'every', 'month'], ['export', 'invoices', 'file'], { found: 2, third: ['guests', 'letters'], next: ['plans', 'students'] }, { found: 3, third: ['arrival', 'guests'], next: ['plans', 'students'] }, 130]);
  // The parts of the port on seeded pages and questions, against counts made another way.
  const next = seeded(1381);
  const stop = ['w0', 'w1'];
  const some = (count) => Array.from({ length: count }, () => `w${Math.floor(next() * 14)}`).join(' ');
  for (let round = 0; round < 300; round += 1) {
    const pages = Array.from({ length: 2 + Math.floor(next() * 7) }, (unused, place) => [`p${place}`, some(3 + Math.floor(next() * 6))]);
    const asked = Array.from({ length: 1 + Math.floor(next() * 5) }, () => `${some(2 + Math.floor(next() * 4))}?`);
    const k = 1 + Math.floor(next() * 3), where = `round ${round}`;
    const plain = (text) => [...new Set(text.toLowerCase().split(' ').map((word) => word.split('?').join('')).filter((word) => word && !stop.includes(word)))];
    const listed = pages.map(([name, text]) => [name, words(text, stop)]);
    assert.deepEqual(listed.map((page) => page[1]), pages.map(([, text]) => plain(text)), where);
    const count = (text, onPage) => plain(text).filter((word) => onPage.includes(word)).length;
    // A ranking made another way: every page with its score, the highest first, and the earlier page first in a tie.
    const ranked = (scoreOfPage) => listed.map(([name, onPage], place) => ({ name, place, score: scoreOfPage(onPage) })).sort((one, two) => two.score - one.score || one.place - two.place).slice(0, k).map((page) => page.name);
    const last = asked[asked.length - 1], before = asked.length > 1 ? asked[asked.length - 2] : '';
    assert.deepEqual([asShipped(asked, listed, k, stop), byTheRule(asked, listed, k, stop), searchAll(asked, listed, k, stop)],
      [ranked((onPage) => count(last, onPage)), ranked((onPage) => count(last, onPage) + count(before, onPage) / 2), ranked((onPage) => asked.reduce((sum, question, place) => sum + count(question, onPage) / 2 ** (asked.length - 1 - place), 0))], where);
    assert.deepEqual([searchAll(asked.slice(-1), listed, k, stop), searchAll(asked.slice(-2), listed, k, stop), byTheRule(asked.slice(-1), listed, k, stop)], [asShipped(asked, listed, k, stop), byTheRule(asked, listed, k, stop), asShipped(asked, listed, k, stop)], where);
  }
  assert.deepEqual([words('Can I get them every month?', data.stop), words('Export invoices to a file on a schedule: every week or every month.', data.stop), words('', data.stop), words('The the THE a.', data.stop), words('pay, Pay; PAY.', data.stop), words('?month .pay: ,.week?:', data.stop), shared(['a', 'b'], ['b', 'c']),
    best([[1, 'a'], [2.5, 'b'], [0, 'c'], [2.5, 'd'], [3, 'e']], 3), best([], 2), best([[1, 'a']], 0), several(1, 'page', 'pages'), several(0, 'page', 'pages'), all(['a']), all(['a', 'b']), all(['a', 'b', 'c']), [1, 2, 3, 4, 11].map(ordinal), scoreOf(expected.turns[1], 0), scoreOf(expected.turns[1], 1),
    Object.fromEntries(['start', 'alone', 'rule', 'third', 'fourth', 'count', 'practice'].map((kind) => [kind, turnOf(trace, kind)]))],
    [['get', 'every', 'month'], ['export', 'invoices', 'file', 'on', 'schedule', 'every', 'week', 'or', 'month'], [], [], ['pay', 'pay;'], ['month', 'pay', 'week'], 1, ['e', 'b', 'd'], [], [], '1 page', '0 pages', 'a', 'a and b', 'a, b, and c', ['1st', '2nd', '3rd', '4th', '11th'], 3.5, 1.5,
      { start: 0, alone: 1, rule: 1, third: 2, fourth: 3, count: 3, practice: 3 }]);
  // Other inputs, on which the words fall another way.
  const one = other({ questions: Q.slice(0, 1) }), two = other({ questions: Q.slice(0, 2) }), k1 = other({ k: 1 }), k3 = other({ k: 3 }), none = other({ questions: [] });
  const lost = other({ questions: [['Can I get a usage report by mail every month?', 'report'], ['What is the cost for students?', 'students']] }), neither = other({ questions: [Q[2], ['Is there a cheaper way?', 'students']] });
  const onepage = other({ pages: data.pages.slice(0, 1), questions: Q.slice(0, 2).map(([question]) => [question, 'schedule']) }), nopractice = other({ practice: { pages: [], questions: [], next: data.practice.next } }), nopages = other({ pages: [] });
  const end = (some_) => drawn(999, some_.of);
  assert.deepEqual([one.words.includes('There is one question here, and no follow-up. Its words are export, invoices, and file.'), one.words.includes('There is no question before the first one, so the rule searches it alone as well: export, the page that answers it, is among them.'),
    one.words.includes('As shipped, 1 of 1 question finds its page. With the rule, 1 of 1: it finds the page of 0 questions that the search as it shipped missed, and loses none.'), results(end(one)).map((entry) => entry.text).slice(0, 2), onLine(end(one), 78), onLine(end(one), 96),
    two.words.includes('Question 2: "Can I get them every month?" Searched alone, the best pages are report and calendar. With the question before it at half the weight, the best pages are schedule and report: only now is schedule, the page that answers it, among them.'),
    two.words.includes('it finds the page of 1 question that the search as it shipped missed'), [one, two].map((some_) => [0, 5, 12, 17, 22, 26, 29].map((seconds) => some_.of(seconds).turn))],
    [true, true, true, ['as shipped: 1 of 1 question finds its page', 'with the rule: 1 of 1 question finds its page'], [['question 1, with the rule: "How do I export my invoices to a file?"', 28, INK]], [], true, true, [[0, 0, 0, 0, 0, 0, 0], [0, 1, 1, 1, 1, 1, 1]]],
    'with one question nothing leans, and every step shows that question; with two, the steps for a third and a fourth question show the second');
  assert.deepEqual([k1.words.includes('gives the best of 8 pages for every question.'), k1.words.includes('the best page is schedule: export, the page that answers it, is not that page.'), k1.words.includes('the best page is report: schedule, the page that answers it, is not that page.'),
    k1.words.includes('Now the best page is schedule.'), k1.words.includes('it is the same: plans, the page that answers it, is that page both times.'), k1.words.includes('the best page is students: only now is students, the page that answers it, that page.'),
    k1.words.includes('then finds arrival; as the practice file shipped, guests.'), k1.words.includes('As shipped, 1 of 4 questions find their page. With the rule, 3 of 4:'), end(k1).written[0].text, results(end(k1))[2].text, k3.traced.found, k3.words.includes('the best pages are report, calendar, and schedule: schedule, the page that answers it, is among them.'),
    k3.words.includes('it finds the page of 0 questions that the search as it shipped missed, and loses none.'), marksOf(end(k3), 7), results(end(k3))[2].text],
    [true, true, true, true, true, true, true, true, 'the best of 8 pages for each question: does a follow-up keep its topic?', 'practice: question 3 in a row finds arrival; as the file shipped, guests', { shipped: 4, rule: 4 }, true, true, [['2', 625, DIM], ['3rd', 676, INK]],
      'practice: question 3 in a row finds arrival, guests, and letters; as the file shipped, guests, letters, and report'],
    'with one page for a question the words speak of that page, and the first question misses its page, which is the second best; with three nothing is missed and a third place is marked');
  assert.deepEqual([lost.traced.found, lost.words.includes('The page students has 2 words of the question and 0 of the one before it: 2 and 0 make 2. Now the best pages are report and plans, and students is not among them any more.'), lost.words.includes('students, the page that answers it, was among them and is not any more.'),
    lost.words.includes('With the rule, 1 of 2: it finds the page of 0 questions that the search as it shipped missed, and loses 1.'), unitOf(lost.traced), marksOf(end(lost), 5), barsOf(drawn(3.9, lost.of), 2), barsOf(end(lost), 2), neither.words.includes('Now the best pages are archive and plans, and students is still not among them.'),
    neither.words.includes('students, the page that answers it, is among them neither time.') && neither.words.includes('With the rule, 1 of 2: it finds the page of 0 questions that the search as it shipped missed, and loses none.'), [one, none, lost, k1].map((some_) => unitOf(some_.traced)), onepage.words.includes('gives the best of 1 page for every question.'), onepage.words.includes('it is the same: schedule, the page that answers it, is that page both times.'),
    nopractice.line.beats[6].caption, results(end(nopractice)).length, none.words.includes('Here there is no question, and nothing is searched.'), end(none).rects.filter((rect) => rect.y < 430), end(none).written.filter((entry) => entry.y > 60 && entry.y < 350),
    results(end(none)).map((entry) => entry.text).slice(0, 2), nopages.words.includes('Here there is no page, and nothing is searched.'), end(nopages).written[0].text],
    [{ shipped: 2, rule: 1 }, true, true, true, 65, [['2', 625, DIM], ['answers it: not found', 726, RED]], [[150, 7 * 65, 14, TRACK]], [[150, 228, 14, GREEN]], true, true, [130, 130, 65, 130], true, true, 'Practice variation: every question of the conversation counts, each one half as much as the one after it.', 2, true, [], [],
      ['as shipped: 0 of 0 questions find their page', 'with the rule: 0 of 0 questions find their page'], true, 'the 0 best of 0 pages for each question: does a follow-up keep its topic?'],
    'a page can be lost to the question before, and the words say so; a longer question makes every word narrower so that its bar fits; with no question, no page, or no practice question nothing is said to be found');
  for (const some_ of [one, two, k1, k3, none, lost, neither, onepage, nopractice, nopages]) {
    assert.ok(!/undefined|null|NaN/.test(some_.words), some_.words);
    for (let t = 0; t <= some_.line.duration; t += 0.7) {
      const picture = drawn(t, some_.of);
      assert.ok(picture.written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightOf(entry) <= W) && picture.rects.every((rect) => rect.x >= 0 && rect.x + rect.w <= 150 + 455 || rect.y > 430), `at ${t.toFixed(1)}`);
    }
  }
  assert.deepEqual([data.k, data.pages.length, data.questions.length, data.stop.length, data.practice.pages.length, data.questions[1]], [2, 8, 4, 14, 3, ['Can I get them every month?', 'schedule']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'alone', 'rule', 'third', 'fourth', 'count', 'practice']);
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the words the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Orbit\'s help chat gives the 2 best of 8 pages for every question. For the first one, "How do I export my invoices to a file?", the best pages are schedule and export: export, the page that answers it, is among them.',
    'Question 2: "Can I get them every month?" As shipped it is searched alone. Its words are get, every, and month, and the best pages are report and calendar: schedule, the page that answers it, is not among them.',
    'With the rule, the question before it counts half. The page schedule has 2 words of the question and 3 of the one before it: 2 and 1.5 make 3.5. Now the best pages are schedule and report.',
    'Question 3: "What is the cost of the annual plan?" Searched alone, the best pages are plans and students. With the question before it at half the weight, they are the same: plans, the page that answers it, is among them both times.',
    'Question 4: "Is there a cheaper way to pay?" Searched alone, the best pages are card and archive. With the question before it at half the weight, the best pages are students and card: only now is students, the page that answers it, among them.',
    'As shipped, 2 of 4 questions find their page. With the rule, 4 of 4: it finds the page of 2 questions that the search as it shipped missed, and loses none.',
    'Practice variation: every question of the conversation counts, each one half as much as the one after it. The last of 3 questions in a row, "What day do they arrive?", then finds arrival and guests; as the practice file shipped, guests and letters.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['4 questions in one conversation, and the 2 best of 8 pages for each', 'as shipped, each question is searched alone\n  How do I export my invoices to a file?  schedule, export    found\n  Can I get them every month?             report, calendar    not found: schedule',
    'with the rule, the question before it counts half\n  How do I export my invoices to a file?  schedule, export    found\n  Can I get them every month?             schedule, report    found',
    '  Is there a cheaper way to pay?          students, card      found\nas shipped 2 of 4 questions find their page; with the rule 4 of 4\nOK']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '3 of 3 questions find their page; the third one finds arrival, guests\nafter them, a question on a new topic finds plans, students\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every page has a row, and the first question finds its page with three words', () => {
  const early = drawn(0.05);
  assert.deepEqual([early.written.filter((entry) => entry.x === 28 && entry.y > 100 && entry.y < 330).map((entry) => [entry.text, entry.y, entry.color]), early.rects.filter((rect) => rect.y < 430), onLine(early, 78), early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color])],
    [NAMES.map((name, place) => [name, rowY(place) + 11, INK]), [], [], [['the 2 best of 8 pages for each question: does a follow-up keep its topic?', 28, 30, INK],
      ['a bar for each page: the words it shares with the question, and half of those it shares with the one before', 28, 50, DIM]]], 'the names of the eight pages are there from the start, each in its row, and no bar yet');
  const half = beatOf('start').start + 0.4 + 0.45;
  assert.deepEqual([scene(half).base > 0.4 && scene(half).base < 0.6, barsOf(drawn(half), 0), barsOf(drawn(half), 1), barsOf(drawn(half), 2), marksOf(drawn(half), 0), onLine(drawn(half), 78)],
    [true, wantedBars(TURNS[0], 0, false, scene(half).base), wantedBars(TURNS[0], 1, false, scene(half).base), [], [], [['question 1, searched alone: "How do I export my invoices to a file?"', 28, INK]]], 'the bars grow from the left, and the marks wait for them');
  const start = drawn(endOf('start'));
  assert.deepEqual([NAMES.map((name, place) => barsOf(start, place)), NAMES.map((name, place) => marksOf(start, place)), onLine(start, 96), results(start).length, ROWS, COLS, TEXT],
    [[[[150, 390, 14, TRACK]], [[150, 390, 14, TRACK]], [], [], [], [], [], []], [[['3', 625, DIM], ['1st', 676, INK]], [['3', 625, DIM], ['2nd', 676, INK], ['answers it', 726, GREEN]], [], [], [], [], [], []], [], 0,
      { top: 124, pitch: 26, high: 14, left: 150, wide: 455 }, { score: 625, rank: 676, answer: 726 }, { asked: 78, before: 96, call: 364 }],
    'two pages share three words with the first question; the earlier one is first, and the page that answers is the second of the two');
  assert.deepEqual([28 + 8 * 6.3 * 1.1 < 150, 150 + 3.5 * 130 <= 150 + 455, 150 + 455 < 625, 625 + 3 * 6.3 * 1.1 < 676, 676 + 3 * 6.3 * 1.1 < 726, 726 + 21 * 6.3 * 1.1 < W, rowY(7) + 14 < 364 - 12, 96 + 4 < 124], [true, true, true, true, true, true, true, true],
    'a name, a bar, a score, a place, and a mark each have room in a row, and the rows end over the lines of text');
});

test('the second question, searched alone, gets a report and a calendar', () => {
  const alone = drawn(endOf('alone'));
  assert.deepEqual([scene(endOf('alone')).turn, scene(endOf('alone')).mode, NAMES.map((name, place) => barsOf(alone, place)), NAMES.map((name, place) => marksOf(alone, place)), onLine(alone, 78), onLine(alone, 96), alone.rects.filter((rect) => rect.color === GREEN && rect.y < 430)],
    [1, 'alone', [[[150, 260, 14, TRACK]], [], [[150, 390, 14, TRACK]], [[150, 390, 14, TRACK]], [], [], [], []], [[['2', 625, DIM], ['answers it: not found', 726, RED]], [], [['3', 625, DIM], ['1st', 676, INK]], [['3', 625, DIM], ['2nd', 676, INK]], [], [], [], []],
      [['question 2, searched alone: "Can I get them every month?"', 28, INK]], [], []],
    'the report and the calendar share three words with it and are the two best pages; the page about a schedule shares two, and is marked in red as the page that answers and was not found');
  const before = drawn(beatOf('alone').start + 0.4 + 0.9 + 0.2);
  assert.deepEqual([NAMES.map((name, place) => marksOf(before, place)).flat(), barsOf(before, 2)], [[], [[150, 390, 14, TRACK]]], 'the bars are whole before the marks come');
});

test('with the rule a green part is added for the question before, and the page about a schedule comes first', () => {
  const rule = beatOf('rule').start;
  const growing = rule + 0.5 + 0.9;
  assert.deepEqual([Math.round(scene(growing).half * 100), scene(growing).base, scene(growing).mode, barsOf(drawn(growing), 0), barsOf(drawn(growing), 1), barsOf(drawn(growing), 2), NAMES.map((name, place) => marksOf(drawn(growing), place)).flat(),
    onLine(drawn(growing), 78), onLine(drawn(growing), 96)],
    [75, 1, 'rule', [[150, 260, 14, TRACK], [410, 146, 14, GREEN]], [[150, 146, 14, GREEN]], [[150, 390, 14, TRACK]], [], [['question 2, with the rule: "Can I get them every month?"', 28, INK]],
      [['the question before it, at half the weight: "How do I export my invoices to a file?"', 28, DIM]]],
    'the first part of every bar stays, and the green part grows at its end: half of three words is one and a half, and three quarters of that are drawn here');
  const ruled = drawn(endOf('rule'));
  assert.deepEqual([NAMES.map((name, place) => barsOf(ruled, place)), NAMES.map((name, place) => marksOf(ruled, place))],
    [[[[150, 260, 14, TRACK], [410, 195, 14, GREEN]], [[150, 195, 14, GREEN]], [[150, 390, 14, TRACK]], [[150, 390, 14, TRACK]], [], [], [], []],
      [[['3.5', 625, DIM], ['1st', 676, INK], ['answers it', 726, GREEN]], [['1.5', 625, DIM]], [['3', 625, DIM], ['2nd', 676, INK]], [['3', 625, DIM]], [], [], [], []]],
    'the page about a schedule has 2 and 1.5, which make 3.5: its bar is the longest, and it is first; the calendar is no longer among the two');
  const third = drawn(endOf('third')), fourth = drawn(endOf('fourth'));
  assert.deepEqual([scene(endOf('third')).turn, NAMES.map((name, place) => barsOf(third, place)), NAMES.map((name, place) => marksOf(third, place)), onLine(third, 78), onLine(third, 96)],
    [2, NAMES.map((name, place) => wantedBars(TURNS[2], place, true)), NAMES.map((name, place) => wantedMarks(TURNS[2], place, true)), [['question 3, with the rule: "What is the cost of the annual plan?"', 28, INK]],
      [['the question before it, at half the weight: "Can I get them every month?"', 28, DIM]]]);
  assert.deepEqual([barsOf(third, 2), barsOf(third, 4), marksOf(third, 4), marksOf(third, 5), marksOf(third, 2)], [[[150, 195, 14, GREEN]], [[150, 390, 14, TRACK]], [['3', 625, DIM], ['1st', 676, INK], ['answers it', 726, GREEN]], [['3', 625, DIM], ['2nd', 676, INK]], [['1.5', 625, DIM]]],
    'on a new topic the pages of the question before get a green part of one and a half, and the two pages about the plan stay first with three');
  assert.deepEqual([scene(endOf('fourth')).turn, NAMES.map((name, place) => barsOf(fourth, place)), NAMES.map((name, place) => marksOf(fourth, place)), barsOf(fourth, 5), marksOf(fourth, 5), marksOf(fourth, 6), marksOf(fourth, 7)],
    [3, NAMES.map((name, place) => wantedBars(TURNS[3], place, true)), NAMES.map((name, place) => wantedMarks(TURNS[3], place, true)), [[150, 130, 14, TRACK], [280, 195, 14, GREEN]], [['2.5', 625, DIM], ['1st', 676, INK], ['answers it', 726, GREEN]],
      [['2', 625, DIM], ['2nd', 676, INK]], [['2', 625, DIM]]], 'the page for students has one word of the fourth question and three of the third: 2.5, before the two pages with 2');
  const mid = beatOf('fourth').start + 1.5 + 0.3;
  assert.deepEqual([scene(mid).base, Math.round(scene(mid).half * 100), barsOf(drawn(mid), 5), marksOf(drawn(mid), 5)], [1, 33, [[150, 130, 14, TRACK], [280, 65, 14, GREEN]], []], 'in a step with a new question the first part grows first, and then the green part');
});

test('the steps come in order: the first question, the second alone and with the rule, the third, the fourth, the count, and the practice variation', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([0, 1, 2, 3].includes(now.turn) && ['alone', 'rule'].includes(now.mode) && [now.base, now.half, now.marks, now.asked].every((value) => value >= 0 && value <= 1), where);
    assert.equal(now.turn, { start: 0, alone: 1, rule: 1, third: 2, fourth: 3, count: 3, practice: 3 }[now.beat], where);
    assert.equal(now.mode, now.beat === 'start' || now.beat === 'alone' ? 'alone' : 'rule', where);
    if (now.half > 0) assert.equal(now.base, 1, `the green part comes after the first part, ${where}`);
    if (now.marks > 0) assert.ok(now.base === 1 && (now.mode === 'alone' || now.half === 1), `the marks come after the bars, ${where}`);
    if (now.mode === 'alone') assert.equal(now.half, 0, where);
    if (now.shippedLine > 0) assert.deepEqual([now.beat === 'count' || now.beat === 'practice', now.marks], [true, 1], where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
    if (before && before.turn !== now.turn) assert.ok(now.turn === before.turn + 1 && now.base < 0.1, `a new question begins with empty bars, ${where}`);
    before = now;
  }
  // At every moment the picture agrees with itself: the bars of every row are those of the question that the scene
  // shows, as far as they have grown, a row has marks only when the bars are whole, and each line of text stands
  // with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    const turn = TURNS[now.turn], ruled = now.mode === 'rule';
    NAMES.forEach((name, place) => {
      assert.deepEqual(barsOf(picture, place), wantedBars(turn, place, ruled, now.base, now.half), `${name} ${where}`);
      assert.deepEqual(marksOf(picture, place), now.marks > 0 ? wantedMarks(turn, place, ruled) : [], `${name} ${where}`);
    });
    assert.deepEqual([onLine(picture, 78).length, onLine(picture, 96).length, onLine(picture, 364).length, results(picture).length, picture.written.filter((entry) => entry.x === 28 && entry.y > 100 && entry.y < 330).length],
      [now.asked > 0 ? 1 : 0, now.asked > 0 && ruled ? 1 : 0, now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0), 8], where);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W) && picture.rects.every((rect) => rect.y > 430 || (rect.x >= 150 && rect.x + rect.w <= 605)), where);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 60 || (entry.x === 28 && entry.y > 100 && entry.y < 330)).every((entry) => entry.alpha === 1), `what does not fade in is drawn in full, ${where}`);
  }
});

test('the final scene holds the fourth question with the rule and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.turn, end.mode, end.base, end.half, end.marks, end.asked, end.shippedLine, end.ruleLine, end.practice, end.practiceLine], [3, 'rule', 1, 1, 1, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.turn, now.shippedLine, now.ruleLine, now.practice, now.practiceLine];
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
  for (const text of ['the 2 best of 8 pages for each question: does a follow-up keep its topic?', 'a bar for each page: the words it shares with the question, and half of those it shares with the one before', 'question 4, with the rule: "Is there a cheaper way to pay?"',
    'the question before it, at half the weight: "What is the cost of the annual plan?"', ...NAMES, '2.5', '1st', '2nd', 'answers it', 'practice: every question of the conversation counts, each one half as much as the one after it', 'as shipped: 2 of 4 questions find their page',
    'with the rule: 4 of 4 questions find their page', 'practice: question 3 in a row finds arrival and guests; as the file shipped, guests and letters', 'words of the question', 'half of the words of the question before it', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([onLine(last, 364), NAMES.map((name, place) => barsOf(last, place)), NAMES.map((name, place) => marksOf(last, place))],
    [[['practice: every question of the conversation counts, each one half as much as the one after it', 28, AMBER]], NAMES.map((name, place) => wantedBars(TURNS[3], place, true)), NAMES.map((name, place) => wantedMarks(TURNS[3], place, true))]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 16, 10, TRACK], [236, 442, 16, 10, GREEN], [778, 444, 18, 6, AMBER]], [['words of the question', 52, DIM], ['half of the words of the question before it', 259, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 259 + 43 * 6.3 * 1.1 < 778, 52 + 21 * 6.3 * 1.1 < 236],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
