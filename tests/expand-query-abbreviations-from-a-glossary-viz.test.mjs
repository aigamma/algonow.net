// The lesson animation must replay the real searches: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, words, once, expand, holds, score, search,
  X_QUERY, X_ADDED, X_TYPED, X_RULE, CHIP, X_POINTS, EXAMPLE_TOP, rowY, W, H, DROP, CLOSE_IN } from '../scenarios/expand-query-abbreviations-from-a-glossary/visuals/queryGlossaryModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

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

// ---------------------------------------------------------------- motion

const AMBER = '#f0b94b';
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
// Worked out here, where the canvas cannot measure and a sign is 6.3 px wide: the box of a part of a line of text,
// `pad` px out; of the first page of a list, 2 px out; and of a column of lists, 4 px out, to the right of its longest.
const partBox = (x, y, before, text, pad) => [x + before.length * 6.3 - pad, y - 11, text.length * 6.3 + 2 * pad, 15];
const chipBox = (x, place) => [x - 2, rowY(place) + 1, CHIP + 4, 22];
const columnBox = (x, lists) => [x - 4, rowY(0) - 1, Math.max(...lists.map((found) => (found.length === 0 ? 7 * 6.3 : CHIP + (found.length > 1 ? 8 + found.slice(1).map(show).join(', ').length * 6.3 : 0)))) + 8, rowY(lists.length - 1) - rowY(0) + 26];
// A text found by its text and where it rests, anywhere from DROP px above it.
const dropping = (text, x, y) => (item) => item.text === text && within(item.x, x, 1e-6) && item.y <= y && item.y >= y - DROP;
// In every frame, the texts at `x` in the rows of the table are where they rest.
const standsAt = (frames, x) => frames.every(([, picture]) => picture.texts.filter((item) => within(item.x, x) && item.y > 62 && item.y < rowY(8)).every((item) => within((item.y - 15 - 74) % 24, 0) || within((item.y - 16 - 74) % 24, 0)));
// Each abbreviation of a query that the glossary knows, with the text before it.
const abbreviations = (queries, glossary) => queries.flatMap(([query], place) => query.split(' ').map((token, at, tokens) => [place, tokens.slice(0, at).map((one) => `${one} `).join(''), token]).filter(([, , token]) => Object.hasOwn(glossary, token)));

test('in motion each query drops into its row as it fades in, one after another from the top; then a white ring closes on each abbreviation that the glossary knows, in turn', () => {
  const frames = framesOf(beatOf('intro'));
  const came = QUERIES.map(([query], place) => {
    const own = settles(frames, dropping(query, X_QUERY, rowY(place) + 15), rowY(place) + 15, `the query ${query}`);
    fades(frames, dropping(query, X_QUERY, rowY(place) + 15), `the query ${query}`);
    return own;
  });
  oneWay(came, 'the queries, from the top');
  assert.ok(howMany(came) === 8 && within(came[0], when('intro', 0.4), 0.03), 'one after another, the first as the step begins to fill');
  const known = abbreviations(QUERIES, GLOSSARY);
  const rings = known.map(([place, before, token]) => closesOn(frames, INK, partBox(X_QUERY, rowY(place) + 15, before, token, 2), `the abbreviation ${token} of ${QUERIES[place][0]}`));
  oneWay(rings, 'the abbreviations, from the top');
  assert.ok(known.length === 7 && howMany(rings) === 7 && rings[0] > came[7] + 0.35, 'seven abbreviations, one after another, once every query stands');
  assert.equal(ringsOf(frames).length, 7, 'seven rings in this step');
});

