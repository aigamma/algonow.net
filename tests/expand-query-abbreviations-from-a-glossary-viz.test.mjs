// The lesson animation must replay the real searches: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, words, once, expand, holds, score, search,
  X_QUERY, X_ADDED, X_TYPED, X_RULE, CHIP, X_POINTS, EXAMPLE_TOP, rowY, W, H } from '../scenarios/expand-query-abbreviations-from-a-glossary/visuals/queryGlossaryModel.js';

const at = (relative) => new URL(`../scenarios/expand-query-abbreviations-from-a-glossary/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('queries.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const { pages: PAGES, glossary: GLOSSARY, queries: QUERIES, practiceGlossary: EVERY, added: ADDED } = data;
const TEXTS = Object.fromEntries(PAGES);
const ADDS = { sso: 'single sign on', '2fa portal': 'two factor authentication', 'wfh days': 'work from home', 'pto balance': 'paid time off', 'pto rules': 'paid time off', wfh: 'work from home', '2fa': 'two factor authentication', laptop: null };
const TYPED = { sso: [], '2fa portal': [['p04', 1]], 'wfh days': [['p05', 1]], 'pto balance': [['p01', 2]], 'pto rules': [['p01', 1], ['p02', 1]], wfh: [], '2fa': [], laptop: [['p06', 1]] };
const WITH = { sso: [['p03', 0.5]], '2fa portal': [['p04', 1.5]], 'wfh days': [['p05', 1.5]], 'pto balance': [['p01', 2], ['p02', 0.5]], 'pto rules': [['p02', 1.5], ['p01', 1]],
  wfh: [['p05', 0.5]], '2fa': [['p04', 0.5]], laptop: [['p06', 1]] };
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const show = ([page, points]) => `${page} ${points.toFixed(1)}`;
// A search written another way: a phrase is found by sliding along the words of a page, and the best page is taken again and again.
const clean = (text) => text.toLowerCase().split(' ').map((word) => word.replace(/^[.,:;?!()]+|[.,:;?!()]+$/g, '')).filter((word) => word !== '');
function searchAnotherWay(query, longForms) {
  const typed = [...new Set(clean(query))];
  const phrases = [...new Set(typed.flatMap((word) => longForms(word)))];
  const left = new Map();
  for (const [page, text] of PAGES) {
    const pageWords = clean(text);
    const hasPhrase = (phrase) => { const parts = phrase.split(' '); return pageWords.some((word, start) => parts.every((part, offset) => pageWords[start + offset] === part)); };
    const total = typed.filter((word) => pageWords.includes(word)).length + ADDED * phrases.filter(hasPhrase).length;
    if (total > 0) left.set(page, total);
  }
  const out = [];
  while (left.size > 0) {
    const best = Math.max(...left.values());
    const page = [...left.keys()].filter((key) => left.get(key) === best).sort()[0];
    out.push([page, best]);
    left.delete(page);
  }
  return out;
}
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// What one column shows for one row: the color and the text of its box, the text beside the box, or the word nothing with its color.
function columnAt(picture, x, place) {
  const box = picture.rects.find((rect) => rect.w === CHIP && rect.h === 18 && near(rect.x, x) && near(rect.y, rowY(place) + 3));
  const nothing = picture.written.find((entry) => entry.text === 'nothing' && near(entry.x, x) && near(entry.y, rowY(place) + 15));
  if (!box) return nothing ? ['nothing', nothing.color] : null;
  const inBox = picture.written.find((entry) => near(entry.x, x + CHIP / 2) && near(entry.y, rowY(place) + 16));
  const rest = picture.written.find((entry) => near(entry.x, x + CHIP + 8) && near(entry.y, rowY(place) + 15));
  return [box.color, inBox.text, inBox.color, rest ? rest.text : '', nothing ? 'and nothing' : ''];
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  for (const [query] of QUERIES.concat([['pto'], ['PTO, rules?'], ['pto pto rules'], ['the'], ['']])) {
    assert.deepEqual(search(query, PAGES, {}, ADDED), searchAnotherWay(query, () => []), `${query} as typed`);
    assert.deepEqual(search(query, PAGES, GLOSSARY, ADDED), searchAnotherWay(query, (word) => (GLOSSARY[word] ? [GLOSSARY[word]] : [])), `${query} with the glossary`);
    assert.deepEqual(search(query, PAGES, EVERY, ADDED), searchAnotherWay(query, (word) => EVERY[word] || []), `${query} with every long form`);
  }
  for (const [query] of QUERIES) {
    assert.deepEqual(search(query, PAGES, {}, ADDED), TYPED[query], query);
    assert.deepEqual(search(query, PAGES, GLOSSARY, ADDED), WITH[query], query);
  }
  assert.deepEqual([words('The rules for paid time off: ask your manager.'), words('(see the PTO rules)'), words('... !'), words('')], [['the', 'rules', 'for', 'paid', 'time', 'off', 'ask', 'your', 'manager'], ['see', 'the', 'pto', 'rules'], [], []]);
  assert.deepEqual([once(['b', 'a', 'b', 'c', 'a']), expand(['wfh', 'pto', 'wfh'], GLOSSARY), expand(['laptop'], GLOSSARY), expand(['wfh', 'pto'], EVERY), expand(['constructor', 'tostring'], GLOSSARY)],
    [['b', 'a', 'c'], ['work from home', 'paid time off'], [], ['work from home', 'remote work', 'paid time off', 'annual leave'], []]);
  const page = words('Single sign on is set up by the help desk.');
  assert.deepEqual([holds(page, 'single sign on'), holds(page, 'sign on'), holds(page, 'sign single on'), holds(page, 'single on'), holds(page, 'sign o'), holds(page, 'ingle sign on'), holds([], 'sign on')], [true, true, false, false, false, false, false]);
  assert.deepEqual([score(['pto', 'rules'], ['paid time off'], words(TEXTS.p02), ADDED), score(['the'], [], words('the the the'), ADDED), score([], [], words(TEXTS.p02), ADDED)], [1.5, 1, 0]);
  assert.deepEqual(search('the', [...PAGES].reverse(), GLOSSARY, ADDED), search('the', PAGES, GLOSSARY, ADDED), 'whatever order the pages are handed in');
  assert.deepEqual([PAGES.length, QUERIES.length, Object.keys(GLOSSARY).length, PAGES[0][0]], [10, 8, 4, 'p01'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'glossary', 'shipped', 'rule', 'score', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['8 queries, as staff typed them. 7 of them hold an abbreviation', 'its long form is added to the query: 7 of the 8 queries get one',
    'As typed: 3 queries find nothing, and 1 finds another page first. 4 of 8 have their page first',
    'has to stand in the page as a phrase, and it counts 0.5. 8 of 8 queries have their page first',
    'For pto rules: p01 holds pto, 1.0. p02 holds rules and the phrase paid time off: 1.5, so it stands first',
    'Pages found for the 8 queries: 6 as typed, 10 with the glossary', 'With all 6 of them, the 8 queries find 14 pages']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['10 pages, 4 abbreviations in the glossary, 8 queries', 'sso          single sign on             nothing             p03 0.5',
    'pto rules    paid time off              p01 1.0, p02 1.0    p02 1.5, p01 1.0', 'laptop       nothing                    p06 1.0             p06 1.0',
    'as typed:           4 of 8 queries have their page first', 'with the glossary:  8 of 8 queries have their page first', 'pages found for the 8 queries: 6 as typed, 10 with the glossary',
    'what was typed stands before what was added, for the query pto: p01 1.0, p02 0.5']) assert.ok(output.includes(printed), printed);
  for (const printed of ['10 pages, 4 abbreviations with 6 long forms in the glossary, 8 queries', 'pto rules    p02 1.5, p01 1.0, p09 0.5', 'wfh          p05 0.5, p10 0.5', 'pages found for the 8 queries: 14',
    'queries that have their page first: 8 of 8']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('every query stands in a row with the long form that the glossary adds', () => {
  const end = drawn(timeline.duration);
  QUERIES.forEach(([query], place) => {
    assert.ok(end.written.some((entry) => entry.text === query && near(entry.x, X_QUERY) && near(entry.y, rowY(place) + 15) && entry.color === INK), `${query}: as it was typed`);
    const added = end.written.filter((entry) => near(entry.x, X_ADDED) && near(entry.y, rowY(place) + 15));
    assert.deepEqual(added.map((entry) => entry.text), [ADDS[query] === null ? 'nothing to add' : `+ ${ADDS[query]}`], `${query}: what is added`);
  });
  assert.equal(end.written.filter((entry) => near(entry.x, X_ADDED) && entry.text.startsWith('+ ')).length, 7, 'seven queries hold an abbreviation');
  const early = drawn(endOf('intro'));
  assert.equal(early.written.filter((entry) => near(entry.x, X_ADDED)).length, 0, 'at first there are only the queries');
  assert.equal(early.rects.filter((rect) => rect.w === CHIP).length, 0);
});

test('the first page of each list is in a box: green when it answers the query, red when it is another, and an empty list reads nothing', () => {
  const end = drawn(timeline.duration);
  QUERIES.forEach(([query, answer], place) => {
    const typed = TYPED[query];
    const found = WITH[query];
    if (typed.length === 0) assert.deepEqual(columnAt(end, X_TYPED, place), ['nothing', RED], `${query}: nothing as typed`);
    else assert.deepEqual(columnAt(end, X_TYPED, place), [typed[0][0] === answer ? GREEN : RED, show(typed[0]), BG, typed.slice(1).map(show).join(', '), ''], `${query}: as typed`);
    assert.deepEqual(columnAt(end, X_RULE, place), [GREEN, show(found[0]), BG, found.slice(1).map(show).join(', '), ''], `${query}: with the glossary`);
    assert.equal(found[0][0], answer);
  });
  const boxes = (x) => end.rects.filter((rect) => rect.w === CHIP && rect.h === 18 && near(rect.x, x)).map((rect) => rect.color);
  assert.deepEqual([boxes(X_TYPED).filter((color) => color === GREEN).length, boxes(X_TYPED).filter((color) => color === RED).length, boxes(X_RULE).filter((color) => color === GREEN).length, boxes(X_RULE).length], [4, 1, 8, 8]);
  assert.equal(end.written.filter((entry) => entry.text === 'nothing' && near(entry.x, X_TYPED)).length, 3, 'three queries find nothing as typed');
  // Below the table: the points of the two pages that the query pto rules finds, added up.
  const lines = [['p01', 'pto 1 = 1.0', DIM], ['p02', 'rules 1 + paid time off 0.5 = 1.5', GREEN]];
  lines.forEach(([page, sum, color], place) => {
    const y = EXAMPLE_TOP + place * 20 + 4;
    assert.ok(end.written.some((entry) => entry.text === `${page}  ${TEXTS[page]}` && near(entry.x, X_QUERY) && near(entry.y, y)), `${page}: its text`);
    assert.deepEqual(end.written.filter((entry) => near(entry.x, X_POINTS) && near(entry.y, y)).map((entry) => [entry.text, entry.color]), [[sum, color]], `${page}: its points`);
  });
});

test('the steps come in order: the queries, the long forms, the pages as typed, the pages with the glossary, and then the points', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.addedRows > 0) assert.ok(near(now.listed, 8), where);
    if (now.typedRows > 0) assert.ok(near(now.addedRows, 8), where);
    if (now.ruleRows > 0) assert.ok(near(now.typedRows, 8) && now.shippedLine === 1, `every list as typed is written before one with the glossary ${where}`);
    if (now.scoreLines > 0) assert.ok(near(now.ruleRows, 8) && now.ruleLine === 1, where);
    if (now.shippedLine > 0) assert.ok(near(now.typedRows, 8), where);
    if (now.ruleLine > 0) assert.ok(near(now.ruleRows, 8), where);
    if (now.practiceLine > 0) assert.ok(near(now.scoreLines, 2), where);
  }
  const shipped = drawn(endOf('shipped'));
  assert.ok(columnAt(shipped, X_TYPED, 1) && columnAt(shipped, X_RULE, 1) === null, 'no list with the glossary while what shipped is told');
  assert.ok(!shipped.written.some((entry) => entry.text.startsWith('with the glossary:')), 'and its line is not written yet');
  const rule = drawn(endOf('rule'));
  assert.ok(!rule.written.some((entry) => near(entry.x, X_POINTS)), 'the points are added up after both columns are full');
});

test('the final scene holds every row, both counts, the points, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.listed, end.addedRows, end.typedRows, end.ruleRows, end.scoreLines, end.shippedLine, end.ruleLine, end.practiceLine], [8, 8, 8, 8, 2, 1, 1, 1]);
  assert.deepEqual([end.typedRight, end.glossaryRight, end.typedFound, end.glossaryFound, end.added], [4, 8, 6, 10, 0.5]);
  assert.deepEqual([end.practice.forms, end.practice.found, end.practice.right, end.practice.results.wfh], [6, 14, 8, [['p05', 0.5], ['p10', 0.5]]]);
  assert.deepEqual(end.example.pages.map((page) => [page.page, page.typed, page.added, page.points]), [['p01', ['pto'], [], 1], ['p02', ['rules'], ['paid time off'], 1.5]]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.listed, now.addedRows, now.typedRows, now.ruleRows, now.scoreLines, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['eight queries: the pages found as typed, and with the long forms of the glossary', 'query', 'added from the glossary', 'as typed', 'with the glossary',
    'the points of two pages for the query pto rules',
    'as typed: 4 of 8 queries have their page first; 3 find nothing, and 1 finds another page first',
    'with the glossary: 8 of 8 have their page first; a typed word counts 1, and an added long form 0.5 as a phrase',
    'practice: with all 6 long forms of the glossary, the 8 queries find 14 pages, where one long form each found 10',
    'the first page answers the query', 'another page stands first', 'no page holds a typed word']) assert.ok(texts.includes(text), text);
  assert.equal(texts.filter((text) => text === 'nothing').length, 3 + 1, 'three queries, and the key');
});
