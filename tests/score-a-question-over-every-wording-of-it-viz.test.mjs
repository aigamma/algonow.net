// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other inputs, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, firstWording, everyWording, byWording, ahead, depends, onePlace, percent, joined, some, rowY, baseX, markX, X_NOTE, ROWS, LINES, ROOM, W, H,
  STEP_MS, COME } from '../scenarios/score-a-question-over-every-wording-of-it/visuals/wordingsModel.js';
import { DROP, CLOSE_IN, RING_CLOSE, RING_HOLD, RING_FADE } from '../src/viz/lessonMotion.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/score-a-question-over-every-wording-of-it/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('marks.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('checks.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written_ = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target_, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written_.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written_.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target_, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written: written_, rects, clears };
}
// The scene without its motion: every part as the fields of the scene give it, as a reader who has turned motion off
// sees it at every moment, and as every step ends.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
// A place in the picture, kept to four decimals.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
// The lesson, written out here: the marks of the two models on eight questions in three wordings.
const MODELS = [{ name: 'A', marks: [[1, 1, 1], [1, 1, 1], [1, 1, 0], [1, 1, 1], [0, 0, 0], [1, 1, 1], [0, 1, 1], [1, 0, 1]] }, { name: 'B', marks: [[1, 0, 0], [1, 1, 0], [1, 0, 1], [1, 1, 1], [1, 0, 0], [1, 0, 1], [1, 1, 0], [0, 1, 1]] }];
// Places in the picture, worked out apart from the model. A model has a table: that of the first begins at 28 and that of the second at 468, under its name at 72 and headings at 90. A question has a line, the first at 110 and the others 21 apart: its number, and from 48 to the
// right, 40 apart, its mark in each wording; 264 to the right stands the word held. A box of 6 stands 12 left of that word, 7 above the line, and of a first mark that is right while its question is not held.
const Y = (place) => 110 + 21 * place;
const BX = (model) => (model === 0 ? 28 : 468);
const TITLE = 'B is ahead on the first wording, with 87.5%; over all wordings A is ahead, with 75.0%';
const SECOND = 'the first wording of every question was written by the team, and the others by users';
const FIRST_LINE = 'on the first wording A answers 6 of 8 questions and B 7';
const RULE_LINE = 'over all wordings A has 18 of 24 answers right and B 15; A holds 4 of 8 questions and B 1';
const PRACTICE = 'practice: as shipped no question is named';
const PRACTICE_FOUND = 'practice: with the answer 3 questions of A and 7 of B depend on the wording';
const OLD_LINE = 'as shipped: B is ahead, with 87.5% on the first wording';
const NEW_LINE = 'with the rule: A is ahead, with 75.0% over all wordings, and holds 50.0% of the questions in every wording';
const PRACTICE_LINE = 'practice: the questions that depend on the wording are the ones to look at';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
// The texts of the two tables and the two lines under them, and every box above the key of the picture, each with how strongly it is drawn.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 330).map((entry) => [entry.text, entry.x, entry.y, entry.color, four(entry.alpha)]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, four(rect.alpha)]);
const all_ = (row) => row.every((mark) => mark === 1);
// What the texts must be for a state of the scene, in the order in which they are drawn: for each model its name, its headings and its questions as far as they have come, and then the two lines.
const wantedTable = (now) => [...MODELS.flatMap((model, which) => [[`model ${model.name}`, BX(which), 72, INK, 1], ['no.', BX(which), 90, DIM, 1], ['first', BX(which) + 48, 90, DIM, 1],
  ...[1, 2].filter((wording) => wording <= (now.columns ?? 0)).map((wording) => [String(wording + 1), BX(which) + 48 + 40 * wording, 90, DIM, 1]), ...((now.told ?? 0) > 0 ? [['every', BX(which) + 264, 90, DIM, 1]] : []),
  ...model.marks.slice(0, now.rows ?? 0).flatMap((row, place) => [[String(place + 1), BX(which), Y(place), DIM, 1], ...row.slice(0, (now.columns ?? 0) + 1).map((mark, wording) => [String(mark), BX(which) + 48 + 40 * wording, Y(place), mark === 1 ? INK : DIM, 1]),
    ...(place < (now.told ?? 0) && all_(row) ? [['held', BX(which) + 264, Y(place), GREEN, 1]] : [])])]),
...((now.firstLine ?? 0) > 0 ? [[FIRST_LINE, 28, 304, INK, four(now.firstLine)]] : []), ...((now.ruleLine ?? 0) > 0 ? [[RULE_LINE, 28, 320, GREEN, four(now.ruleLine)]] : [])];
// What the boxes must be: a green box before the word held, and a red one before a first mark that is right while its question is not held.
const wantedBoxes = (now) => MODELS.flatMap((model, which) => model.marks.slice(0, now.rows ?? 0).flatMap((row, place) => (place >= (now.told ?? 0) ? [] : (all_(row) ? [[BX(which) + 252, Y(place) - 7, 6, 6, GREEN, 1]] : (row[0] === 1 ? [[BX(which) + 36, Y(place) - 7, 6, 6, RED, 1]] : [])))));
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => [...entry.text].length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => entry.x + wideOf(entry);
// No two texts of one line meet.
const meeting = (picture) => {
  const found = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [entry.x, rightOf(entry), entry.text]).sort((first, second) => first[0] - second[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found;
};
const other = (changed_) => { const given_ = { ...data, ...changed_ }; const traced = buildTrace(given_); const line = buildTimeline(traced, given_); return { given: given_, traced, line, words: line.beats.map((beat) => beat.caption), of: (seconds) => sceneAt(line, traced, given_, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
const tried = (run) => { try { return run(); } catch (error) { return error.name === 'ZeroDivisionError' ? { error: error.name } : { error: error.name, says: error.message }; } };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([data.models, data.practice, trace.questions, trace.wordings, trace.models.map((model) => [model.name, model.first, model.all, model.held, model.by, model.text, model.counts]), trace.shipped, trace.rule, trace.practice],
    [MODELS.map((model) => [model.name, model.marks]), MODELS.map((model) => [model.name, model.marks]), 8, 3, [['A', 0.75, 0.75, 0.5, [0.75, 0.75, 0.75], { first: '75.0%', all: '75.0%', held: '50.0%', by: ['75.0%', '75.0%', '75.0%'] }, { first: 6, right: 18, asked: 24, held: 4 }],
      ['B', 0.875, 0.625, 0.125, [0.875, 0.5, 0.5], { first: '87.5%', all: '62.5%', held: '12.5%', by: ['87.5%', '50.0%', '50.0%'] }, { first: 7, right: 15, asked: 24, held: 1 }]], { ahead: 'B', text: '87.5%' }, { ahead: 'A', text: '75.0%', held: '50.0%' },
      { shipped: [['A', []], ['B', []]], answer: [['A', [3, 7, 8]], ['B', [1, 2, 3, 5, 6, 7, 8]]] }]);
  // The lesson once more, by hand: the first marks, all the marks, the questions whose marks are all 1, and the questions whose marks are not all the same.
  const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);
  assert.deepEqual([MODELS.map((model) => sum(model.marks.map((row) => row[0]))), MODELS.map((model) => sum(model.marks.map(sum))), MODELS.map((model) => model.marks.flatMap((row, place) => (sum(row) === 3 ? [place + 1] : []))),
    MODELS.map((model) => model.marks.flatMap((row, place) => (sum(row) === 1 || sum(row) === 2 ? [place + 1] : []))), MODELS.map((model) => [0, 1, 2].map((wording) => sum(model.marks.map((row) => row[wording])))), 6 / 8, 7 / 8, 18 / 24, 15 / 24, 4 / 8, 1 / 8],
    [[6, 7], [18, 15], [[1, 2, 4, 6], [4]], [[3, 7, 8], [1, 2, 3, 5, 6, 7, 8]], [[6, 6, 6], [7, 4, 4]], 0.75, 0.875, 0.75, 0.625, 0.5, 0.125],
    'on the first wording A has 6 of 8 and B 7; over all wordings A has 18 of 24 and B 15; A answers questions 1, 2, 4 and 6 in every wording and B question 4; and 3 questions of A and 7 of B are answered in some wordings and not in others');

  // The port of the functions, against what Python gives: for 14 tables of marks made by hand the share on the first wording, the two shares of the rule, the share for each wording and the questions that depend on the wording by both versions of the practice variation; the name
  // that is ahead for 7 tables of scores; and 20 shares as they are written in percent.
  for (const entry of python.tables) {
    const before = JSON.stringify(entry.marks);
    assert.deepEqual([tried(() => firstWording(entry.marks)), tried(() => everyWording(entry.marks)), tried(() => byWording(entry.marks)), depends(entry.marks, false), tried(() => depends(entry.marks, true)), tried(() => depends(entry.marks))],
      [entry.first, entry.every, entry.by, entry.shipped, entry.answer, entry.answer], before.slice(0, 90));
    assert.equal(JSON.stringify(entry.marks), before, 'the marks are as they were');
  }
  for (const [scores, wanted] of python.scores) assert.deepEqual(tried(() => ahead(scores)), wanted, JSON.stringify(scores));
  for (const [share, text] of python.shares) assert.equal(percent(share), text, String(share));
  assert.deepEqual([python.tables.length, python.scores.length, python.shares.length, python.tables.filter((entry) => entry.every.error).map((entry) => entry.every.says), python.tables.filter((entry) => entry.by.error).length, python.tables.filter((entry) => entry.first.error).length,
    python.shares.filter((entry) => ['6.2%', '31.2%', '56.2%', '24.2%'].includes(entry[1])).length],
    [14, 7, 20, ['question 2 has a row of 2, and the first a row of 3', 'question 2 has a row of 3, and the first a row of 2', 'question 3 has a row of 1, and the first a row of 2', 'list index out of range'], 3, 1, 4]);

  // The same functions, against what they must give, worked out by hand.
  const four_ = [[1, 1, 1], [1, 0, 1], [0, 0, 0], [0, 0, 1]];
  assert.deepEqual([firstWording(four_), everyWording(four_), byWording(four_), depends(four_), depends(four_, false), depends([[1, 0], [1, 0], [1, 1]]), depends([[1], [0]]), depends([]), firstWording([[1, 0, 1]]), everyWording([[1, 0, 1]]), byWording([[1, 0, 1]]), byWording([]),
    tried(() => firstWording([])), tried(() => everyWording([])), tried(() => everyWording([[1, 1], [1, 0, 1]])), tried(() => everyWording([[1, 1], [0, 1], [1]])), tried(() => byWording([[1, 1, 1], [1, 0]])), ahead([['A', 0.75], ['B', 0.875]]), ahead([['A', 0.5], ['B', 0.5]]),
    ahead([['first', -1], ['second', -0.5], ['third', -0.5]]), ahead([['only', 0]]), tried(() => ahead([]))],
    [0.5, [0.5, 0.25], [0.5, 0.25, 0.75], [2, 4], [], [1, 2], [], [], 1, [2 / 3, 0], [1, 0, 1], [], { error: 'ZeroDivisionError' }, { error: 'IndexError', says: 'list index out of range' }, { error: 'ValueError', says: 'question 2 has a row of 3, and the first a row of 2' },
      { error: 'ValueError', says: 'question 3 has a row of 1, and the first a row of 2' }, { error: 'ValueError', says: 'rows of one length' }, 'B', 'A', 'second', 'only', { error: 'ValueError', says: 'no score' }],
    'of four questions two are answered in the first wording and one in every wording; the second and the fourth depend on the wording; two questions with the same marks are two questions; of two names with the same score the first is ahead');
  assert.deepEqual([[6.25, 18.75, 0.25, 0.75, 87.5, 62.5, 0, 100, 2 / 3 * 100, 24.25, 59.75].map(onePlace), [0.75, 0.875, 0.0625, 0.1875, 0.3125, 0.5625, 1, 0, 1 / 3].map(percent), joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), some(0, 'day', 'days'),
    some(1, 'day', 'days'), some(2, 'day', 'days'), [0, 1, 8].map(rowY), [0, 1].map(baseX), [markX(0, 0), markX(0, 4), markX(1, 0), markX(1, 2)], X_NOTE, ROWS, LINES, ROOM],
    [['6.2', '18.8', '0.2', '0.8', '87.5', '62.5', '0.0', '100.0', '66.7', '24.2', '59.8'], ['75.0%', '87.5%', '6.2%', '18.8%', '31.2%', '56.2%', '100.0%', '0.0%', '33.3%'], '', 'a', 'a and b', 'a, b and c', '0 days', '1 day', '2 days', [110, 131, 278], [28, 468],
      [76, 236, 516, 596], 28, { name: 72, head: 90, top: 110, pitch: 21, right: 468, mark: 48, wide: 40, held: 264, box: 6, boxLeft: 12, boxUp: 7 }, { first: 304, rule: 320 }, { models: 2, name: 8, questions: [2, 9], wordings: [2, 5] }],
    'a share is written in percent with one place, and a 5 after that place goes to the even digit, as in Python: one sixteenth is 6.2% and three sixteenths are 18.8%');

  // Inputs that the picture refuses, each with the name of its error. Each is the lesson with one thing changed.
  const ROOM_ = '2 models, and 2 for the practice variation, with different names of 1 to 8 signs, each with 2 to 9 questions of 2 to 5 wordings; both have the same numbers of questions and wordings, and a mark is a 0 or a 1';
  const model = (changes, of = 'models') => ({ [of]: data[of].map((line, place) => (place === 1 ? changes(line) : line)) });
  const mark = (value, of = 'models') => model(([name, marks]) => [name, marks.map((row, place) => (place === 2 ? [value, row[1], row[2]] : row))], of);
  const both = (changes, of = 'models') => ({ [of]: data[of].map(changes) });
  const lead = (changes, of = 'models') => ({ [of]: data[of].map((line, place) => (place === 0 ? changes(line) : line)) });
  for (const given_ of [{ models: data.models.slice(0, 1) }, { models: [...data.models, ['C', data.models[0][1]]] }, { models: [] }, { models: null }, { models: 'none' }, { models: [null, null] }, model(([name, marks]) => ['A', marks]), model(([name, marks]) => ['', marks]),
    model(([name, marks]) => ['nine sign', marks]), model(([name, marks]) => [5, marks]), model(([name, marks]) => [['B'], marks]), model(([name, marks]) => [name]), model(([name, marks]) => [name, marks, 1]), model(([name, marks]) => [name, 'none']), model(([name, marks]) => [name, null]),
    both(([name, marks]) => [name, marks.slice(0, 1)]), both(([name, marks]) => [name, [...marks, marks[0], marks[1], marks[2]]]), both(([name, marks]) => [name, [...marks, marks[0], marks[1]]]), both(([name, marks]) => [name, marks.map((row) => row.slice(0, 1))]), both(([name, marks]) => [name, marks.map((row) => [...row, ...row])]),
    both(([name, marks]) => [name, [null, ...marks.slice(1)]]), model(([name, marks]) => [name, marks.slice(0, 7)]), model(([name, marks]) => [name, marks.map((row) => row.slice(0, 2))]), model(([name, marks]) => [name, marks.map((row, place) => (place === 3 ? row.slice(0, 2) : row))]),
    model(([name, marks]) => [name, marks.map((row, place) => (place === 3 ? [...row, 1] : row))]), model(([name, marks]) => [name, marks.map((row, place) => (place === 3 ? 'none' : row))]), model(([name, marks]) => [name, marks.map((row, place) => (place === 3 ? null : row))]), model(([name, marks]) => [name, marks.map((row, place) => (place === 3 ? '110' : row))]),
    model(([name, marks]) => [name, marks.map((row, place) => (place === 3 ? [row[0], row[1], 2] : row))]), model(([name, marks]) => [name, marks.map((row, place) => (place === 7 ? [row[0], row[1], 2] : row))]), mark(2), mark(-1), mark(0.5), mark('1'), mark(true), mark(null), mark(undefined), lead(([name, marks]) => [name, marks.map((row, place) => (place === 2 ? [2, row[1], row[2]] : row))]), lead(([name, marks]) => ['', marks]), lead(([name, marks]) => [name, marks.slice(0, 1)]),
    lead(([name, marks]) => [name, marks.map((row, place) => (place === 2 ? [2, row[1], row[2]] : row))], 'practice'), lead(([name, marks]) => ['nine sign', marks], 'practice'),
    { practice: data.practice.slice(0, 1) }, { practice: null }, { practice: undefined }, model(([name, marks]) => ['A', marks], 'practice'), model(([name, marks]) => [name, marks.slice(0, 7)], 'practice'), mark(2, 'practice'), mark('0', 'practice'),
    both(([name, marks]) => [name, marks.slice(0, 1)], 'practice'), both(([name, marks]) => [name, marks.map((row) => row.slice(0, 1))], 'practice')]) {
    assert.throws(() => buildTrace({ ...data, ...given_ }), named('ValueError', ROOM_), JSON.stringify(given_).slice(0, 160));
  }
  const nine = Array(9).fill([1, 0, 1, 0, 1]);
  assert.deepEqual([buildTrace({ ...data, ...model(([name, marks]) => ['a name 8', marks]) }).models[1].name, buildTrace({ ...data, models: [['A', nine], ['B', nine]] }).models[0].counts, buildTrace({ ...data, models: [['A', [[1, 0], [0, 1]]], ['B', [[1, 1], [0, 0]]]] }).rule,
    buildTrace({ ...data, practice: [['x', [[1, 0], [0, 0]]], ['y', [[1, 1], [0, 1]]]] }).practice, buildTrace({ ...data, practice: [['x', nine], ['y', nine]] }).practice.answer[1], buildTrace({ ...data, practice: data.models }).practice.shipped],
    ['a name 8', { first: 9, right: 27, asked: 45, held: 0 }, { ahead: 'A', text: '50.0%', held: '0.0%' }, { shipped: [['x', []], ['y', []]], answer: [['x', [1]], ['y', [2]]] }, ['y', [1, 2, 3, 4, 5, 6, 7, 8, 9]], [['A', []], ['B', []]]],
    'a name of 8 signs, nine questions of five wordings, two questions of two wordings, and a practice variation with tables of another size than those of the lesson are inside the room');

  // Other inputs, on which the marks fall another way, and what stands at the edge of the room.
  const small = other({ models: [['old', [[1, 1], [0, 1]]], ['new', [[1, 0], [1, 1]]]], practice: [['old', [[1, 0], [1, 1]]], ['new', [[0, 0], [1, 1]]]] });
  const end = (given_) => drawn(999, given_.of);
  const lines = (given_) => [30, 304, 320, 342, 364, 386, 404, 422].map((y) => textsAt(end(given_), y)[0][0]);
  assert.deepEqual([small.traced.questions, small.traced.wordings, small.traced.models.map((line) => [line.name, line.text, line.counts]), small.traced.shipped, small.traced.rule, small.traced.practice, lines(small), small.words, table(end(small)), boxes(end(small)),
    [0.4, 0.5, 1.8, 1.9].map((seconds) => small.of(seconds).rows), [0.4, 0.5, 3.5].map((seconds) => small.of(small.line.beats[2].start + seconds).columns), [0.4, 0.5, 1.8, 1.9].map((seconds) => small.of(small.line.beats[3].start + seconds).told)],
    [2, 2, [['old', { first: '50.0%', all: '75.0%', held: '50.0%', by: ['50.0%', '100.0%'] }, { first: 1, right: 3, asked: 4, held: 1 }], ['new', { first: '100.0%', all: '75.0%', held: '50.0%', by: ['100.0%', '50.0%'] }, { first: 2, right: 3, asked: 4, held: 1 }]],
      { ahead: 'new', text: '100.0%' }, { ahead: 'old', text: '75.0%', held: '50.0%' }, { shipped: [['old', []], ['new', []]], answer: [['old', [1]], ['new', []]] },
      ['new is ahead on the first wording, with 100.0%; over all wordings old is ahead, with 75.0%', 'on the first wording old answers 1 of 2 questions and new 2', 'over all wordings old has 3 of 4 answers right and new 3; old holds 1 of 2 questions and new 1',
        PRACTICE, 'practice: with the answer 1 question of old and 0 of new depend on the wording', 'as shipped: new is ahead, with 100.0% on the first wording', 'with the rule: old is ahead, with 75.0% over all wordings, and holds 50.0% of the questions in every wording', PRACTICE_LINE],
      ['2 test questions, each written once, by the team. A 1 is a right answer and a 0 a wrong one. Model old answers 1 of them and model new 2.', 'As shipped a model is scored on that one wording: old has 50.0% and new 100.0%. new is ahead, and ships.',
        'Users ask the same things in their own words. So each question is asked in 1 more wording with the same right answer. By wording, old is right on 50.0% and 100.0% of the questions, and new on 100.0% and 50.0%.',
        'A question counts as held only when every wording of it is answered. old holds 1 of 2 questions and new 1. A red box marks a first wording that is right while another wording of its question is wrong.',
        'The rule scores a model over all the wordings. old has 3 of 4 answers right, 75.0%, and new 3, 75.0%.',
        'With the rule old is ahead, with 75.0% over all wordings, and holds 50.0% of the questions in every wording. As shipped new was ahead, with 100.0% on the first wording.',
        'Practice variation: which questions depend on the wording? 1 question of old and 0 of new are answered in some wordings and not in others.'],
      [['model old', 28, 72, INK, 1], ['no.', 28, 90, DIM, 1], ['first', 76, 90, DIM, 1], ['2', 116, 90, DIM, 1], ['every', 292, 90, DIM, 1], ['1', 28, 110, DIM, 1], ['1', 76, 110, INK, 1], ['1', 116, 110, INK, 1], ['held', 292, 110, GREEN, 1], ['2', 28, 131, DIM, 1], ['0', 76, 131, DIM, 1],
        ['1', 116, 131, INK, 1], ['model new', 468, 72, INK, 1], ['no.', 468, 90, DIM, 1], ['first', 516, 90, DIM, 1], ['2', 556, 90, DIM, 1], ['every', 732, 90, DIM, 1], ['1', 468, 110, DIM, 1], ['1', 516, 110, INK, 1], ['0', 556, 110, DIM, 1], ['2', 468, 131, DIM, 1],
        ['1', 516, 131, INK, 1], ['1', 556, 131, INK, 1], ['held', 732, 131, GREEN, 1], ['on the first wording old answers 1 of 2 questions and new 2', 28, 304, INK, 1], ['over all wordings old has 3 of 4 answers right and new 3; old holds 1 of 2 questions and new 1', 28, 320, GREEN, 1]],
      [[280, 103, 6, 6, GREEN, 1], [504, 103, 6, 6, RED, 1], [720, 124, 6, 6, GREEN, 1]], [0, 1, 1, 2], [0, 1, 1], [0, 1, 1, 2]],
    'two questions of two wordings: the model that is ahead on the first wording answers one of them in every wording, and of two models with the same share over all wordings the first is named; one question is told in the singular, and a model without such a question with a 0');
  // What stands at the edge of the room: nine questions of five wordings, names of 8 signs and shares of 100.0%.
  const full = Array(9).fill([1, 1, 1, 1, 1]);
  const mixed_ = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((place) => (place % 2 === 0 ? [1, 0, 1, 0, 1] : [0, 1, 0, 1, 0]));
  const wide = other({ models: [['modelone', full], ['modeltwo', mixed_]], practice: [['modelone', mixed_], ['modeltwo', mixed_]] });
  const lastWide = end(wide);
  assert.deepEqual([wide.traced.models.map((line) => [line.text.first, line.text.all, line.text.held, line.counts]), wide.traced.shipped, wide.traced.rule, lines(wide), Math.max(...lastWide.written.map(rightOf)) <= W, Math.round(Math.max(...lastWide.written.map(rightOf))),
    Math.round(28 + 101 * 6.3 * 1.1 * 13 / 10.5), lines(wide)[0].length, table(lastWide).filter((entry) => entry[2] === 278 && entry[1] >= 468).map((entry) => [entry[0], entry[1], entry[3]]), boxes(lastWide).length, boxes(lastWide).filter((box) => box[4] === RED).map((box) => [box[0], box[1] + 7]),
    table(lastWide).filter((entry) => entry[2] === 90 && entry[1] < 468).map((entry) => [entry[0], entry[1]])],
    [[['100.0%', '100.0%', '100.0%', { first: 9, right: 45, asked: 45, held: 9 }], ['55.6%', '51.1%', '0.0%', { first: 5, right: 23, asked: 45, held: 0 }]], { ahead: 'modelone', text: '100.0%' }, { ahead: 'modelone', text: '100.0%', held: '100.0%' },
      ['modelone is ahead on the first wording, with 100.0%; over all wordings modelone is ahead, with 100.0%', 'on the first wording modelone answers 9 of 9 questions and modeltwo 5',
        'over all wordings modelone has 45 of 45 answers right and modeltwo 23; modelone holds 9 of 9 questions and modeltwo 0', PRACTICE, 'practice: with the answer 9 questions of modelone and 9 of modeltwo depend on the wording',
        'as shipped: modelone is ahead, with 100.0% on the first wording', 'with the rule: modelone is ahead, with 100.0% over all wordings, and holds 100.0% of the questions in every wording', PRACTICE_LINE],
      true, 895, 895, 101, [['9', 468, DIM], ['1', 516, INK], ['0', 556, DIM], ['1', 596, INK], ['0', 636, DIM], ['1', 676, INK]], 14, [[504, 110], [504, 152], [504, 194], [504, 236], [504, 278]],
      [['no.', 28], ['first', 76], ['2', 116], ['3', 156], ['4', 196], ['5', 236], ['every', 292]]],
    'nine questions of five wordings and names of 8 signs: every text stays inside the picture, the widest being the heading of 101 signs, which ends at 895; the model that answers everything has nine green boxes, and the other a red box before each of its five right first wordings');
  for (const given_ of [small, wide]) {
    for (let t = 0; t <= 30; t += 0.5) {
      const picture = drawn(t, given_.of);
      assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0) && picture.rects.every((rect) => rect.x >= 0 && rect.x + rect.w <= W && rect.y >= 60 && rect.y + rect.h <= H), `inside the picture at ${t}`);
      assert.deepEqual(meeting(picture), [], `no two texts meet at ${t}`);
    }
  }
});