test('in motion each long form that the glossary adds drops into its row as it fades in, one after another, the name of the column with the first, while the queries stand still', () => {
  const frames = framesOf(beatOf('glossary'));
  const came = QUERIES.map(([query], place) => {
    const text = ADDS[query] === null ? 'nothing to add' : `+ ${ADDS[query]}`;
    const own = settles(frames, dropping(text, X_ADDED, rowY(place) + 15), rowY(place) + 15, `what is added to ${query}`);
    fades(frames, dropping(text, X_ADDED, rowY(place) + 15), `what is added to ${query}`);
    return own;
  });
  oneWay(came, 'the long forms, from the top');
  assert.ok(howMany(came) === 8 && within(came[0], when('glossary', 0.6), 0.03), 'one after another');
  assert.ok(within(settles(frames, dropping('added from the glossary', X_ADDED, 62), 62, 'the name of the column'), came[0]), 'the name drops with the first');
  fades(frames, dropping('added from the glossary', X_ADDED, 62), 'the name of the column');
  assert.ok(standsAt(frames, X_QUERY), 'the queries stand still');
  assert.equal(ringsOf(frames).length, 0, 'no ring in this step');
});

test('in motion the pages found as typed drop into each row as they fade in, box and text together; a red ring closes on each query that finds nothing or another page first once its row is in place; then the line as typed rises in, and a red ring closes on what it says of them', () => {
  const frames = framesOf(beatOf('shipped'));
  const came = QUERIES.map(([query], place) => {
    const typed = TYPED[query];
    const [text, x, rest] = typed.length === 0 ? ['nothing', X_TYPED, rowY(place) + 15] : [show(typed[0]), X_TYPED + CHIP / 2, rowY(place) + 16];
    const own = settles(frames, dropping(text, x, rest), rest, `what ${query} finds as typed`);
    fades(frames, dropping(text, x, rest), `what ${query} finds as typed`);
    if (typed.length > 0) frames.forEach(([, picture]) => {
      const inBox = picture.texts.find((item) => item.alpha > 0 && dropping(text, x, rest)(item));
      if (inBox) assert.ok(picture.rects.some((rect) => rect.w === CHIP && within(rect.x, X_TYPED) && within(rect.y, inBox.y - 13)), `the box of ${query} drops with its text`);
    });
    return own;
  });
  oneWay(came, 'the lists, from the top');
  assert.ok(howMany(came) === 8 && within(came[0], when('shipped', 0.6), 0.03), 'one after another');
  assert.ok(within(settles(frames, dropping('as typed', X_TYPED, 62), 62, 'the name of the column'), came[0]), 'the name drops with the first');
  const missed = QUERIES.map(([query, answer], place) => [query, answer, place]).filter(([query, answer]) => TYPED[query].length === 0 || TYPED[query][0][0] !== answer);
  for (const [query, , place] of missed) {
    const ring = closesOn(frames, RED, TYPED[query].length === 0 ? partBox(X_TYPED, rowY(place) + 15, '', 'nothing', 2) : chipBox(X_TYPED, place), `what ${query} finds as typed`);
    assert.ok(ring > came[place] + 0.35 && ring - came[place] < 0.45, `${query} is ringed once its row is in place`);
  }
  const line = settles(frames, (item) => item.text === 'as typed: 4 of 8 queries have their page first; 3 find nothing, and 1 finds another page first' && item.x === X_QUERY, 372, 'the line as typed', true, 0.6);
  const said = closesOn(frames, RED, partBox(X_QUERY, 372, 'as typed: 4 of 8 queries have their page first; ', '3 find nothing, and 1 finds another page first', 2), 'what the line says of them');
  assert.ok(missed.length === 4 && line > came[7] && said > line + 0.5, 'four rows ringed, then the line, then its ring');
  assert.ok(standsAt(frames, X_QUERY) && standsAt(frames, X_ADDED), 'the queries and the long forms stand still');
  assert.equal(ringsOf(frames).length, 5, 'five rings in this step');
});

