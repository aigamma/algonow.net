// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other counts and other checked answers, its timeline must be a reading
// pace, and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, piles, corrected, everyVerdict, shippedRate, everyPile, nine, several, joined, percent, counted, order, aheadSaid, foundSaid, weighedSaid, countsSaid, yOf, X_NOTE, ROWS, ROOM, W, H, STEP_MS }
  from '../scenarios/correct-a-judged-pass-rate-with-a-checked-sample/visuals/checkedSampleModel.js';
import { DROP, ease } from '../src/viz/lessonMotion.js';

const from = (relative) => new URL(`../scenarios/correct-a-judged-pass-rate-with-a-checked-sample/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('checked.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('correcting.json'), 'utf8'));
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
// A context that writes down what is drawn: texts and filled boxes with their strength, apart from them the boxes that clear the canvas, and the rings.
function recorder() {
  const calls = new Set();
  const written = [], rects = [], clears = [], strokes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, clears, strokes };
}
// The picture at rest, which a reader who asks for less motion sees, and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The lesson, written out here: for each model its name, the answers that the judge passed, all its answers, the good and the checked answers of the passed pile and of the failed pile, the judged rate, the corrected rate, and the share of all checked answers that are good.
const MODELS = [['A', 815, 1000, [24, 25], [6, 25], 0.815, 0.8268, 0.6], ['B', 848, 1000, [21, 25], [4, 25], 0.848, 0.73664, 0.5]];
// Places in the picture, worked out here. A row is 80 high and the first stands at 104; the heads stand at 86. The name of a model begins at 28. Its bar begins at 80, is 600 long for all answers and 16 high, and a red mark 2 wide stands where the passed pile ends, from 3
// over the bar to 3 under it. The checked answers of the passed pile are boxes 7 wide and 8 high from 80 on, 9 apart and 30 under the top of the bar, and those of the failed pile from 480 on; what they say stands at 312 and at 712. The judged rate stands at 700 and the
// corrected rate at 790, on the line 12 under the top of the bar, and the word ahead one character, 7 wide, after the five characters of its rate.
const Y = (row) => 104 + 80 * row;
const EDGE = (judged) => 600 * judged;
const PCT = (rate) => `${(rate * 100).toFixed(1)}%`;
const TITLE = 'as judged B is ahead by 3.3 points; corrected, A is ahead by 9.0 points';
const SECOND = 'a judged rate is the rate of the judge; people check some answers of each pile, and a pile counts for its share';
const HEADS = [['model', 28, 86, DIM], ['all answers: those that the judge passed, and those that it failed', 80, 86, DIM], ['judged', 700, 86, RED]];
const WHY = 'as judged B is ahead by 3.3 points: 84.8% against 81.5%';
const FIXED_WHY = 'corrected A is ahead by 9.0 points: 82.7% against 73.7%';
const PLAIN = 'of the checked answers alone 60.0% are good for A and 50.0% for B: each pile has to count for its own share';
const PRACTICE = 'practice: 3 verdicts of the judge; A: p 760, f 150 and u 90; B: p 790, f 110 and u 100';
const PRACTICE_RATES = 'practice: as shipped A 78.6% and B 70.0%; with a pile for every verdict A 81.0% and B 72.6%';
const SHIPPED_LINE = 'as shipped: the judged rate, and B is ahead by 3.3 points';
const RULE_LINE = 'with the rule: each pile weighed by its checked answers, and A is ahead by 9.0 points';
const PRACTICE_LINE = 'practice: every verdict that has answers is a pile of its own, with its own checked answers';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
// The texts of the rows, with the heads, and every box above the key: the bars, the green parts, the marks and the checked answers.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 250).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
// What the rows must hold for a state of the scene, in the order in which it is drawn.
const wantedTable = (now) => [...HEADS, ...(now.fixedRates ? [['corrected', 790, 86, GREEN]] : []),
  ...MODELS.slice(0, now.rows ?? 0).flatMap(([name, passed, total, good, bad, judged, fixed], row) => [[name, 28, Y(row) + 12, INK],
    ...(now.cellsSaid ? [[`good: ${good[0]} of ${good[1]} passed`, 312, Y(row) + 38, DIM], [`good: ${bad[0]} of ${bad[1]} failed`, 712, Y(row) + 38, DIM]] : []), ...(now.judgedRates ? [[PCT(judged), 700, Y(row) + 12, RED]] : []),
    ...(now.judgedAhead && row === 1 ? [['ahead', 742, Y(row) + 12, RED]] : []), ...(now.fixedRates ? [[PCT(fixed), 790, Y(row) + 12, GREEN]] : []), ...(now.fixedAhead && row === 0 ? [['ahead', 832, Y(row) + 12, GREEN]] : [])])];
const wantedBoxes = (now) => MODELS.slice(0, now.rows ?? 0).flatMap(([name, passed, total, good, bad, judged], row) => [[80, Y(row), 600, 16, TRACK],
  ...((now.grown ?? 0) > 0 ? [[80, Y(row), EDGE(judged) * good[0] / good[1] * now.grown, 16, GREEN], [80 + EDGE(judged), Y(row), (600 - EDGE(judged)) * bad[0] / bad[1] * now.grown, 16, GREEN]] : []), [80 + EDGE(judged) - 1, Y(row) - 3, 2, 22, RED],
  ...Array.from({ length: Math.min(now.cells ?? 0, good[1]) }, (unused, box) => [80 + 9 * box, Y(row) + 30, 7, 8, box < good[0] ? GREEN : TRACK]),
  ...Array.from({ length: Math.min(now.cells ?? 0, bad[1]) }, (unused, box) => [480 + 9 * box, Y(row) + 30, 7, 8, box < bad[0] ? GREEN : TRACK])]);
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
const other = (changed) => { const given = { ...data, ...changed }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
// What a function gives, or the name of its error, as the fixture has it.
const tried = (run) => { try { const found = run(); return typeof found === 'number' ? nine(found) : found; } catch (error) { return { error: error.name }; } };
const said = (run) => { try { return run(); } catch (error) { return `${error.name}: ${error.message}`; } };
const both = (found) => [found.seen, found.good];
const plainOf = (found) => [Object.fromEntries(found.seen), Object.fromEntries(found.good)];

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.models.map((row) => [row.model, row.passed, row.total, [row.good.p, row.seen.p], [row.good.f, row.seen.f], row.judged, row.corrected, row.plain]), trace.practice.map((row) => [row.model, row.counts, row.seen, row.good, row.shipped, row.answer])],
    [MODELS, [['A', { p: 760, f: 150, u: 90 }, { p: 20, f: 15, u: 15 }, { p: 19, f: 4, u: 8 }, 0.786, 0.81], ['B', { p: 790, f: 110, u: 100 }, { p: 20, f: 15, u: 15 }, { p: 17, f: 2, u: 6 }, 0.6995, 0.726166667]]]);
  // The rates of the lesson once more, by hand: each pile is its share of the 1,000 answers, times the share of its 25 checked answers that are good.
  assert.deepEqual([nine(0.815 * 24 / 25 + 0.185 * 6 / 25), nine(0.848 * 21 / 25 + 0.152 * 4 / 25), nine(0.76 * 19 / 20 + 0.24 * 4 / 15), nine(0.79 * 17 / 20 + 0.21 * 2 / 15), nine(0.76 * 19 / 20 + 0.15 * 4 / 15 + 0.09 * 8 / 15),
    nine(0.79 * 17 / 20 + 0.11 * 2 / 15 + 0.1 * 6 / 15), (24 + 6) / 50, (21 + 4) / 50], [0.8268, 0.73664, 0.786, 0.6995, 0.81, 0.726166667, 0.6, 0.5]);

  // The port of the functions, against what Python gives: the piles and the corrected rate for 29 counts with checked answers made by hand and for 60 seeded samples, with the name of the error where there is one; and both versions of the practice variation for 16 counts
  // by verdict.
  for (const [passed, total, checked, found, rate] of [...python.by_hand, ...python.seeded]) {
    assert.deepEqual([tried(() => both(piles(checked))), tried(() => corrected(passed, total, checked))], [found, rate], JSON.stringify([passed, total, checked]));
  }
  for (const [counts, checked, found, shipped, answer] of python.verdicts) {
    assert.deepEqual([tried(() => plainOf(everyVerdict(checked))), tried(() => shippedRate(counts, checked)), tried(() => everyPile(counts, checked))], [found, shipped, answer], JSON.stringify([counts, checked]));
  }
  assert.deepEqual([python.by_hand.length, python.seeded.length, python.verdicts.length], [29, 60, 16]);

  // The same functions, against what they must give, worked out by hand, and what their errors say.
  assert.deepEqual([Object.keys(piles({ fb: 1 }).seen), Object.keys(piles({ fb: 1 }).good)], [['p', 'f'], ['p', 'f']], 'the passed pile comes first, whatever the order of the counts');
  assert.deepEqual([both(piles({ pg: 1, pb: 1, fg: 1, fb: 2 })), both(piles({})), both(piles({ fb: 2, pg: 3 })), both(piles({ pg: 0, fb: 2 })), both(piles({ pg: 2.5, pb: 0.5 })), corrected(50, 100, { pg: 2, fb: 2 }), corrected(80, 100, { pg: 1, pb: 1, fg: 1, fb: 1 }),
    nine(corrected(100, 100, { pg: 2, pb: 1 })), corrected(0, 100, { fg: 1, fb: 3 }), nine(corrected(1, 3, { pg: 1, fb: 1 })), nine(corrected(2, 3, { pg: 1, pb: 2, fg: 1 })), nine(corrected(7, 9, { pg: 3, pb: 1, fg: 1, fb: 2 })), corrected(1, 1000000, { pb: 1, fg: 1 }),
    corrected(0, 5, { fb: 1 }), corrected(5, 5, { pg: 1 }), nine(corrected(30, 100, { pb: 1, fg: 2 })), corrected(1, 2, { pg: 1, pb: 0, fg: 0, fb: 5 })],
    [[{ p: 2, f: 3 }, { p: 1, f: 1 }], [{ p: 0, f: 0 }, { p: 0, f: 0 }], [{ p: 3, f: 2 }, { p: 3, f: 0 }], [{ p: 0, f: 2 }, { p: 0, f: 0 }], [{ p: 3, f: 0 }, { p: 2.5, f: 0 }], 0.5, 0.5, nine(2 / 3), 0.25, nine(1 / 3), nine(5 / 9), nine(71 / 108), 0.999999, 0, 1, 0.7, 0.5],
    'a judge that is always right leaves the judged rate as it is, and one that is always wrong turns it around; a pile without answers needs no checked answer');
  const KINDS = 'ValueError: checked answers are pg, pb, fg or fb, and not ';
  assert.deepEqual([said(() => piles({ pg: 1, xb: 1 })), said(() => piles({ pg: 1, fq: 1 })), said(() => piles({ Pg: 1, fb: 1 })), said(() => piles({ gp: 1 })), said(() => piles({ px: 1 })), said(() => piles({ pg: 1, f: 1 })), said(() => piles({ pg: 1, fbb: 1 })), said(() => piles({ '': 1 })),
    said(() => piles({ 'p\u{1f600}': 1 })), said(() => piles({ pg: -1, fb: 2 })), said(() => piles({ fb: 2, fg: -3 })), said(() => piles({ xb: -1 })), said(() => corrected(0, 100, { pg: 1 })), said(() => corrected(100, 100, { fb: 1 })), said(() => corrected(50, 100, {})),
    said(() => corrected(1, 2, { pg: 0, fb: 2 })), said(() => corrected(0, 0, { pg: 1, fb: 1 })), said(() => corrected(5, 4, { pg: 1, fb: 1 })), said(() => corrected(-1, 4, { pg: 1, fb: 1 })), said(() => corrected(5, 4, { pg: 1, xb: 1 })), said(() => corrected(1, 2, { pg: 1, xb: 1 }))],
    [`${KINDS}xb`, `${KINDS}fq`, `${KINDS}Pg`, `${KINDS}gp`, `${KINDS}px`, 'ValueError: not enough values to unpack', 'ValueError: too many values to unpack', 'ValueError: not enough values to unpack', `${KINDS}p\u{1f600}`, 'ValueError: -1 checked answers of the kind pg is no count', 'ValueError: -3 checked answers of the kind fg is no count',
      `${KINDS}xb`, 'ValueError: no checked answer has the verdict f', 'ValueError: no checked answer has the verdict p', 'ValueError: no checked answer has the verdict p', 'ValueError: no checked answer has the verdict p', 'ValueError: 0 of 0 answers passed is no count',
      'ValueError: 5 of 4 answers passed is no count', 'ValueError: -1 of 4 answers passed is no count', 'ValueError: 5 of 4 answers passed is no count', `${KINDS}xb`],
    'a kind of checked answer is two letters, the first p or f and the second g or b, and a character outside the first plane is one letter; counts that are no counts are refused before the checked answers are read');
  assert.deepEqual([plainOf(everyVerdict({ pg: 1, ub: 1, ug: 1, xb: 1 })), plainOf(everyVerdict({})), nine(everyPile({ p: 60, f: 20, u: 20 }, { pg: 2, fb: 2, ug: 2 })), shippedRate({ p: 60, f: 20, u: 20 }, { pg: 2, fb: 2, ug: 2 }), everyPile({ x: 30, y: 10 }, { xg: 1, xb: 1, yg: 2 }),
    everyPile({ p: 50, f: 0 }, { pg: 1, pb: 1 }), everyPile({ f: 10 }, { pg: 1, fb: 1 }), nine(everyPile({ p: 10, f: 10, u: 10 }, { pg: 1, fb: 1, ug: 1, xg: 1, xb: 1 })), said(() => everyPile({ p: 50, u: 50 }, { pg: 1, pb: 1 })), said(() => everyPile({}, { pg: 1 })),
    said(() => everyPile({ p: 0 }, { pg: 1 })), said(() => shippedRate({}, { pg: 1 })), said(() => shippedRate({ x: 30, y: 10 }, { xg: 1, xb: 1, yg: 2 })), said(() => shippedRate({ p: 50, u: 50 }, { pg: 1, pb: 1 })),
    said(() => everyPile({ constructor: 2, toString: 2 }, { cg: 1, tb: 1 })), said(() => everyPile({ p: 1, f: 1 }, { pg: 1, fq: 1 })), said(() => shippedRate({ p: 1 }, { pq: 1 })), said(() => shippedRate({ p: 5, f: 5 }, {})), said(() => shippedRate({}, { pq: 1 })), said(() => everyPile({}, { pq: 1 })), said(() => everyPile({ p: 1, f: 1 }, { pg: 1, fb: -2 })),
    said(() => everyPile({ p: 5, f: 5 }, { pg: 0, fb: 3 })), said(() => everyPile(JSON.parse('{"__proto__": 3, "p": 1}'), { pg: 1 })), everyPile({ '\u{1f600}': 4 }, { '\u{1f600}g': 1, '\u{1f600}b': 1 }),
    shippedRate({ p: 815, f: 185 }, data.checked.A) === corrected(815, 1000, data.checked.A)],
    [[{ p: 1, u: 2, x: 1 }, { p: 1, u: 1, x: 0 }], [{}, {}], 0.8, 0.6, 0.625, 0.5, 0, nine(2 / 3), 'ValueError: no checked answer has the verdict u', 'ValueError: no answer was judged', 'ValueError: no answer was judged', 'ValueError: no answer was judged', 'KeyError: p',
      'ValueError: no checked answer has the verdict f', 'ValueError: no checked answer has the verdict constructor', 'ValueError: people say g or b of an answer, and not q', 'ValueError: people say g or b of an answer, and not q',
      'ValueError: no checked answer has the verdict p', 'ValueError: people say g or b of an answer, and not q', 'ValueError: people say g or b of an answer, and not q', 'ValueError: -2 checked answers of the kind fb is no count', 'ValueError: no checked answer has the verdict p', 'ValueError: no checked answer has the verdict __proto__', 0.5, true],
    'in the practice files a pile is whatever letter the judge wrote; as shipped an answer that is neither passed nor failed counts with the failed pile, and with the answer every verdict that has answers is a pile, also one with the name of something that every object has');
  assert.deepEqual([[0.123456789012, 5 / 6, 0.726166666666, 0.0123456789012].map(nine), several(1, 'verdict', 'verdicts'), several(0, 'verdict', 'verdicts'), several(3, 'verdict', 'verdicts'), joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), percent(0.8268), percent(0.815),
    percent(1), percent(0), percent(0.73664), [0, 7, 999, 1000, 12005, 99999, 815].map(counted), countsSaid({ p: 760, f: 150, u: 90 }), countsSaid({ p: 1 }), countsSaid({ p: 1, f: 2 }), [0, 1].map(yOf), order(trace, 'judged').first.model, order(trace, 'judged').second.model,
    order(trace, 'corrected').first.model, foundSaid(trace.models[0]), weighedSaid(trace.models[1]), nine(order(trace, 'judged').lead), nine(order(trace, 'corrected').lead), order(trace, 'judged').level, aheadSaid(order(trace, 'judged'), 'judged'),
    aheadSaid(order(trace, 'corrected'), 'corrected'), aheadSaid({ level: true, first: { model: 'A', judged: 0.5 }, second: { model: 'B', judged: 0.5 }, lead: 0 }, 'judged'), X_NOTE, ROWS, ROOM],
    [[0.123456789, 0.833333333, 0.726166667, 0.0123456789], '1 verdict', '0 verdicts', '3 verdicts', '', 'a', 'a and b', 'a, b and c', '82.7%', '81.5%', '100.0%', '0.0%', '73.7%', ['0', '7', '999', '1,000', '12,005', '99,999', '815'], 'p 760, f 150 and u 90', 'p 1', 'p 1 and f 2', [104, 184], 'B',
      'A', 'A', '24 of 25 that passed and 6 of 25 that failed', '84.8% of the answers passed, and 21 in 25 of those are good; 15.2% failed, and 4 in 25 of those are good', 3.3, 9.016, false, 'B is ahead by 3.3 points', 'A is ahead by 9.0 points', 'the two models are level at 50.0%', 28,
      { head: 86, first: 104, pitch: 80, name: 28, bar: 80, wide: 600, high: 16, cells: 30, cell: 7, step: 9, failed: 480, said: [312, 712], judged: 700, fixed: 790, letter: 7, lines: [262, 280, 298] }, { models: 2, name: 7, answers: 99999, cells: 25, verdicts: 3 }],
    'a rate is said with one place, a count with a comma before its thousands, and two models with one rate are level');

  // Inputs that the picture refuses, each with the name of its error.
  const practiced = (changed) => ({ practice: { ...data.practice, ...changed } });
  const MODELS_ = 'two models, each with a name of 7 characters at most';
  const VERDICTS_ = 'one to 3 verdicts of one letter, each with a whole number of answers';
  const CELLS_ = 'whole numbers of checked answers, 25 of a pile at most';
  const pile = (letter, good, all) => ({ [`${letter}g`]: good, [`${letter}b`]: all - good });
  const two = { pg: 1, fb: 1 };
  for (const [changed, name, message] of [[{ judged: { A: [815, 1000] }, checked: { A: data.checked.A } }, 'ValueError', MODELS_], [{ judged: { A: [1, 2], B: [1, 2], C: [1, 2] }, checked: { A: two, B: two, C: two } }, 'ValueError', MODELS_],
    [{ judged: { '': [1, 2], B: [1, 2] }, checked: { '': two, B: two } }, 'ValueError', MODELS_], [{ judged: { eightlet: [1, 2], B: [1, 2] }, checked: { eightlet: two, B: two } }, 'ValueError', MODELS_],
    [practiced({ judged: { A: { p: 1 } }, checked: { A: { pg: 1 } } }), 'ValueError', MODELS_], [{ judged: { A: [815, 100000], B: [848, 1000] } }, 'ValueError', 'whole numbers of answers, 99999 at most'],
    [{ judged: { A: [81.5, 100], B: [848, 1000] } }, 'ValueError', 'whole numbers of answers, 99999 at most'], [{ judged: { A: ['815', 1000], B: [848, 1000] } }, 'ValueError', 'whole numbers of answers, 99999 at most'],
    [{ judged: { A: [1001, 1000], B: [848, 1000] } }, 'ValueError', '1001 of 1000 answers passed is no count'], [{ judged: { A: [0, 0], B: [848, 1000] } }, 'ValueError', '0 of 0 answers passed is no count'],
    [{ checked: { A: { pg: 2 }, B: data.checked.B } }, 'ValueError', 'no checked answer has the verdict f'], [{ checked: { A: { pg: 1, fx: 1 }, B: data.checked.B } }, 'ValueError', 'checked answers are pg, pb, fg or fb, and not fx'],
    [{ checked: { A: { ...pile('p', 20, 26), fb: 1 }, B: data.checked.B } }, 'ValueError', CELLS_], [{ checked: { A: { pg: 1, ...pile('f', 3, 26) }, B: data.checked.B } }, 'ValueError', CELLS_], [{ checked: { A: { pg: 1.5, fb: 1 }, B: data.checked.B } }, 'ValueError', CELLS_],
    [{ checked: { A: { pg: -1, fb: 1 }, B: data.checked.B } }, 'ValueError', '-1 checked answers of the kind pg is no count'],
    [practiced({ judged: { A: {}, B: { p: 1 } } }), 'ValueError', VERDICTS_], [practiced({ judged: { A: { p: 1, f: 1, u: 1, x: 1 }, B: { p: 1 } } }), 'ValueError', VERDICTS_], [practiced({ judged: { A: { pass: 1 }, B: { p: 1 } } }), 'ValueError', VERDICTS_],
    [practiced({ judged: { A: { p: 1.5 }, B: { p: 1 } } }), 'ValueError', VERDICTS_], [practiced({ judged: { A: { p: -1, f: 2 }, B: { p: 1 } } }), 'ValueError', VERDICTS_], [practiced({ judged: { A: { p: 100000 }, B: { p: 1 } } }), 'ValueError', VERDICTS_],
    [practiced({ judged: { A: { p: 0, f: 0 }, B: { p: 1 } } }), 'ValueError', 'no answer was judged'], [practiced({ judged: { A: { f: 5 }, B: { p: 1 } } }), 'KeyError', 'p'],
    [practiced({ judged: { A: { p: 5, u: 5 }, B: { p: 1 } }, checked: { A: { pg: 1 }, B: { pg: 1 } } }), 'ValueError', 'no checked answer has the verdict f']])
    assert.throws(() => buildTrace({ ...data, ...changed }), named(name, message), JSON.stringify(changed).slice(0, 160));
  assert.deepEqual([buildTrace({ ...data, judged: { A: [99999, 99999], B: [0, 99999] } }).models.map((row) => row.corrected), buildTrace({ ...data, judged: { sevenle: [815, 1000], ['\u{1f600}'.repeat(7)]: [848, 1000] },
    checked: { sevenle: data.checked.A, ['\u{1f600}'.repeat(7)]: data.checked.B } }).models[1].model, buildTrace({ ...data, checked: { A: { ...pile('p', 20, 25), ...pile('f', 5, 25) }, B: two } }).models.map((row) => row.plain),
    buildTrace({ ...data, ...practiced({ judged: { A: { p: 99999, f: 0, u: 0 }, B: { p: 2, '\u{1f600}': 2 } }, checked: { A: { pg: 1, pb: 1 }, B: { pg: 1, fb: 1, '\u{1f600}g': 1 } } }) }).practice.map((row) => [row.shipped, row.answer])],
    [[0.96, 0.16], '\u{1f600}'.repeat(7), [0.5, 0.5], [[0.5, 0.5], [0.5, 1]]],
    'what is at the edge of the room of the picture is drawn: 99,999 answers, a name of seven characters, also outside the first plane, and 25 checked answers of each pile');

  // Other inputs, on which the words fall another way.
  const level = other({ judged: { A: [50, 100], B: [50, 100] }, checked: { A: { pg: 2, fb: 2 }, B: { pg: 2, fb: 2 } } }), same = other({ judged: { A: [900, 1000], B: [800, 1000] }, checked: { A: { pg: 4, fb: 2 }, B: { pg: 4, fb: 2 } } }),
    few = other({ checked: { A: { pg: 1, fb: 1, fg: 1 }, B: { pb: 1, pg: 2, fb: 1 } } }), onePile = other({ judged: { A: [100, 100], B: [0, 100] }, checked: { A: { pg: 2, pb: 1 }, B: { fg: 1, fb: 3 } } }),
    oneVerdict = other(practiced({ judged: { A: { p: 10 }, B: { p: 5, f: 5 } }, checked: { A: { pg: 1, pb: 1 }, B: two } })), thirds = other(practiced({ judged: { A: { p: 1, f: 2 }, B: { p: 2, f: 1 } },
      checked: { A: { pg: 1, fg: 1, fb: 2 }, B: { pg: 1, fg: 1, fb: 2 } } })), twoVerdicts = other(practiced({ judged: { A: { p: 6, f: 4 }, B: { p: 5, f: 5 } }, checked: { A: two, B: { pg: 1, fg: 1 } } })),
    wide = other({ judged: { 'alpha-1': [99998, 99999], 'bravo-2': [99999, 99999] }, checked: { 'alpha-1': { ...pile('p', 25, 25), ...pile('f', 25, 25) }, 'bravo-2': { ...pile('p', 24, 25), ...pile('f', 25, 25) } },
      ...practiced({ judged: { 'alpha-1': { p: 99999, f: 99999, u: 99999 }, 'bravo-2': { p: 99999, f: 99999, u: 99999 } }, checked: { 'alpha-1': { pg: 1, fb: 1, ug: 1 }, 'bravo-2': { pg: 1, fg: 1, ug: 1 } } }) });
  const end = (given_) => drawn(999, given_.of);
  const title = (given_) => end(given_).written[0].text;
  const told = (given_) => results(end(given_)).map((entry) => entry.text);
  const lines = (given_) => [262, 280, 298].map((y) => textsAt(end(given_), y)[0][0]);
  const greens = (given_) => boxes(end(given_)).filter((box) => box[3] === 16 && box[4] === GREEN).map((box) => [Math.round(box[0] * 100) / 100, box[1], Math.round(box[2] * 100) / 100]);
  assert.deepEqual([level.traced.models.map((row) => [row.judged, row.corrected, row.plain]), title(level), lines(level).slice(0, 2), told(level).slice(0, 2), table(end(level)).filter((entry) => entry[0] === 'ahead'),
    level.words.includes('As judged, the two models are level at 50.0%.'), level.words.includes('Corrected, the two models are level at 50.0%.'),
    level.words.includes('For model A: 50.0% of the answers passed, and 2 in 2 of those are good; 50.0% failed, and 0 in 2 of those are good.'), greens(level), boxes(end(level)).filter((box) => box[3] === 8).length],
    [[[0.5, 0.5, 0.5], [0.5, 0.5, 0.5]], 'as judged the two models are level at 50.0%; corrected, the two models are level at 50.0%', ['as judged the two models are level at 50.0%', 'corrected the two models are level at 50.0%'],
      ['as shipped: the judged rate, and the two models are level at 50.0%', 'with the rule: each pile weighed by its checked answers, and the two models are level at 50.0%'], [], true, true, true, [[80, 104, 300], [80, 184, 300]], 8],
    'two models with one rate are level, and neither is marked as ahead; a pile of which no checked answer is good has no green');
  assert.deepEqual([same.traced.models.map((row) => [row.judged, row.corrected]), title(same), table(end(same)).filter((entry) => entry[0] === 'ahead'), lines(same).slice(0, 2), same.words.includes('That makes 90.0% for model A and 80.0% for model B. Corrected, A is ahead by 10.0 points.')],
    [[[0.9, 0.9], [0.8, 0.8]], 'as judged A is ahead by 10.0 points; corrected, A is ahead by 10.0 points', [['ahead', 742, 116, RED], ['ahead', 832, 116, GREEN]],
      ['as judged A is ahead by 10.0 points: 90.0% against 80.0%', 'corrected A is ahead by 10.0 points: 90.0% against 80.0%'], true],
    'with a judge that is always right the corrected rate is the judged one, and one model is ahead both ways: both marks stand in its row');
  assert.deepEqual([few.traced.models.map((row) => [row.seen, row.good, row.corrected, row.plain]), title(few), table(end(few)).filter((entry) => entry[0].startsWith('good:')), boxes(end(few)).filter((box) => box[3] === 8), greens(few),
    few.words.includes('of model A, 1 of 1 that passed and 1 of 2 that failed; of model B, 2 of 3 that passed and 0 of 1 that failed.'), lines(few)[2]],
    [[[{ p: 1, f: 2 }, { p: 1, f: 1 }, nine(0.815 + 0.185 / 2), nine(2 / 3)], [{ p: 3, f: 1 }, { p: 2, f: 0 }, nine(0.848 * 2 / 3), 0.5]], 'as judged B is ahead by 3.3 points; corrected, A is ahead by 34.2 points',
      [['good: 1 of 1 passed', 312, 142, DIM], ['good: 1 of 2 failed', 712, 142, DIM], ['good: 2 of 3 passed', 312, 222, DIM], ['good: 0 of 1 failed', 712, 222, DIM]],
      [[80, 134, 7, 8, GREEN], [480, 134, 7, 8, GREEN], [489, 134, 7, 8, TRACK], [80, 214, 7, 8, GREEN], [89, 214, 7, 8, GREEN], [98, 214, 7, 8, TRACK], [480, 214, 7, 8, TRACK]], [[80, 104, 489], [569, 104, 55.5], [80, 184, 339.2]], true,
      'of the checked answers alone 66.7% are good for A and 50.0% for B: each pile has to count for its own share'],
    'with a few checked answers there are a few boxes, the good ones first, and a pile of which none is good has no green part');
  assert.deepEqual([onePile.traced.models.map((row) => [row.judged, row.corrected, row.plain]), title(onePile), table(end(onePile)).filter((entry) => entry[0].startsWith('good:') || entry[0] === 'ahead' || entry[0].endsWith('%')), greens(onePile),
    boxes(end(onePile)).filter((box) => box[4] === RED).map((box) => box[0]), onePile.words.includes('of model A, 2 of 3 that passed; of model B, 1 of 4 that failed.'), onePile.words.includes('For model A: 100.0% of the answers passed, and 2 in 3 of those are good.')],
    [[[1, nine(2 / 3), nine(2 / 3)], [0, 0.25, 0.25]], 'as judged A is ahead by 100.0 points; corrected, A is ahead by 41.7 points',
      [['good: 2 of 3 passed', 312, 142, DIM], ['100.0%', 700, 116, RED], ['ahead', 749, 116, RED], ['66.7%', 790, 116, GREEN], ['ahead', 832, 116, GREEN], ['good: 1 of 4 failed', 712, 222, DIM], ['0.0%', 700, 196, RED], ['25.0%', 790, 196, GREEN]],
      [[80, 104, 400], [80, 184, 150]], [679, 79], true, true],
    'a model of which every answer passed has no failed pile, and one of which none passed has no passed pile: the pile that is not there is not named, and the word ahead stands one character after a rate of six characters');
  assert.deepEqual([oneVerdict.traced.practice.map((row) => [row.shipped, row.answer]), textsAt(end(oneVerdict), 342)[0][0], textsAt(end(oneVerdict), 364)[0][0], oneVerdict.words.includes('Practice variation: the judge has 1 verdict.'),
    twoVerdicts.traced.practice.map((row) => [row.shipped, row.answer]), textsAt(end(twoVerdicts), 342)[0][0], twoVerdicts.words.includes('the judge has 2 verdicts. As shipped, an answer that is neither passed nor failed counts as failed: A is at 60.0% and B at 100.0%.')],
    [[[0.5, 0.5], [0.5, 0.5]], 'practice: 1 verdict of the judge; A: p 10; B: p 5 and f 5', 'practice: as shipped A 50.0% and B 50.0%; with a pile for every verdict A 50.0% and B 50.0%', true, [[0.6, 0.6], [1, 1]],
      'practice: 2 verdicts of the judge; A: p 6 and f 4; B: p 5 and f 5', true],
    'the practice variation has its own counts and checked answers; with two verdicts both versions give one rate');
  for (const given_ of [level, same, few, onePile, oneVerdict, twoVerdicts, wide]) {
    assert.ok(end(given_).written.every((entry) => rightOf(entry) <= W && entry.x >= 0), `every text of every other input is inside the picture: ${title(given_)}`);
    assert.deepEqual(meeting(end(given_)), [], 'no two texts of a line meet');
    for (const beat of given_.line.beats) assert.ok(/^[A-Z0-9]/.test(beat.caption) && beat.caption.endsWith('.'), beat.caption);
    assert.ok(boxes(end(given_)).filter((box) => box[3] === 16).every((box) => box[0] >= 80 && box[0] + box[2] <= 680 + 1e-9), 'no part of a bar is outside it');
  }
  assert.deepEqual([thirds.traced.practice.map((row) => [row.shipped, row.answer]), wide.traced.models.map((row) => row.judged)], [[[0.555555556, 0.555555556], [0.777777778, 0.777777778]], [0.99999, 1]],
    'a rate that has no end in tenths is kept to nine digits: one third and two thirds of a third are 0.555555556, and 99,998 of 99,999 is 0.99999');
  assert.deepEqual([wide.words.includes('A judge model passed 99,998 of 99,999 answers of model alpha-1 and 99,999 of 99,999 of model bravo-2: 100.0% and 100.0%.'), title(wide), textsAt(end(wide), 342)[0][0], Math.round(Math.max(...end(wide).written.map(rightOf))),
    wide.traced.models.map((row) => row.corrected)],
    [true, 'as judged bravo-2 is ahead by 0.0 points; corrected, alpha-1 is ahead by 4.0 points', 'practice: 3 verdicts of the judge; alpha-1: p 99999, f 99999 and u 99999; bravo-2: p 99999, f 99999 and u 99999', Math.round(790 + 7 * 7 + 5 * 6.3 * 1.1), [1, 0.96]],
    'at the edge of the room, with names of seven characters and 99,999 answers, every text is inside the picture: the last one is the word ahead after a corrected rate of six characters, which ends at 874');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['judged', 'ahead', 'checked', 'weighed', 'corrected', 'plain', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.2, 4.4, 4.4, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((sum, beat) => sum + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['A judge model passed 815 of 1,000 answers of model A and 848 of 1,000 of model B: 81.5% and 84.8%.',
    'As judged, B is ahead by 3.3 points. But this is the rate of the judge, and a judge that passes bad answers of one model more easily than of the other has made the comparison for you.',
    'People checked some answers of each pile, and called these good: of model A, 24 of 25 that passed and 6 of 25 that failed; of model B, 21 of 25 that passed and 4 of 25 that failed.',
    'The rule weighs each pile by what people found in it. For model B: 84.8% of the answers passed, and 21 in 25 of those are good; 15.2% failed, and 4 in 25 of those are good.',
    'That makes 82.7% for model A and 73.7% for model B. Corrected, A is ahead by 9.0 points.',
    'The checked answers alone will not do: 60.0% of those of A are good, and 50.0% of those of B. They are not spread over the piles as all answers are, so each pile has to count for its own share.',
    'Practice variation: the judge has 3 verdicts. As shipped, an answer that is neither passed nor failed counts as failed: A is at 78.6% and B at 70.0%. With a pile for every verdict they are at 81.0% and 72.6%.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual(timeline.beats.map((beat) => beat.caption.length > 60), Array(7).fill(true));
  for (const printed of ['model  judged  good of the passed  good of the failed  corrected\n', 'A       81.5%            24 of 25             6 of 25      82.7%\nB       84.8%            21 of 25             4 of 25      73.7%\n',
    'as judged B is ahead by 3.3 points\ncorrected A is ahead by 9.0 points\nOK\n',
    trace.models.map((row) => `${row.model.padEnd(7)}${percent(row.judged).padStart(6)}${`${row.good.p} of ${row.seen.p}`.padStart(20)}${`${row.good.f} of ${row.seen.f}`.padStart(20)}${percent(row.corrected).padStart(11)}\n`).join(''),
    `as judged ${aheadSaid(order(trace, 'judged'), 'judged')}\n`, `corrected ${aheadSaid(order(trace, 'corrected'), 'corrected')}\n`])
    assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, `model   passed failed unsure  corrected\n${trace.practice.map((row) => `${row.model.padEnd(7)}${String(row.counts.p).padStart(7)}${String(row.counts.f).padStart(7)}${String(row.counts.u).padStart(7)}${percent(row.answer).padStart(11)}\n`).join('')
  }corrected A is at ${percent(trace.practice[0].answer)} and B at ${percent(trace.practice[1].answer)}\nOK\n`);
  assert.equal(practiceOutput.split('\n')[3], 'corrected A is at 81.0% and B at 72.6%');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('two bars come with a red mark where the passed pile ends, the judged rates stand beside them, and the model with the higher one is marked as ahead', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.filter((entry) => entry.y < 60).map((entry) => [entry.text, entry.x, entry.y, entry.color]), table(early), boxes(early), early.written.filter((entry) => entry.y > 250 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], HEADS, [], 0], 'at first the heading and three heads are there, and no row');
  assert.deepEqual([[0.35, 0.45, 0.85, 0.95, 1.5].map((seconds) => scene(seconds).rows), table(drawn(0.6)), boxes(drawn(0.6)), [2.15, 2.25].map((seconds) => scene(seconds).judgedRates)],
    [[0, 1, 1, 2, 2], wantedTable({ rows: 1 }), wantedBoxes({ rows: 1 }), [false, true]], 'the rows come one after the other, each with its bar and its mark, and then the judged rates');
  const judged = drawn(endOf('judged'));
  assert.deepEqual([table(judged), boxes(judged), boxes(judged).map((box) => [Math.round(box[0] * 100) / 100, box[1], box[2], box[3], box[4]])],
    [wantedTable({ rows: 2, judgedRates: true }), wantedBoxes({ rows: 2 }), [[80, 104, 600, 16, TRACK], [568, 101, 2, 22, RED], [80, 184, 600, 16, TRACK], [587.8, 181, 2, 22, RED]]],
    'the mark of A stands 489 along its bar and that of B 508.8: the passed pile of B is the longer one');
  const ahead = drawn(endOf('ahead'));
  assert.deepEqual([table(drawn(at('ahead', 0.35))), table(ahead), table(ahead).filter((entry) => entry[0] === 'ahead'), textsAt(drawn(at('ahead', 0.9)), 262), textsAt(ahead, 262), Math.round(drawn(at('ahead', 1.25)).written.find((entry) => entry.y === 262).alpha * 100),
    results(drawn(at('ahead', 2.5))).length, results(drawn(at('ahead', 2.85))).map((entry) => [entry.text, entry.x, entry.y, entry.color, Math.round(entry.alpha * 100)]), results(ahead).map((entry) => entry.alpha), textsAt(ahead, 280)],
    [wantedTable({ rows: 2, judgedRates: true }), wantedTable({ rows: 2, judgedRates: true, judgedAhead: true }), [['ahead', 742, 196, RED]], [], [[WHY, 28, RED]], 50, 0, [[SHIPPED_LINE, 28, 386, RED, 50]], [1], []],
    'the word ahead stands after the judged rate of B, in red, and a line gives the two rates');
  assert.deepEqual([28 + 7 * 6.3 * 1.1 < 80, 28 + 8 * 6.3 * 1.1 < 80, 80 + 65 * 6.3 * 1.1 < 700, 700 + 6 * 6.3 * 1.1 < 742, 700 + 7 * 7 + 5 * 6.3 * 1.1 < 790, 790 + 7 * 7 + 5 * 6.3 * 1.1 < W, 312 + 21 * 6.3 * 1.1 < 480, 712 + 21 * 6.3 * 1.1 < W, 80 + 25 * 9 < 312, 480 + 25 * 9 < 712, 104 + 80 + 38 < 262 - 8,
    298 + 3 < 342 - 8, 80 + 600 * 0.815 - 1, 104 - 3 + 22 < 104 + 30],
    [true, false, true, true, true, true, true, true, true, true, true, true, 568, true], 'a name of seven characters ends before the bar, and one of eight would not; the word ahead before the next column also after a rate of six characters, and what the boxes say before the next boxes; a mark ends above the boxes of its row');
});

test('the checked answers come as boxes under each pile, the green grows in each pile as far as its good share, and the corrected rates put the other model ahead', () => {
  const some = drawn(at('checked', 1.43));
  assert.deepEqual([scene(at('checked', 1.43)).cells, boxes(some), [0.35, 0.45, 1.43, 2.3, 2.45].map((seconds) => scene(at('checked', seconds)).cells), [2.75, 2.85].map((seconds) => scene(at('checked', seconds)).cellsSaid), table(some)],
    [13, wantedBoxes({ rows: 2, cells: 13 }), [0, 1, 13, 24, 25], [false, true], wantedTable({ rows: 2, judgedRates: true, judgedAhead: true })], 'the boxes of both piles come one after another, thirteen of each after a second');
  const checked = drawn(endOf('checked'));
  assert.deepEqual([table(checked), boxes(checked), boxes(checked).filter((box) => box[1] === 134).map((box) => box[4]).join(' ') === [...Array(24).fill(GREEN), TRACK, ...Array(6).fill(GREEN), ...Array(19).fill(TRACK)].join(' '),
    boxes(checked).filter((box) => box[1] === 214 && box[4] === GREEN).length, boxes(checked).filter((box) => box[1] === 214 && box[0] >= 480)[0], table(checked).filter((entry) => entry[2] === 142)],
    [wantedTable({ rows: 2, judgedRates: true, judgedAhead: true, cellsSaid: true }), wantedBoxes({ rows: 2, cells: 25 }), true, 25, [480, 214, 7, 8, GREEN], [['good: 24 of 25 passed', 312, 142, DIM], ['good: 6 of 25 failed', 712, 142, DIM]]],
    'of the passed pile of A 24 boxes are green and one is grey; of its failed pile 6 are green; and of B 21 and 4, which is 25 green boxes in its row');
  const growing = drawn(at('weighed', 1.23));
  const full = { rows: 2, judgedRates: true, judgedAhead: true, cells: 25, cellsSaid: true };
  assert.deepEqual([boxes(growing), boxes(growing).filter((box) => box[3] === 16 && box[4] === GREEN).map((box) => [Math.round(box[0] * 100) / 100, Math.round(box[2] * 100) / 100]), [0.35, 0.45, 1.23, 1.95, 2.05].map((seconds) => Math.round(scene(at('weighed', seconds)).grown * 1000) / 1000),
    boxes(drawn(at('weighed', 0.35)))],
    [wantedBoxes({ ...full, grown: scene(at('weighed', 1.23)).grown }), [[80, 243.52], [569, 13.82], [80, 221.71], [588.8, 7.57]], [0, 0.031, 0.519, 0.969, 1], wantedBoxes(full)], 'the green grows in both piles of both bars together');
  const weighed = drawn(endOf('weighed'));
  assert.deepEqual([boxes(weighed), boxes(weighed).filter((box) => box[3] === 16 && box[4] === GREEN).map((box) => Math.round(box[2] * 100) / 100), Math.round((469.44 + 26.64) / 6 * 100) / 100, Math.round((427.392 + 14.592) / 6 * 1000) / 1000],
    [wantedBoxes({ ...full, grown: 1 }), [469.44, 26.64, 427.39, 14.59], 82.68, 73.664], 'the green of A is 469.44 and 26.64 long, which is 82.68 in 100 of its bar, and that of B 427.39 and 14.59, which is 73.664 in 100');
  const fixed = drawn(endOf('corrected'));
  const done = { ...full, grown: 1, fixedRates: true, fixedAhead: true };
  assert.deepEqual([table(drawn(at('corrected', 0.35))), table(drawn(at('corrected', 0.45))), table(drawn(at('corrected', 0.95))), table(fixed), table(fixed).filter((entry) => entry[3] === GREEN), textsAt(drawn(at('corrected', 1.5)), 280), textsAt(fixed, 280),
    Math.round(drawn(at('corrected', 1.85)).written.find((entry) => entry.y === 280).alpha * 100), results(drawn(at('corrected', 2.7))).length, Math.round(results(drawn(at('corrected', 3.05)))[1].alpha * 100), results(fixed).map((entry) => [entry.text, entry.x, entry.y, entry.color]),
    fixed.written.filter((entry) => entry.color === AMBER).length, textsAt(fixed, 298)],
    [wantedTable(full), wantedTable({ ...full, fixedRates: true }), wantedTable({ ...full, fixedRates: true }), wantedTable(done), [['corrected', 790, 86, GREEN], ['82.7%', 790, 116, GREEN], ['ahead', 832, 116, GREEN], ['73.7%', 790, 196, GREEN]], [], [[FIXED_WHY, 28, GREEN]], 50, 1, 50,
      [[SHIPPED_LINE, 28, 386, RED], [RULE_LINE, 28, 404, GREEN]], 0, []], 'the corrected rates stand in green beside the judged ones, and the word ahead now stands in the row of A');
  const plain = drawn(endOf('plain'));
  assert.deepEqual([textsAt(drawn(at('plain', 0.5)), 298), textsAt(plain, 298), Math.round(drawn(at('plain', 0.85)).written.find((entry) => entry.y === 298).alpha * 100), table(plain), boxes(plain).length],
    [[], [[PLAIN, 28, DIM]], 50, wantedTable(done), 2 * (1 + 2 + 1 + 50)], 'a line in grey says what the checked answers alone would give: 60.0% and 50.0%');
});

test('the practice variation has two lines in amber, with the counts of the three verdicts and the rates of both versions, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100)],
    [[[PRACTICE, 28, 342], [PRACTICE_RATES, 28, 364]], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50], 'with the unsure answers taken for failed ones A is at 78.6% and B at 70.0%, and with a pile of their own at 81.0% and 72.6%');
});

test('the steps come in order: the judged rates, who is ahead, the checked answers, the green in each pile, the corrected rates, the checked answers alone, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok(Number.isInteger(now.rows) && now.rows >= 0 && now.rows <= 2 && Number.isInteger(now.cells) && now.cells >= 0 && now.cells <= 25 && [now.judgedRates, now.judgedAhead, now.cellsSaid, now.fixedRates, now.fixedAhead].every((value) => value === true || value === false), where_);
    assert.ok([now.judgedWhy, now.shippedLine, now.grown, now.fixedWhy, now.ruleLine, now.plain, now.practice, now.practiceLine].every((value) => value >= 0 && value <= 1), where_);
    if (now.judgedRates) assert.equal(now.rows, 2, where_);
    if (now.judgedAhead) assert.equal(now.judgedRates, true, where_);
    if (now.judgedWhy > 0) assert.equal(now.judgedAhead, true, where_);
    if (now.shippedLine > 0) assert.equal(now.judgedWhy, 1, where_);
    if (now.cells > 0) assert.equal(now.shippedLine, 1, where_);
    if (now.cellsSaid) assert.equal(now.cells, 25, where_);
    if (now.grown > 0) assert.equal(now.cellsSaid, true, where_);
    if (now.fixedRates) assert.equal(now.grown, 1, where_);
    if (now.fixedAhead) assert.equal(now.fixedRates, true, where_);
    if (now.fixedWhy > 0) assert.equal(now.fixedAhead, true, where_);
    if (now.ruleLine > 0) assert.equal(now.fixedWhy, 1, where_);
    if (now.plain > 0) assert.equal(now.ruleLine, 1, where_);
    if (now.practice > 0) assert.equal(now.plain, 1, where_);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['judged', 0.4, 'rows'], ['judged', 2.2, 'judgedRates'], ['ahead', 0.4, 'judgedAhead'], ['ahead', 1.0, 'judgedWhy'], ['ahead', 2.6, 'shippedLine'], ['checked', 0.4, 'cells'], ['checked', 2.8, 'cellsSaid'], ['weighed', 0.4, 'grown'],
    ['corrected', 0.4, 'fixedRates'], ['corrected', 1.0, 'fixedAhead'], ['corrected', 1.6, 'fixedWhy'], ['corrected', 2.8, 'ruleLine'], ['plain', 0.6, 'plain'], ['practice', 0.4, 'practice'], ['practice', 2.6, 'practiceLine']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.05))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[0.85, 0.95].map((seconds) => scene(seconds).rows), [1.43, 2.3, 2.45].map((seconds) => scene(at('checked', seconds)).cells), [1.23, 1.95, 2.05].map((seconds) => Math.round(scene(at('weighed', seconds)).grown * 1000))],
    [[1, 2], [13, 24, 25], [519, 969, 1000]], 'the second row comes half a second after the first, the last of 25 boxes 1.92 seconds after the first, and the green is full 1.6 seconds after it began to grow');
  // At every moment the picture agrees with itself: the rows, the boxes, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([textsAt(picture, 262).length, textsAt(picture, 280).length, textsAt(picture, 298).length, picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).length, results(picture).map((entry) => entry.y)],
      [now.judgedWhy > 0 ? 1 : 0, now.fixedWhy > 0 ? 1 : 0, now.plain > 0 ? 1 : 0, now.practice > 0 ? 2 : 0, [...(now.shippedLine > 0 ? [386] : []), ...(now.ruleLine > 0 ? [404] : []), ...(now.practiceLine > 0 ? [422] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.y < 250).every((entry) => entry.alpha === 1) && picture.rects.every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the two bars with their green parts and marks, the checked answers, the rates of both kinds, the three lines, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'judged', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.rows, now.judgedRates, now.judgedAhead, now.judgedWhy, now.shippedLine, now.cells, now.cellsSaid, now.grown, now.fixedRates, now.fixedAhead, now.fixedWhy, now.ruleLine, now.plain, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [2, true, true, 1, 1, 25, true, 1, true, true, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const saidAll = written.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, ...HEADS.map((head) => head[0]), 'corrected', 'A', 'B', '81.5%', '84.8%', '82.7%', '73.7%', 'ahead', 'good: 24 of 25 passed', 'good: 6 of 25 failed', 'good: 21 of 25 passed', 'good: 4 of 25 failed', WHY, FIXED_WHY, PLAIN, PRACTICE, PRACTICE_RATES,
    SHIPPED_LINE, RULE_LINE, PRACTICE_LINE, 'as shipped: the judged rate', 'the rule: good answers, by what people checked', 'practice']) assert.ok(saidAll.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it, four heads, five texts for each of two models, the word ahead twice, three lines, two of the practice variation, three results, and three labels of the key. Every box: for each model a bar, two green
  // parts, a mark and fifty checked answers, and the three of the key.
  assert.deepEqual([last.written.length, 2 + 4 + 10 + 2 + 3 + 2 + 3 + 3, last.rects.length, 2 * (1 + 2 + 1 + 50) + 3], [29, 29, 111, 111]);
  const full = { rows: 2, judgedRates: true, judgedAhead: true, cells: 25, cellsSaid: true, grown: 1, fixedRates: true, fixedAhead: true };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 262), textsAt(last, 280), textsAt(last, 298), textsAt(last, 342), textsAt(last, 364)],
    [wantedTable(full), wantedBoxes(full), [[WHY, 28, RED]], [[FIXED_WHY, 28, GREEN]], [[PLAIN, 28, DIM]], [[PRACTICE, 28, AMBER]], [[PRACTICE_RATES, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped: the judged rate', 55, DIM], ['the rule: good answers, by what people checked', 355, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 46 * 6.3 * 1.1 < 778, 55 + 27 * 6.3 * 1.1 < 330,
    last.written.every((entry) => entry.align === 'left')], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, resting(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ------------------------------------------------------------------ motion
// Progress, worked out here: a part that comes `from` seconds into the step of `kind` and lasts `long` seconds has not come before that step, has come all
// the way after it, and in it has come this far; a progress within a billionth of its start or of its end is that start or that end. A part comes in 0.4
// seconds, DROP px into its place as it fades in; a ring closes from 6 px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
const when = (kind, seconds) => beatOf(kind).start + seconds;
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const progressOf = (line, t, kind, from, long) => {
  const now = stepAt(line, t), of = line.beats.findIndex((beat) => beat.kind === kind);
  return now === of ? snapped(Math.max(0, Math.min(1, ((t - line.beats[of].start) - from) / long))) : (now > of ? 1 : 0);
};
const ringAt = (line, t, kind, start, [x, y, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, t) !== of) return [];
  const local = t - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = 6 * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, y - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
// The picture in motion at t, worked out here from the picture at rest at t. The k-th of the two rows comes in 0.4 seconds from 0.4 + 0.5 k seconds into the
// first step, the moment at which the picture at rest takes it in: its bar grows from its left and its red mark from its middle, with the ease of the row, as
// its name fades and rises in. The k-th checked answer of every pile fades and rises in, in 0.4 seconds from 0.4 + 2.0 k / 25 seconds into its step, and the
// green grows with the ease of its growth, 0.4 to 2.0 seconds into its step. The texts that the picture at rest draws whole fade and rise in as they come: the
// judged rates 2.2 seconds into the first step, the red word ahead 0.4 seconds into the next, what people found 2.8 seconds into the step of the checked
// answers, the corrected rates with their head 0.4 seconds into their step, and the green word ahead 1.0 seconds into it; and every line that fades in rises
// DROP px into its place as it does. The rings close on the judged rate and the word ahead of the model that is ahead as judged once that word has come, on
// the checked answers that the judge passed and people call bad as what people found comes, and on the corrected rate and the word ahead of the model that is
// ahead corrected once that word has come. A rate and its word ahead take seven px a character, with a character between them, and a ring stands 3 px before
// the rate, 1 px under the top of the bar, and 15 high; a ring on checked answers stands 2 px around their boxes.
function inMotion(c, t) {
  const come = (kind, from, long) => progressOf(c.line, t, kind, from, long), still = drawn(t, c.of), rise = (p) => DROP * (1 - ease(p));
  const { models } = c.trace, rowOf = (y) => (y - 104) / 80, row = (r) => come('judged', 0.4 + 0.5 * r, 0.4);
  const firstBy = (rate) => (models[0][rate] === models[1][rate] ? -1 : (models[0][rate] > models[1][rate] ? 0 : 1));
  const texts = [];
  for (const entry of still.written.filter((one) => one.y > 60 && one.y < 440)) {
    let { alpha, y } = entry, part = null;
    if (entry.y === 86 && entry.text === 'corrected') part = come('corrected', 0.4, 0.4);
    else if (entry.y === Y(0) + 12 || entry.y === Y(1) + 12) {
      if (entry.x === 28) part = row(rowOf(entry.y - 12));
      else if (entry.x === 700) part = come('judged', 2.2, 0.4);
      else if (entry.x === 790) part = come('corrected', 0.4, 0.4);
      else part = entry.color === RED ? come('ahead', 0.4, 0.4) : come('corrected', 1.0, 0.4);
    } else if (entry.y === Y(0) + 38 || entry.y === Y(1) + 38) part = come('checked', 2.8, 0.4);
    if (part !== null) alpha = part;
    y += rise(alpha);
    if (alpha > 0) texts.push([entry.text, entry.x, y, entry.color, alpha]);
  }
  const grown = come('weighed', 0.4, 1.6);
  const rects = still.rects.filter((rect) => rect.y < 430).map((rect) => {
    let { y, w, h, alpha } = rect;
    if (rect.w === 600) w = 600 * ease(row(rowOf(rect.y)));
    else if (rect.w === 2) { const e = ease(row(rowOf(rect.y + 3))); y = rect.y + 22 * (1 - e) / 2; h = 22 * e; }
    else if (rect.w === 7) { const p = come('checked', 0.4 + 2.0 * (rect.x < 480 ? (rect.x - 80) / 9 : (rect.x - 480) / 9) / 25, 0.4); alpha = p; y = rect.y + rise(p); }
    else if (rect.color === GREEN) {
      const one = models[rowOf(rect.y)], edge = 600 * one.judged;
      w = (rect.x === 80 ? edge * one.good.p / one.seen.p : (600 - edge) * one.good.f / one.seen.f) * ease(grown);
    }
    return [rect.x, y, w, h, rect.color, alpha];
  });
  const rings = [], judgedFirst = firstBy('judged'), fixedFirst = firstBy('corrected');
  if (judgedFirst >= 0) rings.push(...ringAt(c.line, t, 'ahead', 0.8, [697, Y(judgedFirst) + 1, 7 * (PCT(models[judgedFirst].judged).length + 6) + 6, 15], RED));
  models.forEach((one, r) => one.good.p < one.seen.p && rings.push(...ringAt(c.line, t, 'checked', 2.8, [80 + 9 * one.good.p - 2, Y(r) + 28, 9 * (one.seen.p - one.good.p) + 2, 12], RED)));
  if (fixedFirst >= 0) rings.push(...ringAt(c.line, t, 'corrected', 1.4, [787, Y(fixedFirst) + 1, 7 * (PCT(models[fixedFirst].corrected).length + 6) + 6, 15], GREEN));
  return [texts, rects, rings].map((list) => list.map((entry) => entry.map(four)));
}
// What the figure draws in motion at t, in the same form; and parts of it.
const seen = (c, t) => {
  const out = moving(t, c.of);
  return [out.written.filter((entry) => entry.y > 60 && entry.y < 440).map((entry) => [entry.text, entry.x, entry.y, entry.color, entry.alpha]), out.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, rect.alpha]),
    out.strokes.map((ring) => [ring.x, ring.y, ring.w, ring.h, ring.color, ring.alpha, ring.width])].map((list) => list.map((entry) => entry.map(four)));
};
const sayAt = (picture, text) => picture.written.filter((entry) => entry.text === text).map((entry) => [entry.x, entry.y, entry.color, entry.alpha].map(four));
const ringsOf = (picture) => picture.strokes.map((ring) => [ring.x, ring.y, ring.w, ring.h, ring.color, ring.alpha, ring.width].map(four));
const shapesOf = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, rect.alpha].map(four));
const cellsAt = (picture, xs) => picture.rects.filter((rect) => rect.w === 7 && xs.includes(rect.x)).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, rect.alpha].map(four));
const greensOf = (picture) => picture.rects.filter((rect) => rect.h === 16 && rect.color === GREEN && rect.y < 430).map((rect) => [rect.x, rect.y, rect.w].map(four));
// The lesson, and four other runs: model A ahead both ways with every answer passed, so that both rings on a rate close on the first row and its judged rate
// has six characters; two models level both ways, so that no
// word ahead and no ring on a rate is drawn; a model A whose passed answers people call good, all of them, so that no ring closes on its checked answers;
// and ten checked answers of each passed pile, so that the passed piles have ten boxes and B is ahead both ways.
const otherRun = (changes) => { const given = { ...data, ...changes }, traced = buildTrace(given), line = buildTimeline(traced); return { given, trace: traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const LESSON = { given: data, trace, line: timeline, of: scene };
const RUNS = { 'model A ahead both ways, with every answer passed': otherRun({ judged: { A: [1000, 1000], B: [800, 1000] } }), 'two models level both ways': otherRun({ judged: { A: [800, 1000], B: [800, 1000] }, checked: { A: data.checked.A, B: data.checked.A } }),
  'passed answers of A all good': otherRun({ checked: { A: { pg: 25, fg: 6, fb: 19 }, B: data.checked.B } }), 'ten checked answers that passed': otherRun({ checked: { A: { pg: 7, pb: 3, fg: 6, fb: 19 }, B: { pg: 9, pb: 1, fg: 4, fb: 21 } } }) };

test('in motion each row grows from its left as its name rises in, its red mark grows from its middle, and the judged rates rise in', () => {
  const first = moving(0.6), second = moving(1.1), rates = moving(2.4);
  assert.deepEqual([shapesOf(first), sayAt(first, 'A'), shapesOf(moving(0.85)).length, shapesOf(second), sayAt(second, 'B'), sayAt(rates, '81.5%'), sayAt(rates, '84.8%')],
    [[[80, 104, 300, 16, TRACK, 1], [568, 106.5, 2, 11, RED, 1]], [[28, 120, INK, 0.5]], 2, [[80, 104, 600, 16, TRACK, 1], [568, 101, 2, 22, RED, 1], [80, 184, 300, 16, TRACK, 1], [587.8, 186.5, 2, 11, RED, 1]], [[28, 200, INK, 0.5]],
      [[700, 120, RED, 0.5]], [[700, 200, RED, 0.5]]]);
});

test('in motion the word ahead rises in beside the judged rate of B, a red ring closes on them once it has come, and the two lines rise in', () => {
  const ahead = moving(when('ahead', 0.6));
  assert.deepEqual([sayAt(ahead, 'ahead'), ringsOf(moving(when('ahead', 0.75))), ringsOf(moving(when('ahead', 0.95))), ringsOf(moving(when('ahead', 1.25))), ringsOf(moving(when('ahead', 1.6))), sayAt(moving(when('ahead', 1.25)), WHY),
    sayAt(moving(when('ahead', 2.85)), SHIPPED_LINE)],
    [[[742, 200, RED, 0.5]], [], [[694, 182, 89, 21, RED, 1, 1.5]], [[697, 185, 83, 15, RED, 0.75, 1.5]], [], [[28, 266, RED, 0.5]], [[28, 390, RED, 0.5]]]);
});

test('in motion each checked answer rises in after the one before it, red rings close on the checked answers that the judge passed and people call bad, and what people found rises in', () => {
  assert.deepEqual([cellsAt(moving(when('checked', 1.0)), [125, 143, 152, 525]), ringsOf(moving(when('checked', 2.75))), ringsOf(moving(when('checked', 2.95))), sayAt(moving(when('checked', 3.0)), 'good: 24 of 25 passed')],
    [[[125, 138, 7, 8, GREEN, 0.5], [143, 141.968, 7, 8, GREEN, 0.1], [525, 138, 7, 8, GREEN, 0.5], [125, 218, 7, 8, GREEN, 0.5], [143, 221.968, 7, 8, GREEN, 0.1], [525, 218, 7, 8, TRACK, 0.5]], [],
      [[291, 129, 17, 18, RED, 1, 1.5], [264, 209, 44, 18, RED, 1, 1.5]], [[312, 146, DIM, 0.5]]]);
});

test('in motion the green of each pile grows eased', () => {
  assert.deepEqual([greensOf(moving(when('weighed', 0.8))), greensOf(moving(when('weighed', 1.6))).map((green) => green[2])],
    [[[80, 104, 29.34], [569, 104, 1.665], [80, 184, 26.712], [588.8, 184, 0.912]], [440.1, 24.975, 400.68, 13.68]]);
});

test('in motion the corrected rates rise in with their head, the green word ahead rises in beside the rate of A, a green ring closes on them once it has come, and the lines rise in', () => {
  const rates = moving(when('corrected', 0.6));
  assert.deepEqual([sayAt(rates, 'corrected'), sayAt(rates, '82.7%'), sayAt(rates, '73.7%'), sayAt(moving(when('corrected', 1.2)), 'ahead'), ringsOf(moving(when('corrected', 1.35))), ringsOf(moving(when('corrected', 1.55))),
    sayAt(moving(when('corrected', 1.85)), FIXED_WHY), sayAt(moving(when('corrected', 3.05)), RULE_LINE), sayAt(moving(when('plain', 0.85)), PLAIN), sayAt(moving(when('practice', 0.65)), PRACTICE), sayAt(moving(when('practice', 0.65)), PRACTICE_RATES),
    sayAt(moving(when('practice', 2.85)), PRACTICE_LINE)],
    [[[790, 90, GREEN, 0.5]], [[790, 120, GREEN, 0.5]], [[790, 200, GREEN, 0.5]], [[832, 120, GREEN, 0.5], [742, 196, RED, 1]], [], [[784, 102, 89, 21, GREEN, 1, 1.5]], [[28, 284, GREEN, 0.5]], [[28, 408, GREEN, 0.5]], [[28, 302, DIM, 0.5]],
      [[28, 346, AMBER, 0.5]], [[28, 368, AMBER, 0.5]], [[28, 426, AMBER, 0.5]]]);
});

test('in motion every text, bar, mark, checked answer, green part, and ring is where it is worked out here, every 0.02 s of the lesson and every 0.05 s of four other runs', () => {
  const lead = (c, rate) => (c.trace.models[0][rate] === c.trace.models[1][rate] ? -1 : (c.trace.models[0][rate] > c.trace.models[1][rate] ? 0 : 1));
  assert.deepEqual(Object.values(RUNS).map((c) => [lead(c, 'judged'), lead(c, 'corrected'), c.trace.models.filter((one) => one.good.p < one.seen.p).length, c.trace.models[0].seen.p]), [[0, 0, 2, 25], [-1, -1, 2, 25], [1, 0, 1, 25], [1, 1, 2, 10]]);
  let samples = 0, ringed = 0, changing = 0;
  for (const [name, c, every] of [['the lesson', LESSON, 0.02], ...Object.entries(RUNS).map(([name_, run]) => [name_, run, 0.05])]) {
    for (let i = 0; i * every <= c.line.duration + 1e-9; i += 1) {
      const t = Math.min(i * every, c.line.duration), wanted = inMotion(c, t), still = drawn(t, c.of);
      assert.deepEqual(seen(c, t), wanted, `${name} at ${t}`);
      samples += 1;
      ringed += wanted[2].length > 0 ? 1 : 0;
      changing += JSON.stringify(wanted[1]) !== JSON.stringify(shapesOf(still)) ? 1 : 0;
    }
  }
  assert.deepEqual([samples, ringed > 200, changing > 400], [1501 + 4 * 601, true, true], `${samples} moments, ${ringed} with a ring, and ${changing} with a bar, a mark, a checked answer or a green part in motion`);
});

test('every step starts and ends on the picture at rest, for the lesson and for the other runs; and at rest every row, checked answer, and text stands whole as it comes, the green grows at an even pace, and no ring is drawn', () => {
  for (const c of [LESSON, ...Object.values(RUNS)]) {
    for (const t of [...c.line.beats.flatMap((beat) => [beat.start, beat.start + beat.duration - 0.001]), c.line.duration]) {
      const now = moving(t, c.of), still = drawn(t, c.of);
      assert.deepEqual([now.written, now.rects, now.strokes], [still.written, still.rects, []], `at ${t}`);
    }
  }
  for (let i = 0; i * 0.05 <= timeline.duration; i += 1) assert.equal(drawn(i * 0.05).calls.has('rect'), false, `at ${i * 0.05}`);
  const rowAt = drawn(0.6), cellAt = drawn(when('checked', 1.0));
  assert.deepEqual([shapesOf(rowAt), sayAt(rowAt, 'A'), sayAt(drawn(2.4), '81.5%'), sayAt(drawn(when('ahead', 0.6)), 'ahead'), cellsAt(cellAt, [125, 143, 152, 525]), sayAt(drawn(when('checked', 3.0)), 'good: 24 of 25 passed'), greensOf(drawn(when('weighed', 0.8))),
    sayAt(drawn(when('corrected', 0.6)), 'corrected'), sayAt(drawn(when('corrected', 1.2)), 'ahead')],
    [[[80, 104, 600, 16, TRACK, 1], [568, 101, 2, 22, RED, 1]], [[28, 116, INK, 1]], [[700, 116, RED, 1]], [[742, 196, RED, 1]],
      [[125, 134, 7, 8, GREEN, 1], [143, 134, 7, 8, GREEN, 1], [525, 134, 7, 8, GREEN, 1], [125, 214, 7, 8, GREEN, 1], [143, 214, 7, 8, GREEN, 1], [525, 214, 7, 8, TRACK, 1]], [[312, 142, DIM, 1]],
      [[80, 104, 117.36], [569, 104, 6.66], [80, 184, 106.848], [588.8, 184, 3.648]], [[790, 86, GREEN, 1]], [[832, 116, GREEN, 1], [742, 196, RED, 1]]]);
});