test('the timeline is a reading pace: seven beats of three to five seconds, thirty seconds in all', () => {
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['first', 'shipped', 'wordings', 'held', 'rule', 'both', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.4, 4.4, 4.2, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((total, beat) => total + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['8 test questions, each written once, by the team. A 1 is a right answer and a 0 a wrong one. Model A answers 6 of them and model B 7.', 'As shipped a model is scored on that one wording: A has 75.0% and B 87.5%. B is ahead, and ships.',
    'Users ask the same things in their own words. So each question is asked in 2 more wordings with the same right answer. By wording, A is right on 75.0%, 75.0% and 75.0% of the questions, and B on 87.5%, 50.0% and 50.0%.',
    'A question counts as held only when every wording of it is answered. A holds 4 of 8 questions and B 1. A red box marks a first wording that is right while another wording of its question is wrong.',
    'The rule scores a model over all the wordings. A has 18 of 24 answers right, 75.0%, and B 15, 62.5%.',
    'With the rule A is ahead, with 75.0% over all wordings, and holds 50.0% of the questions in every wording. As shipped B was ahead, with 87.5% on the first wording.',
    'Practice variation: which questions depend on the wording? 3 questions of A and 7 of B are answered in some wordings and not in others.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  assert.equal(output, `${'model'.padEnd(7)}${'first wording'.padStart(13)}${'all wordings'.padStart(14)}${'every wording'.padStart(15)}   by wording\n${trace.models.map((model) => `${model.name.padEnd(7)}${model.text.first.padStart(13)}${model.text.all.padStart(14)}${
    model.text.held.padStart(15)}  ${model.text.by.map((text) => text.padStart(7)).join('')}\n`).join('')}\nas shipped: ${trace.shipped.ahead} is ahead, with ${trace.shipped.text} on the first wording\nwith the rule: ${trace.rule.ahead} is ahead, with ${trace.rule.text
  } over all wordings, and holds ${trace.rule.held} of the questions in every wording\nOK\n`);
  for (const printed of ['A              75.0%         75.0%          50.0%    75.0%  75.0%  75.0%\n', 'B              87.5%         62.5%          12.5%    87.5%  50.0%  50.0%\n', '\nas shipped: B is ahead, with 87.5% on the first wording\n']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, `${trace.practice.answer.map(([name, found]) => `${name}: ${found.length} of ${trace.questions} questions depend on the wording: ${found.join(', ')}\n`).join('')}OK\n`);
  assert.deepEqual(practiceOutput.split('\n').slice(0, 2), ['A: 3 of 8 questions depend on the wording: 3, 7, 8', 'B: 7 of 8 questions depend on the wording: 1, 2, 3, 5, 6, 7, 8']);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the first wording of each question comes for both models, then the score as shipped, and then the other wordings column by column', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.map((entry) => [entry.text, entry.x, entry.y, entry.color]).slice(0, 2), table(early), boxes(early), early.written.filter((entry) => entry.y > 100 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], [['model A', 28, 72, INK, 1], ['no.', 28, 90, DIM, 1], ['first', 76, 90, DIM, 1], ['model B', 468, 72, INK, 1], ['no.', 468, 90, DIM, 1], ['first', 516, 90, DIM, 1]], [], 0], 'at first the heading is there, and the name and two headings of each table');
  const some_ = drawn(at('first', 1.2));
  assert.deepEqual([[0.4, 0.5, 0.8, 0.9, 1.1, 1.2, 2.8, 2.9, 3.0].map((seconds) => scene(at('first', seconds)).rows), table(some_), boxes(some_), table(some_).filter((entry) => entry[2] > 100)],
    [[0, 1, 1, 2, 2, 3, 7, 8, 8], wantedTable({ rows: 3 }), [], [['1', 28, 110, DIM, 1], ['1', 76, 110, INK, 1], ['2', 28, 131, DIM, 1], ['1', 76, 131, INK, 1], ['3', 28, 152, DIM, 1], ['1', 76, 152, INK, 1], ['1', 468, 110, DIM, 1], ['1', 516, 110, INK, 1], ['2', 468, 131, DIM, 1],
      ['1', 516, 131, INK, 1], ['3', 468, 152, DIM, 1], ['1', 516, 152, INK, 1]]], 'after 1.2 seconds three questions are there in both tables, each with its number and its mark in the first wording');
  const all = drawn(endOf('first'));
  assert.deepEqual([table(all), boxes(all), table(all).filter((entry) => entry[1] === 76 && entry[2] > 100).map((entry) => entry[0]).join(''), table(all).filter((entry) => entry[1] === 516 && entry[2] > 100).map((entry) => entry[0]).join(''),
    table(all).filter((entry) => entry[3] === INK && entry[2] > 100).length], [wantedTable({ rows: 8 }), [], '11110101', '11111110', 13], 'on the first wording A has six ones and B seven');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('shipped', seconds)).firstLine * 100)), [1.55, 1.85, 2.15].map((seconds) => Math.round(scene(at('shipped', seconds)).oldResult * 100)), table(drawn(at('shipped', 0.65))).slice(-1),
    results(drawn(at('shipped', 1.85))).map((entry) => [entry.text, four(entry.alpha)]), table(shipped), boxes(shipped), results(shipped).map((entry) => [entry.text, entry.x, entry.y, entry.color]), results(drawn(at('shipped', 1.5))).length],
    [[0, 50, 100], [0, 50, 100], [[FIRST_LINE, 28, 304, INK, 0.5]], [[OLD_LINE, 0.5]], wantedTable({ rows: 8, firstLine: 1 }), [], [[OLD_LINE, 28, 386, RED]], 0], 'the counts of the first wording come under the tables, and then the result as shipped, in red');
  const state = { rows: 8, firstLine: 1 };
  const more = drawn(at('wordings', 0.5));
  assert.deepEqual([[0.4, 0.5, 1.8, 1.85, 1.9, 3.2].map((seconds) => scene(at('wordings', seconds)).columns), table(more), boxes(more), table(more).filter((entry) => entry[1] === 116 || entry[1] === 556).map((entry) => entry[0]).join(' ')],
    [[0, 1, 1, 2, 2, 2], wantedTable({ ...state, columns: 1 }), [], '2 1 1 1 1 0 1 1 0 2 0 1 0 1 0 0 1 1'], 'the second wording comes as a column in both tables, under a heading of its own');
  const wordings = drawn(endOf('wordings'));
  assert.deepEqual([table(wordings), boxes(wordings), table(wordings).filter((entry) => entry[1] === 156 || entry[1] === 596).map((entry) => entry[0]).join(' '), table(wordings).filter((entry) => entry[2] === 194).map((entry) => [entry[0], entry[1], entry[3]])],
    [wantedTable({ ...state, columns: 2 }), [], '3 1 1 0 1 0 1 1 1 3 0 0 1 1 0 1 0 1', [['5', 28, DIM], ['0', 76, DIM], ['0', 116, DIM], ['0', 156, DIM], ['5', 468, DIM], ['1', 516, INK], ['0', 556, DIM], ['0', 596, DIM]]],
    'then the third wording; the fifth question is never answered by A, and by B only in the wording of the team');
  assert.deepEqual([28 + 3 * 6.3 * 1.1 < 76, 76 + 5 * 6.3 * 1.1 < 116, 116 + 40 * 3 + 6.3 * 1.1 < 292 - 12, 292 + 5 * 6.3 * 1.1 < 468, 468 + 264 + 5 * 6.3 * 1.1 < W, 292 - 12, 76 - 12, 28 + 2 * 6.3 * 1.1 < 76 - 12, 110 + 21 * 8 + 3 < 304 - 8, 320 + 3 < 342 - 8, 90 + 3 < 110 - 8,
    72 + 3 < 90 - 8, 50 + 3 < 72 - 8], [true, true, true, true, true, 280, 64, true, true, true, true, true, true],
    'every column ends before the next begins, the left table ends before the right one begins, and the two lines under the tables stand between the last question and the practice variation');
});