test('in motion the pages found with the glossary drop into each row as they fade in; a green ring closes on each query that the glossary puts right once its row is in place; then the line of the rule rises in, and a green ring closes on what it says', () => {
  const frames = framesOf(beatOf('rule'));
  const came = QUERIES.map(([query], place) => {
    const text = show(WITH[query][0]), x = X_RULE + CHIP / 2, rest = rowY(place) + 16;
    const own = settles(frames, dropping(text, x, rest), rest, `what ${query} finds with the glossary`);
    fades(frames, dropping(text, x, rest), `what ${query} finds with the glossary`);
    frames.forEach(([, picture]) => {
      const inBox = picture.texts.find((item) => item.alpha > 0 && dropping(text, x, rest)(item));
      if (inBox) assert.ok(picture.rects.some((rect) => rect.w === CHIP && within(rect.x, X_RULE) && within(rect.y, inBox.y - 13) && rect.color === GREEN), `the box of ${query} drops with its text`);
    });
    return own;
  });
  oneWay(came, 'the lists, from the top');
  assert.ok(howMany(came) === 8 && within(came[0], when('rule', 0.6), 0.03), 'one after another');
  assert.ok(within(settles(frames, dropping('with the glossary', X_RULE, 62), 62, 'the name of the column'), came[0]), 'the name drops with the first');
  const putRight = QUERIES.map(([query, answer], place) => [query, place]).filter(([query], place) => TYPED[query].length === 0 || TYPED[query][0][0] !== QUERIES[place][1]);
  for (const [query, place] of putRight) {
    const ring = closesOn(frames, GREEN, chipBox(X_RULE, place), `${query}, put right`);
    assert.ok(ring > came[place] + 0.35 && ring - came[place] < 0.45, `${query} is ringed once its row is in place`);
  }
  const line = settles(frames, (item) => item.text === 'with the glossary: 8 of 8 have their page first; a typed word counts 1, and an added long form 0.5 as a phrase' && item.x === X_QUERY, 390, 'the line of the rule', true, 0.6);
  const said = closesOn(frames, GREEN, partBox(X_QUERY, 390, 'with the glossary: ', '8 of 8 have their page first', 2), 'what the line of the rule says');
  assert.ok(putRight.map(([query]) => query).join() === 'sso,pto rules,wfh,2fa' && said > line + 0.5, 'four queries put right, then the line, then its ring');
  assert.ok(standsAt(frames, X_TYPED) && standsAt(frames, X_TYPED + CHIP / 2), 'the lists as typed stand still');
  assert.equal(ringsOf(frames).length, 5, 'five rings in this step');
});

test('in motion the two lines of the points drop in as they fade in, one after the other; a green ring closes on the long form that the second page holds as a phrase once both stand, and then on the first page that pto rules finds with the glossary', () => {
  const frames = framesOf(beatOf('score'));
  const lines = [['p01', 'pto 1 = 1.0'], ['p02', 'rules 1 + paid time off 0.5 = 1.5']].map(([page, sum], place) => {
    const rest = EXAMPLE_TOP + place * 20 + 4;
    const own = settles(frames, dropping(`${page}  ${TEXTS[page]}`, X_QUERY, rest), rest, `the line of ${page}`);
    fades(frames, dropping(`${page}  ${TEXTS[page]}`, X_QUERY, rest), `the line of ${page}`);
    assert.ok(within(settles(frames, dropping(sum, X_POINTS, rest), rest, `the points of ${page}`), own), `the points of ${page} drop with its line`);
    return own;
  });
  assert.ok(within(lines[0], when('score', 0.6), 0.03) && within(lines[1] - lines[0], 0.7, 0.03), 'one line, and the other 0.7 seconds later');
  assert.ok(within(settles(frames, dropping('the points of two pages for the query pto rules', X_QUERY, EXAMPLE_TOP - 16), EXAMPLE_TOP - 16, 'the name of the points'), lines[0]), 'the name drops with the first line');
  const phrase = closesOn(frames, GREEN, partBox(X_POINTS, EXAMPLE_TOP + 24, 'rules 1 + ', 'paid time off 0.5', 2), 'the long form that p02 holds');
  const first = closesOn(frames, GREEN, chipBox(X_RULE, 4), 'the first page of pto rules with the glossary');
  assert.ok(phrase > lines[1] + 0.7 && first > phrase + 0.8, 'the phrase once both lines stand, and then the page it puts first');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('in motion a red ring closes on the column of the pages found as typed, and then a green ring on the column with the glossary, while nothing else moves', () => {
  const frames = framesOf(beatOf('totals'));
  const typed = closesOn(frames, RED, columnBox(X_TYPED, QUERIES.map(([query]) => TYPED[query])), 'the column as typed');
  const ruled = closesOn(frames, GREEN, columnBox(X_RULE, QUERIES.map(([query]) => WITH[query])), 'the column with the glossary');
  assert.ok(within(typed, when('totals', 0.6), 0.03) && ruled > typed + 1.0, 'one column, and then the other');
  const rest = JSON.stringify(restingAt(endOf('totals')).texts);
  assert.ok(frames.every(([, picture]) => JSON.stringify(picture.texts) === rest), 'no text moves');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('in motion the line of the practice rises in, and amber rings close on what it changes and then on what that comes to', () => {
  const frames = framesOf(beatOf('practice'));
  const text = 'practice: with all 6 long forms of the glossary, the 8 queries find 14 pages, where one long form each found 10';
  const line = settles(frames, (item) => item.text === text && item.x === X_QUERY, 408, 'the line of the practice', true, 0.6);
  const change = closesOn(frames, AMBER, partBox(X_QUERY, 408, 'practice: ', 'with all 6 long forms of the glossary', 2), 'what the practice changes');
  const found = closesOn(frames, AMBER, partBox(X_QUERY, 408, 'practice: with all 6 long forms of the glossary, ', 'the 8 queries find 14 pages', 2), 'what that comes to');
  assert.ok(line + 0.5 < change && change + 0.5 < found, 'the line, what it changes, and what that comes to');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.listed, ...motion.added, ...motion.typed, ...motion.ruled, ...motion.score, ...Object.values(motion.texts)];
    assert.ok(values.length === 8 * 4 + 2 + 3 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other queries too every step ends on the picture at rest; an abbreviation after another word, or two in a query, is ringed where it stands, a query that the glossary leaves wrong is ringed red with it, and nothing is ringed as wrong when every query is right as typed', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const variant = (queries) => { const given = { ...data, queries }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
  const mixed = variant([['my pto', 'p01'], ['wfh pto', 'p05'], ['pto days', 'p09'], ['vpn', 'p10']]);
  const right = variant([['laptop', 'p06'], ['pto balance', 'p01']]);
  for (const given of [mixed, right]) {
    for (const beat of given.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(given.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, given.of)), picture(restingAt(end, given.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const framesIn = (given, kind) => framesOf(given.line.beats.find((beat) => beat.kind === kind), given.of);
  assert.deepEqual(mixed.traced.queries.map((row) => [row.typed.map(show), row.typedRight, row.glossary.map(show), row.glossaryRight]),
    [[['p01 1.0'], true, ['p01 1.0', 'p02 0.5'], true], [['p01 1.0'], false, ['p01 1.0', 'p02 0.5', 'p05 0.5'], false], [['p01 1.0', 'p05 1.0'], false, ['p01 1.0', 'p05 1.0', 'p02 0.5'], false], [[], false, [], false]]);
  const intro = framesIn(mixed, 'intro');
  const known = abbreviations(mixed.given.queries, GLOSSARY);
  assert.deepEqual(known, [[0, 'my ', 'pto'], [1, '', 'wfh'], [1, 'wfh ', 'pto'], [2, '', 'pto']]);
  for (const [place, before, token] of known) closesOn(intro, INK, partBox(X_QUERY, rowY(place) + 15, before, token, 2), `${token} in ${mixed.given.queries[place][0]}`);
  assert.equal(ringsOf(intro).length, 4);
  const rule = framesIn(mixed, 'rule');
  closesOn(rule, RED, chipBox(X_RULE, 1), 'wfh pto, still wrong with the glossary');
  closesOn(rule, RED, chipBox(X_RULE, 2), 'pto days, still wrong with the glossary');
  closesOn(rule, RED, partBox(X_RULE, rowY(3) + 15, '', 'nothing', 2), 'vpn, which finds nothing with the glossary either');
  assert.deepEqual(ringsOf(rule).map((ring) => ring.color), [RED, RED, RED, GREEN], 'three red rows, and the line of the rule');
  assert.equal(ringsOf(framesIn(right, 'shipped')).length, 0, 'every query right as typed: nothing is ringed as wrong, and not the line either');
});