test('a question is held only when every wording is answered, and over all wordings the other model is ahead', () => {
  const before = { rows: 8, firstLine: 1, columns: 2 };
  const told = drawn(at('held', 1.2));
  assert.deepEqual([[0.4, 0.5, 0.8, 0.9, 1.1, 1.2, 2.8, 2.9, 3.0].map((seconds) => scene(at('held', seconds)).told), table(told), boxes(told), table(told).filter((entry) => entry[1] === 292 || entry[1] === 732)],
    [[0, 1, 1, 2, 2, 3, 7, 8, 8], wantedTable({ ...before, told: 3 }), wantedBoxes({ ...before, told: 3 }), [['every', 292, 90, DIM, 1], ['held', 292, 110, GREEN, 1], ['held', 292, 131, GREEN, 1], ['every', 732, 90, DIM, 1]]],
    'A holds its first two questions, each in green with a green box; B holds none of its first three');
  assert.deepEqual(boxes(told), [[280, 103, 6, 6, GREEN, 1], [280, 124, 6, 6, GREEN, 1], [64, 145, 6, 6, RED, 1], [504, 103, 6, 6, RED, 1], [504, 124, 6, 6, RED, 1], [504, 145, 6, 6, RED, 1]],
    'the third question of A and the first three of B are right in the first wording and not in every wording: a red box stands before their first mark');
  const held = drawn(endOf('held'));
  const done = { ...before, told: 8 };
  assert.deepEqual([table(held), boxes(held), boxes(held).filter((box) => box[4] === GREEN).map((box) => [box[0], box[1] + 7]), boxes(held).filter((box) => box[4] === RED).map((box) => [box[0], box[1] + 7]), table(held).filter((entry) => entry[0] === 'held').length],
    [wantedTable(done), wantedBoxes(done), [[280, 110], [280, 131], [280, 173], [280, 215], [720, 173]], [[64, 152], [64, 257], [504, 110], [504, 131], [504, 152], [504, 194], [504, 215], [504, 236]], 5],
    'A holds questions 1, 2, 4 and 6, and B question 4; two first marks of A and six of B have a red box');
  const ruled = drawn(endOf('rule'));
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('rule', seconds)).ruleLine * 100)), table(drawn(at('rule', 0.65))).slice(-1), table(ruled), boxes(ruled), results(ruled).length],
    [[0, 50, 100], [[RULE_LINE, 28, 320, GREEN, 0.5]], wantedTable({ ...done, ruleLine: 1 }), wantedBoxes(done), 1], 'the counts of the rule come in green under those of the first wording');
  const both = drawn(endOf('both'));
  assert.deepEqual([results(drawn(at('both', 0.3))).length, Math.round(results(drawn(at('both', 0.65)))[1].alpha * 100), results(both).map((entry) => [entry.text, entry.x, entry.y, entry.color]), both.written.filter((entry) => entry.color === AMBER).length, table(both), boxes(both)],
    [1, 50, [[OLD_LINE, 28, 386, RED], [NEW_LINE, 28, 404, GREEN]], 0, wantedTable({ ...done, ruleLine: 1 }), wantedBoxes(done)], 'then the result of the rule comes in green under the one as shipped');
});

test('the practice variation has two lines in amber, with how many questions of each model depend on the wording, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100), [0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('practice', seconds)).practiceLine * 100)),
    [2.55, 2.85, 3.15].map((seconds) => Math.round(scene(at('practice', seconds)).practiceResult * 100))],
    [[[PRACTICE, 28, 342], [PRACTICE_FOUND, 28, 364]], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50, [0, 50, 100], [0, 50, 100]], 'as shipped no question is named; with the answer 3 questions of A and 7 of B depend on the wording');
});

test('the steps come in order: the first wording, the score as shipped, the other wordings, the questions that are held, the score of the rule, the two results, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([[now.rows, 8], [now.columns, 2], [now.told, 8]].every(([value, most]) => Number.isInteger(value) && value >= 0 && value <= most), where_);
    assert.ok([now.firstLine, now.oldResult, now.ruleLine, now.newResult, now.practiceLine, now.practiceResult].every((value) => value >= 0 && value <= 1), where_);
    if (now.firstLine > 0) assert.equal(now.rows, 8, where_);
    if (now.oldResult > 0) assert.equal(now.firstLine, 1, where_);
    if (now.columns > 0) assert.equal(now.oldResult, 1, where_);
    if (now.told > 0) assert.equal(now.columns, 2, where_);
    if (now.ruleLine > 0) assert.equal(now.told, 8, where_);
    if (now.newResult > 0) assert.equal(now.ruleLine, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.newResult, 1, where_);
    if (now.practiceResult > 0) assert.equal(now.practiceLine, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['first', 0.47, 'rows'], ['shipped', 0.4, 'firstLine'], ['shipped', 1.6, 'oldResult'], ['wordings', 0.47, 'columns'], ['held', 0.47, 'told'], ['rule', 0.4, 'ruleLine'], ['both', 0.4, 'newResult'], ['practice', 0.4, 'practiceLine'],
    ['practice', 2.6, 'practiceResult']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.04))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[3.1, 3.2].map((seconds) => scene(at('first', seconds)).rows), [3.1, 3.2].map((seconds) => scene(at('wordings', seconds)).columns), [3.1, 3.2].map((seconds) => scene(at('held', seconds)).told)], [[8, 8], [2, 2], [8, 8]],
    'the eight questions take 2.71 seconds to come, and the two other wordings 2.7');
  // At every moment the picture agrees with itself: the two tables, the boxes, the two lines under them, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.y, four(entry.alpha)]), results(picture).map((entry) => [entry.y, four(entry.alpha)])],
      [now.practiceLine > 0 ? [[342, four(now.practiceLine)], [364, four(now.practiceLine)]] : [], [...(now.oldResult > 0 ? [[386, four(now.oldResult)]] : []), ...(now.newResult > 0 ? [[404, four(now.newResult)]] : []), ...(now.practiceResult > 0 ? [[422, four(now.practiceResult)]] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 300).every((entry) => entry.alpha === 1) && picture.rects.every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the two tables with every mark, the questions that are held, the two lines under them, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'first', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.rows, now.firstLine, now.oldResult, now.columns, now.told, now.ruleLine, now.newResult, now.practiceLine, now.practiceResult];
  assert.deepEqual(fields(end), [8, 1, 1, 2, 8, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written: said } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  said.length = 0;
  drawScene(ctx, resting(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const saidAll = said.map((entry) => entry.text);
  for (const words of [TITLE, SECOND, 'model A', 'model B', 'no.', 'first', '2', '3', 'every', '1', '0', '8', 'held', FIRST_LINE, RULE_LINE, PRACTICE, PRACTICE_FOUND, OLD_LINE, NEW_LINE, PRACTICE_LINE, 'as shipped: the first wording', 'the rule: every wording', 'practice']) assert.ok(saidAll.includes(words), words);
  assert.deepEqual(said.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it; for each model its name and five headings; for each of its eight questions the number and three marks; five times the word held; the two lines under the tables; two lines of the practice variation, three results,
  // and three labels of the key of the picture. Every box: five green ones, eight red ones, and the three of the key.
  assert.deepEqual([last.written.length, 2 + 12 + 64 + 5 + 2 + 2 + 3 + 3, last.rects.length, 5 + 8 + 3], [93, 93, 16, 16]);
  const full = { rows: 8, firstLine: 1, columns: 2, told: 8, ruleLine: 1 };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 342), textsAt(last, 364)], [wantedTable(full), wantedBoxes(full), [[PRACTICE, 28, AMBER]], [[PRACTICE_FOUND, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped: the first wording', 55, DIM], ['the rule: every wording', 355, DIM], ['practice', 803, DIM]]], 'the key of the picture');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 23 * 6.3 * 1.1 < 778, 55 + 29 * 6.3 * 1.1 < 330,
    last.written.every((entry) => entry.align === 'left')], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, resting(3));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const movingAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => resting(moment, of), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const momentsIn = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, movingAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, movingAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
// One part through the moments of a step, where it is drawn.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that rises DROP px into its place at `y` in `soon` seconds as it fades in: one way, slowly at first and at the
// end, with no jump. Gives when it came.
const rises = (items, y, what, soon = COME) => {
  const values = items.map(([, item]) => -item.y), alphas = items.map(([, item]) => item.alpha);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(values, what);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1 && new Set(values.map((value) => value.toFixed(2))).size >= 5 && within(-values[0], y + DROP, 1) && within(-values.at(-1), y), `${what} rises from ${y + DROP} to ${y} as it fades in`);
  const steps = values.slice(1).map((value, k) => value - values[k]), peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} rises smoothly, with no jump`));
  assert.ok(steps[0] < steps[peak] / 2, `${what} starts slowly, as an eased run does, and not at an even pace`);
  // The moments are 0.02 s apart: the first and the last may each come up to one of them late.
  assert.ok(within(items.find(([, item]) => within(item.y, y))[0] - items[0][0], soon, 0.03), `${what} takes ${soon} seconds`);
  return items[0][0];
};
const textAt = (text, x, y) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x) && item.y >= y && item.y <= y + DROP);
const boxAt = (x, y, color) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.x === x && rect.w === 6 && rect.color === color && rect.y >= y && rect.y <= y + DROP);
const soonAs = (t, kind, local) => assert.ok(within(t, at(kind, local), 0.03), `at ${local} seconds into ${kind}, not at ${t}`);
// The rings of a table: one on each wording that is answered wrongly of a question whose first wording is right, from
// the moment at which its question is told: [the box of the mark, the moment in the step].
const ringsOf = (traced) => traced.models.flatMap((model, which) => model.marks.flatMap((row, place) => (row[0] === 1 ? row.flatMap((mark, wording) => (mark === 0 ? [[[markX(which, wording) - 4, rowY(place) - 10, 14, 13], 0.47 + 2.71 * place / traced.questions]] : [])) : [])));
// The ring drawn around [x, y, w, h], if one is: a stroke with the middle of that box.
const ringAround = ([x, y, w, h]) => (picture) => picture.paths.find((item) => item.kind === 'stroke' && within(item.box[0] + item.box[2], 2 * x + w) && within(item.box[1] + item.box[3], 2 * y + h));
// One red ring around [x, y, w, h] from the moment `from`: it closes from CLOSE_IN px out in RING_CLOSE seconds, holds,
// fades, and is gone RING_HOLD + RING_FADE seconds after it came; and at every moment there are as many rings as come
// and are not yet gone.
const ringsOn = (moments, expected, start, what) => {
  for (const [[x, y, w, h], local] of expected) {
    const from = start + local, rings = track(moments, ringAround([x, y, w, h]));
    assert.ok(rings.length > 0 && rings.every(([, item]) => item.color === RED), `${what}: a red ring around ${[x, y, w, h]}`);
    assert.ok(within(rings[0][0], from, 0.03), `${what}: the ring comes at ${from}, not at ${rings[0][0]}`);
    for (const [t, item] of rings) {
      const [x0, y0, x1, y1] = item.box, out = x - x0;
      assert.ok(out >= -1e-9 && out <= CLOSE_IN + 1e-9 && within(y0, y - out) && within(x1, x + w + out) && within(y1, y + h + out), `${what}: the ring is around its box at ${t.toFixed(2)}`);
    }
    const outs = rings.map(([, item]) => x - item.box[0]), alphas = rings.map(([, item]) => item.alpha);
    oneWay(outs.map((out) => -out), 'the ring closing in');
    assert.ok(within(outs[0], CLOSE_IN, 0.5) && within(rings.find(([, item]) => within(x - item.box[0], 0))[0] - rings[0][0], RING_CLOSE, 0.03), `${what}: it closes from 6 px out in 0.3 seconds`);
    oneWay(alphas.map((alpha) => -alpha), 'the ring fading');
    const gone = from + RING_HOLD + RING_FADE;
    assert.ok(alphas[0] === 1 && rings.at(-1)[0] < gone && rings.at(-1)[0] > gone - 0.03, `${what}: it is gone 0.75 seconds after it came`);
  }
  for (const [t, picture] of moments) {
    const live = expected.map(([, local]) => t - start - local);
    if (live.some((since) => Math.abs(since) < 1e-6 || Math.abs(since - RING_HOLD - RING_FADE) < 1e-6)) continue;
    assert.equal(picture.paths.length, live.filter((since) => since > 0 && since < RING_HOLD + RING_FADE).length, `${what}: as many rings as come and are not gone at ${t.toFixed(2)}`);
  }
};

test('in motion each question rises in with its first wording in both tables, in 0.4 seconds as it fades in, 2.71 / 8 seconds apart from 0.47', () => {
  const moments = momentsIn(beatOf('first'));
  MODELS.forEach((model, which) => model.marks.forEach((row, place) => {
    soonAs(rises(track(moments, textAt(String(place + 1), BX(which), Y(place))), Y(place), `question ${place + 1} of ${model.name}`), 'first', 0.47 + 2.71 * place / 8);
    soonAs(rises(track(moments, textAt(String(row[0]), BX(which) + 48, Y(place))), Y(place), `the first wording of question ${place + 1} of ${model.name}`), 'first', 0.47 + 2.71 * place / 8);
  }));
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('in motion the counts of the first wording rise in with their fade from 0.4, and the result as shipped from 1.6', () => {
  const moments = momentsIn(beatOf('shipped'));
  soonAs(rises(track(moments, textAt(FIRST_LINE, 28, 304)), 304, 'the counts of the first wording', 0.5), 'shipped', 0.4);
  soonAs(rises(track(moments, textAt(OLD_LINE, 28, 386)), 386, 'the result as shipped', 0.5), 'shipped', 1.6);
});

test('in motion each other wording rises in as a column in both tables, its heading with it, 1.35 seconds apart from 0.47', () => {
  const moments = momentsIn(beatOf('wordings'));
  for (const wording of [1, 2]) {
    MODELS.forEach((model, which) => {
      const x = BX(which) + 48 + 40 * wording;
      soonAs(rises(track(moments, textAt(String(wording + 1), x, 90)), 90, `the heading of wording ${wording + 1} of ${model.name}`), 'wordings', 0.47 + 1.35 * (wording - 1));
      model.marks.forEach((row, place) => soonAs(rises(track(moments, textAt(String(row[wording]), x, Y(place))), Y(place), `wording ${wording + 1} of question ${place + 1} of ${model.name}`), 'wordings', 0.47 + 1.35 * (wording - 1)));
    });
  }
  assert.ok(moments.every(([, picture]) => picture.paths.length === 0), 'no ring');
});

test('in motion each question is told at its turn: the word held rises in with its green box, or the red box before a right first wording rises in and a red ring closes on each wording of the question that is wrong', () => {
  const moments = momentsIn(beatOf('held'));
  MODELS.forEach((model, which) => {
    soonAs(rises(track(moments, textAt('every', BX(which) + 264, 90)), 90, `the heading every of ${model.name}`), 'held', 0.47);
    model.marks.forEach((row, place) => {
      const turn = 0.47 + 2.71 * place / 8, what = `question ${place + 1} of ${model.name}`;
      const held = track(moments, textAt('held', BX(which) + 264, Y(place))), green = track(moments, boxAt(BX(which) + 252, Y(place) - 7, GREEN)), red = track(moments, boxAt(BX(which) + 36, Y(place) - 7, RED));
      if (all_(row)) {
        soonAs(rises(held, Y(place), `${what}: held`), 'held', turn);
        soonAs(rises(green, Y(place) - 7, `${what}: its green box`), 'held', turn);
        assert.equal(red.length, 0, `${what}: no red box`);
      } else {
        assert.equal(held.length + green.length, 0, `${what}: not held`);
        if (row[0] === 1) soonAs(rises(red, Y(place) - 7, `${what}: its red box`), 'held', turn);
        else assert.equal(red.length, 0, `${what}: no red box, since its first wording is wrong`);
      }
    });
  });
  const rings = ringsOf(trace);
  assert.deepEqual(rings.map(([[x, y]]) => [x, y + 10]), [[152, 152], [112, 257], [552, 110], [592, 110], [592, 131], [552, 152], [552, 194], [592, 194], [552, 215], [592, 236]],
    'ten wrong wordings: the third of question 3 and the second of question 8 of A, and two of question 1, one of 2, of 3, two of 5, one of 6 and of 7 of B');
  ringsOn(moments, rings, beatOf('held').start, 'the lesson');
});

test('in motion the counts of the rule rise in with their fade, then the result of the rule, and in the practice its two lines and its result', () => {
  soonAs(rises(track(momentsIn(beatOf('rule')), textAt(RULE_LINE, 28, 320)), 320, 'the counts of the rule', 0.5), 'rule', 0.4);
  soonAs(rises(track(momentsIn(beatOf('both')), textAt(NEW_LINE, 28, 404)), 404, 'the result of the rule', 0.5), 'both', 0.4);
  const practice = momentsIn(beatOf('practice'));
  soonAs(rises(track(practice, textAt(PRACTICE, 28, 342)), 342, 'the practice line', 0.5), 'practice', 0.4);
  soonAs(rises(track(practice, textAt(PRACTICE_FOUND, 28, 364)), 364, 'what the practice finds', 0.5), 'practice', 0.4);
  soonAs(rises(track(practice, textAt(PRACTICE_LINE, 28, 422)), 422, 'the result of the practice', 0.5), 'practice', 2.6);
});

test('with motion off nothing moves: every text and box drawn at any moment stands where it stands when one of the steps ends, and only its strength changes', () => {
  const place = { texts: (item) => [item.text, item.x, item.y], rects: (item) => [item.x, item.y, item.w, item.h] };
  const known = Object.fromEntries(Object.keys(place).map((key) => [key, new Set()]));
  for (const beat of timeline.beats) {
    const end = restingAt(beat.start + beat.duration - 1e-6);
    for (const [key, of] of Object.entries(place)) end[key].forEach((item) => known[key].add(JSON.stringify(of(item))));
  }
  for (let t = 0; t <= timeline.duration + 1e-9; t += 0.05) {
    const picture = restingAt(Math.min(t, timeline.duration));
    assert.equal(picture.paths.length, 0, 'no ring');
    for (const [key, of] of Object.entries(place)) {
      for (const item of picture[key]) if (item.alpha > 0) assert.ok(known[key].has(JSON.stringify(of(item))), `${key} at ${t.toFixed(2)} s: ${JSON.stringify(of(item))} stands where it stands when a step ends`);
    }
  }
});

test('every step ends on the picture at rest: every part is either not there yet or in place, no ring is left, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, COME], [8, 0.4], 'a part rises 8 px into its place in 0.4 seconds');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    const values = [...motion.rows, ...motion.columns, ...motion.told];
    assert.ok(values.length === 18 && values.every((value) => value === 0 || value === 1) && motion.rings.length === 0, `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(movingAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other inputs too every step ends on the picture at rest, each question and each column comes at its turn, and a red ring closes on each wrong wording of a question whose first wording is right', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const grid = (seed, size, wide) => Array.from({ length: size }, (_, place) => Array.from({ length: wide }, (__, wording) => ((place * 7 + wording * 3 + seed) % 5 < 3 ? 1 : 0)));
  const cases = [other({ models: [['old', [[1, 1], [0, 1]]], ['new', [[1, 0], [1, 1]]]], practice: [['old', [[1, 0], [1, 1]]], ['new', [[0, 0], [1, 1]]]] }),
    other({ models: [['wide', grid(1, 9, 5)], ['narrow', grid(2, 9, 5)]], practice: [['wide', grid(3, 9, 5)], ['narrow', grid(4, 9, 5)]] })];
  for (const { traced, line, of } of cases) {
    const what = `${traced.questions} questions of ${traced.wordings} wordings`;
    for (const beat of line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.equal(picture(movingAt(end, of)), picture(restingAt(end, of)), `${what}, ${beat.kind}: the picture at rest`);
    }
    const [first, , wordings, held] = line.beats;
    const coming = momentsIn(first, of), columns = momentsIn(wordings, of), told = momentsIn(held, of);
    traced.models.forEach((model, which) => model.marks.forEach((row, place) => {
      assert.ok(within(rises(track(coming, textAt(String(place + 1), baseX(which), rowY(place))), rowY(place), `${what}: question ${place + 1}`), first.start + 0.47 + 2.71 * place / traced.questions, 0.03), `${what}: question ${place + 1} at its turn`);
      row.slice(1).forEach((mark, k) => assert.ok(within(rises(track(columns, textAt(String(mark), markX(which, k + 1), rowY(place))), rowY(place), `${what}: wording ${k + 2} of question ${place + 1}`),
        wordings.start + 0.47 + 2.7 * k / (traced.wordings - 1), 0.03), `${what}: wording ${k + 2} at its turn`));
    }));
    ringsOn(told, ringsOf(traced), held.start, what);
  }
});
