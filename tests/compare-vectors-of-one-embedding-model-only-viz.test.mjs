// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, embed, cosine, asBuilt, ranked, asShipped, byTheRule, embeddedAgain, built, currentShipped, currentAnswer, found, several, two, placeOf, followed, X_NOTE, ROWS, NOTE, TABLE, CALL, W, H }
  from '../scenarios/compare-vectors-of-one-embedding-model-only/visuals/oneModelModel.js';

const from = (relative) => new URL(`../scenarios/compare-vectors-of-one-embedding-model-only/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('pages.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const NAMES = data.pages.map(([name]) => name), STALE = expected.pages.filter(([, model]) => model !== 'new').map(([name]) => name);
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
// Places in the picture, worked out here. A page stands on a row of its own, 19 under the one before, from 88 on:
// its name at 28, the model of its vector at 62, its text at 100, cut to 42 characters. The bar of its match
// begins at 420 and is 380 long for a match of 1. The table of the questions has its head at 272 and its rows
// from 288 on, 14 apart, with the columns at 28, 300, 380, and 600.
const rowY = (place) => 88 + 19 * place;
const cut = (text) => (text.length > 42 ? `${text.slice(0, 39)}...` : text);
const texts = (picture, lo, hi) => picture.written.filter((entry) => entry.y >= lo && entry.y <= hi).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const bars = (picture) => picture.rects.filter((rect) => rect.h === 9).map((rect) => [rect.x, rect.y, rect.w, rect.color]);
const mark = (picture) => picture.rects.filter((rect) => rect.w === 4 && rect.h === 10 && rect.y < 430).map((rect) => [rect.x, rect.y, rect.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const sorted = (rows) => [...rows].sort((a, b) => (a[2] - b[2]) || (a[1] - b[1]) || (String(a[0]) < String(b[0]) ? -1 : 1));
const place = (list, page) => list.findIndex(([name]) => name === page) + 1;
// What the rows of the pages must show for a scene, worked out from the fixture of the Python run.
function wantedPages(now) {
  const out = { texts: [], bars: [], mark: [] };
  if (now.pages === 0) return out;
  const row = now.question >= 0 ? expected.questions[now.question] : null;
  const list = row ? row[now.way] : [];
  out.texts.push(row ? [`match to: ${row.question}`, 420, 70, INK] : ['page, the model of its vector, and its text', 28, 70, DIM]);
  expected.pages.slice(0, now.pages).forEach(([name, made], at) => {
    const y = rowY(at), redone = STALE.indexOf(name) >= 0 && STALE.indexOf(name) < now.again;
    out.texts.push([name, 28, y, row && row.page === name ? INK : DIM], [redone ? 'new' : made, 62, y, redone ? GREEN : (made === 'new' ? INK : DIM)], [cut(data.pages[at][1]), 100, y, DIM]);
    if (!row) return;
    if (row.page === name) out.mark.push([18, y - 9, INK]);
    const score = (list.find(([other]) => other === name) || [name, 0])[1], first = list[0][0] === name, right = row.page === name;
    const color = now.way === 'ruled' ? (first ? GREEN : TRACK) : (first ? (right ? INK : RED) : (right ? INK : TRACK));
    if (score > 0) out.bars.push([420, y - 8, Math.max(1, score * 380 * now.grow), color]);
    if (now.grow >= 1 && (first || right)) out.texts.push([`${score.toFixed(2)}${first ? ', first' : `, place ${place(list, name)}`}`, 420 + score * 380 + 8, y, color === TRACK ? DIM : color]);
  });
  return out;
}
function samePages(picture, now, message) {
  const wanted = wantedPages(now);
  assert.deepEqual([sorted(texts(picture, 66, 230)), bars(picture), mark(picture)], [sorted(wanted.texts), wanted.bars, wanted.mark], message);
}
// What the table of the questions must show.
function wantedTable(rows, ruledRows) {
  const out = [];
  if (rows > 0) out.push(['question', 28, 272, DIM], ['its page', 300, 272, DIM], ['as shipped', 380, 272, RED]);
  if (ruledRows > 0) out.push(['with one model', 600, 272, GREEN]);
  expected.questions.forEach((row, at) => {
    const y = 288 + 14 * at, was = place(row.shipped, row.page), now = place(row.ruled, row.page);
    if (at < rows) out.push([row.question, 28, y, DIM], [`${row.page} ${expected.pages.find(([name]) => name === row.page)[1]}`, 300, y, DIM], [was === 1 ? 'first' : `place ${was}, behind ${row.shipped[0][0]}`, 380, y, was === 1 ? INK : RED]);
    if (at < ruledRows) out.push([now === 1 ? 'first' : `place ${now}, behind ${row.ruled[0][0]}`, 600, y, now === 1 ? GREEN : RED]);
  });
  return out;
}
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.pages.map(([, model]) => model), trace.found, trace.refusal, trace.again, trace.same, trace.questions.map((row) => [row.shipped[0][0], place(row.shipped, row.page), row.ruled[0][0]]), trace.questions[0].shipped.slice(0, 2), trace.practice.shipped, trace.practice.answer],
    [['old', 'old', 'old', 'new', 'old', 'old', 'new', 'old'], { shipped: 2, ruled: 5 }, '6 of 8 chunks have no vector of the model new', 6, 0.058824, [['p5', 5, 'p1'], ['p1', 2, 'p2'], ['p4', 1, 'p4'], ['p7', 1, 'p7'], ['p4', 5, 'p5']], [['p5', 0.129099], ['p2', 0.123091]],
      { part: { model: 'new', found: 3 }, whole: { model: 'new', found: 5 } }, { part: { model: 'old', found: 5 }, whole: { model: 'new', found: 5 } }]);
  // The parts of the port, on seeded texts: the place of a word from powers of the number of its model, with whole
  // numbers that cannot lose a digit; the cosine from two lengths; and a ranking sorted another way.
  const next = seeded(1321);
  const syllables = ['ka', 'lo', 'mi', 'ret', 'sun', 'dor', 'vel', 'tam', 'pri', 'gan'];
  const word = () => Array.from({ length: 2 + Math.floor(next() * 3) }, () => syllables[Math.floor(next() * syllables.length)]).join('');
  const text = () => Array.from({ length: 1 + Math.floor(next() * 12) }, word).join(' ');
  for (let round = 0; round < 300; round += 1) {
    const first = text(), second = text();
    for (const model of ['old', 'new']) {
      const wanted = new Array(data.dims).fill(0);
      for (const one of first.split(' ')) {
        let total = 0n;
        for (const letter of one) total = total * BigInt(data.models[model]) + BigInt(letter.charCodeAt(0));
        wanted[Number(total % BigInt(data.dims))] += 1;
      }
      assert.deepEqual(embed(first, model, data), wanted, `embed, round ${round}: ${first}`);
      const a = embed(first, model, data), b = embed(second, model, data);
      const lengths = Math.hypot(...a) * Math.hypot(...b);
      assert.ok(Math.abs(cosine(a, b) - a.reduce((sum, value, at) => sum + value * b[at], 0) / lengths) < 1e-12, `cosine, round ${round}`);
    }
    const index = asBuilt(Array.from({ length: 1 + Math.floor(next() * 10) }, (unused, at) => [`x${at}`, text()]), ['x1', 'x4'], data);
    const got = ranked(index, first, 'new', data);
    const wanted = index.map((record) => [cosine(embed(first, 'new', data), record.vector), record.name]).sort((p, q) => (p[0] === q[0] ? (p[1] < q[1] ? -1 : 1) : q[0] - p[0]));
    assert.deepEqual(got, wanted, `ranked, round ${round}`);
    assert.ok(got.every(([score], at) => at === 0 || got[at - 1][0] >= score), 'the best match first');
  }
  const places = (words, model) => embed(words, model, data).map((value, at) => [at, value]).filter(([, value]) => value);
  const index = asBuilt(data.pages, data.edited, data), [whole, again] = embeddedAgain(index, 'new', data);
  const refused = (list, model) => { try { byTheRule(list, 'reset', model, data); return null; } catch (problem) { return problem.message; } };
  const part = built(data.pages, ['p1', 'p4', 'p7'], data), lone = [{ name: 'p9', text: 'a new page', vectors: { new: embed('a new page', 'new', data) } }];
  assert.deepEqual([places('password', 'old'), places('password', 'new'), places('the the page', 'old'), places('a', 'old'), places('a', 'new'), places('', 'old'), embed('a b', 'old', data).length, cosine([1, 2, 0], [2, 4, 0]), cosine([1, 0], [0, 1]), cosine([0, 0], [1, 1]), cosine([], []),
    index.map((record) => record.model), again, whole.map((record) => record.model), whole[3] === index[3], embeddedAgain(whole, 'new', data)[1], refused(index, 'new'), refused(index, 'old'), refused(whole, 'new'), refused(asBuilt(data.pages, ['p4'], data), 'old'),
    asShipped(index, data.questions[0][0], data)[0][1], ranked([], 'reset', 'new', data), currentShipped(part, ['old', 'new']), currentAnswer(part, ['old', 'new']), currentAnswer(built(data.pages, NAMES, data), ['old', 'new']), currentAnswer([...part, ...lone], ['old', 'new']),
    currentAnswer(part, ['new', 'old']), found(part, ['old', 'new'], data.questions, currentShipped, data), found(part, ['old', 'new'], data.questions, currentAnswer, data)],
    [[[155, 1]], [[251, 1]], [[113, 2], [143, 1]], [[97, 1]], [[97, 1]], [], 256, 1, 0, 0, 0, ['old', 'old', 'old', 'new', 'old', 'old', 'new', 'old'], 6, Array(8).fill('new'), true, 0, '6 of 8 chunks have no vector of the model new',
      '2 of 8 chunks have no vector of the model old', null, '1 of 8 chunks have no vector of the model old', 'p5', [], 'new', 'old', 'new', null, 'old', { model: 'new', found: 3 }, { model: 'old', found: 5 }]);
  assert.throws(() => cosine([1, 2], [1]), /ValueError/);
  assert.deepEqual(data.questions.map(([question]) => byTheRule(asBuilt(data.pages, [], data), question, 'old', data)[0][1]), ['p1', 'p2', 'p4', 'p7', 'p5'], 'pages and questions under the old model: the rule embeds the question with the model that it is given');
  const follow = followed(trace);
  assert.deepEqual([several(1, 'page is', 'pages are'), several(6, 'page is', 'pages are'), two(0.129099), two(0.2), placeOf(trace.questions[0].shipped, 'p1'), placeOf(trace.questions[0].ruled, 'p1'), follow.old, follow.fresh, follow.model('p4'), follow.model('p1')],
    ['1 page is', '6 pages are', '0.13', '0.20', 5, 1, 0, 2, 'new', 'old']);
  // Other inputs, on which the words fall another way.
  const none = other({ edited: [] }), all = other({ edited: NAMES }), one = other({ edited: ['p1'] }), back = other({ now: 'old' }), same = other({ models: { old: 31, new: 31 } }), done = other({ practice: { ...data.practice, done: NAMES } });
  const end = (some) => drawn(999, some.of);
  assert.deepEqual([none.traced.found, none.traced.refusal, none.traced.again, none.words.includes('8 pages still have a vector of another model, and no page has one of the new model.'), none.words.includes('No question here is about a page with a vector of the new model.'),
    none.words.includes('As shipped, 1 of 5 questions finds its page first.'), results(end(none))[0].text, texts(end(none), 66, 230).filter(([text]) => text === 'new').length],
    [{ shipped: 1, ruled: 5 }, '8 of 8 chunks have no vector of the model new', 8, true, true, true, 'as shipped: 1 of 5 questions finds its page first, and nothing failed', 8],
    'no page edited: every vector is of the old model, one question finds its page by chance, and all eight pages are embedded again');
  assert.deepEqual([all.traced.found, all.traced.refusal, all.traced.again, all.words.includes('No page has a vector of another model, and 8 pages have one of the new model.'), all.words.includes('No question here is about a page with a vector of another model'),
    all.words.includes('The rule reads the name of the model beside every vector, and finds one model in this index.'), all.words.includes('No page has to be embedded again: every vector is of one model already, and 5 of 5 questions find their page first.'),
    texts(end(all), 250, 250), results(end(all))[1].text, texts(end(all), 66, 230).filter(([, , , color]) => color === RED).length],
    [{ shipped: 5, ruled: 5 }, null, 0, true, true, true, true, [['the rule finds one model in the index', 28, 250, GREEN]], 'with one model: 5 of 5 find their page first', 0],
    'every page already under the new model: what shipped is right, the rule finds nothing to refuse, and nothing is embedded again');
  assert.deepEqual([one.traced.again, one.words.includes('Its page p2 has a vector of the old model: it scores 0.00 and stands at place 2, and p1 comes first with 0.11.'), one.words.includes('has it at place 2: p1 scores 0.20'),
    back.traced.refusal, back.traced.found, back.words.includes('Questions are embedded with the old model. 2 pages still have a vector of another model, and 6 pages have one of the old model.'),
    back.words.includes('Its page p4 has a vector of the new model: it scores 0.00 and stands at place 6, and p8 comes first with 0.24.'), texts(end(back), 250, 250)[0][0], texts(end(back), 66, 230).filter(([text, x]) => x === 62).map(([text, , , color]) => [text, color]).slice(3, 5)],
    [7, true, true, '2 of 8 chunks have no vector of the model old', { shipped: 3, ruled: 5 }, true, true, 'the rule refuses the index: 2 of 8 chunks have no vector of the model old', [['old', GREEN], ['old', INK]]],
    'a page that comes first with a vector of the right model is not said to come first by chance; and when questions are embedded with the old model, it is the edited pages that are out of reach and are embedded again');
  assert.deepEqual([same.traced.found, same.traced.same, same.words.includes('Its page p1 has a vector of the old model: it scores 0.20 and stands at place 1.'), done.traced.practice.shipped.part, done.traced.practice.answer.part,
    done.words.includes('and 8 of 8 pages have one. As shipped the search uses the new model and finds 5 of 5. The answer uses the new model, the newest that every page has: 5 of 5.'), texts(end(done), 364, 364)[0][0]],
    [{ shipped: 5, ruled: 5 }, 1, true, { model: 'new', found: 5 }, { model: 'new', found: 5 }, true, 'practice: 8 of 8 pages have a new vector beside the old one; as shipped the search uses new, the answer new'],
    'two models that are one: nothing is lost by the mix, and nothing is called chance; a change that is complete: both versions of the practice variation use the new model');
  const small = other({ dims: 8 });
  assert.deepEqual([small.traced.found, texts(end(small), 288, 350).filter(([text, x]) => x === 600).map(([text, , , color]) => [text, color]), results(end(small))[1].text],
    [{ shipped: 0, ruled: 1 }, small.traced.questions.map((row) => { const at_ = place(row.ruled, row.page); return at_ === 1 ? ['first', GREEN] : [`place ${at_}, behind ${row.ruled[0][0]}`, RED]; }), 'with one model, after 6 pages were embedded again: 1 of 5 finds its page first'],
    'vectors of eight places: too few for these pages, and with one model only one question finds its page; the table says so in red');
  assert.equal(texts(end(small), 288, 350).filter(([text, x, y, color]) => x === 600 && color === RED).length, 4);
  for (const some of [none, all, one, back, same, done, small]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 1.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.dims, data.models, data.now, data.pages.length, data.edited, data.questions.length, data.practice], [256, { old: 31, new: 37 }, 'new', 8, ['p4', 'p7'], 5, { order: ['old', 'new'], done: ['p1', 'p4', 'p7'] }], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'ask', 'edited', 'all', 'refuse', 'again', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['Questions are embedded with the new model. 6 pages still have a vector of another model, and 2 pages have one of the new model.',
    'Its page p1 has a vector of the old model: it scores 0.10 and stands at place 5, and p5 comes first with 0.13, by chance.', 'A question about a page with a vector of the new model finds it: p4 scores 0.26. So the search does not look broken.',
    'As shipped, 2 of 5 questions find their page first. Nothing failed on the way: the vectors of both models have the same length.', 'refuses this index: 6 of 8 chunks have no vector of the model new.',
    '6 pages are embedded again from their text. Now every vector is of one model, and 5 of 5 questions find their page first.',
    'and 3 of 8 pages have one. As shipped the search uses the new model and finds 3 of 5. The answer uses the old model, the newest that every page has: 5 of 5.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['the index: 6 pages with a vector of the old model, 2 with one of the new model', 'how do i reset my password            p1 old    p5 0.13     p1 0.20', 'how do i export my data               p4 new    p4 0.26     p4 0.26',
    'as shipped: 2 of 5 questions find their page first', 'the rule refuses the index as it was built: 6 of 8 chunks have no vector of the model new', 'after 6 pages are embedded again: 5 of 5 questions find their page first\nOK']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, '3 of 8 pages done: the search uses old, and 5 of 5 questions find their page\n8 of 8 pages done: the search uses new, and 5 of 5 questions find their page\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('as shipped a page with an old vector has a short bar, and another page comes first', () => {
  const start = drawn(endOf('start'));
  samePages(start, scene(endOf('start')), 'eight pages, each with the model of its vector, and no bar yet');
  assert.deepEqual([texts(start, 88, 88), texts(start, rowY(3), rowY(3)).slice(0, 2), texts(start, 70, 70), bars(start).length], [[['p1', 28, 88, DIM], ['old', 62, 88, DIM], ['reset your password from the sign in pa...', 100, 88, DIM]], [['p4', 28, 145, DIM], ['new', 62, 145, INK]],
    [['page, the model of its vector, and its text', 28, 70, DIM]], 0]);
  const some = beatOf('start').start + 0.3 + 0.7;
  assert.equal(scene(some).pages, 4);
  samePages(drawn(some), scene(some), 'the pages come one after another');
  const half = beatOf('ask').start + 0.5 + 0.8;
  samePages(drawn(half), scene(half), 'the bars of the first question grow');
  assert.deepEqual([scene(half).question, scene(half).way, Math.round(scene(half).grow * 1000) / 1000, bars(drawn(half)).length, texts(drawn(half), 88, 230).filter(([text]) => /first|place/.test(text)).length], [0, 'shipped', 0.5, 5, 0]);
  const ask = drawn(endOf('ask'));
  samePages(ask, scene(endOf('ask')), 'the question about the password as shipped');
  assert.deepEqual([texts(ask, 70, 70), mark(ask), bars(ask).map(([x, y, w, color]) => [y, color]), texts(ask, 88, 230).filter(([text]) => /first|place/.test(text)), bars(ask)[0][2] < bars(ask)[1][2]],
    [[['match to: how do i reset my password', 420, 70, INK]], [[18, 79, INK]], [[80, INK], [99, TRACK], [118, TRACK], [156, RED], [213, TRACK]], [['0.10, place 5', 420 + expected.questions[0].shipped.find(([name]) => name === 'p1')[1] * 380 + 8, 88, INK], ['0.13, first', 420 + 0.129099 * 380 + 8, 164, RED]], true],
    'the bar of p1 is shorter than four others, and p5, a page about two factor codes, comes first in red');
  const edited = drawn(endOf('edited'));
  samePages(edited, scene(endOf('edited')), 'a question about an edited page');
  assert.deepEqual([texts(edited, 70, 70)[0][0], mark(edited), texts(edited, 88, 230).filter(([text]) => /first|place/.test(text))], ['match to: how do i export my data', [[18, rowY(3) - 9, INK]], [['0.26, first', 420 + 0.258199 * 380 + 8, rowY(3), INK]]],
    'its page comes first, and the bar is not red');
  assert.deepEqual([ROWS, NOTE, 420 + 0.652929 * 380 + 8 + 11 * 6.3 * 1.1 < W, 100 + 42 * 6.3 * 1.1 < 420, 62 + 3 * 6.3 * 1.1 < 100, rowY(7) < 250 - 12],
    [{ head: 70, first: 88, row: 19, model: 62, text: 100, bar: 420, scale: 380, cut: 42 }, { refusal: 250 }, true, true, true, true]);
});

test('the table of the questions, the refusal of the rule, and the pages that are embedded again', () => {
  const table = (picture) => sorted(texts(picture, 272, 350));
  assert.deepEqual(table(drawn(endOf('edited'))), []);
  const some = beatOf('all').start + 0.3 + 0.7;
  assert.deepEqual([scene(some).rows, table(drawn(some)), results(drawn(some)).length], [3, sorted(wantedTable(3, 0)), 0], 'the questions come one after another, and the result after the last');
  const all = drawn(endOf('all'));
  assert.deepEqual([table(all), texts(all, 288, 288), texts(all, 344, 344)[2], results(all).map((entry) => [entry.text, entry.color])],
    [sorted(wantedTable(5, 0)), [['how do i reset my password', 28, 288, DIM], ['p1 old', 300, 288, DIM], ['place 5, behind p5', 380, 288, RED]], ['place 5, behind p4', 380, 344, RED], [['as shipped: 2 of 5 questions find their page first, and nothing failed', RED]]]);
  assert.deepEqual([texts(drawn(beatOf('refuse').start + 0.4), 250, 250), texts(drawn(endOf('refuse')), 250, 250)], [[], [['the rule refuses the index: 6 of 8 chunks have no vector of the model new', 28, 250, GREEN]]]);
  const early = beatOf('again').start + 0.3 + 0.5;
  samePages(drawn(early), scene(early), 'the pages are embedded again one after another, and the first question is shown as it was');
  assert.deepEqual([scene(early).again, scene(early).way, scene(early).question, texts(drawn(early), 88, 230).filter(([text, x, y, color]) => color === GREEN).map(([text, x, y]) => [text, x, y])], [3, 'shipped', 0, [['new', 62, 88], ['new', 62, 107], ['new', 62, 126]]]);
  const mid = beatOf('again').start + 1.7 + 0.6;
  samePages(drawn(mid), scene(mid), 'the bars of the first question grow again, now against vectors of one model');
  assert.deepEqual([scene(mid).way, Math.round(scene(mid).grow * 1000) / 1000, scene(mid).again, bars(drawn(mid)).map(([x, y, w, color]) => [y, color])], ['ruled', 0.5, 6, [[80, GREEN]]]);
  const again = drawn(endOf('again'));
  samePages(again, scene(endOf('again')), 'every page under the new model, and the page about the password first');
  assert.deepEqual([texts(again, 88, 230).filter(([text, x]) => x === 62).map(([text, , , color]) => color), texts(again, 88, 230).filter(([text]) => /first|place/.test(text)), table(again), results(again).map((entry) => [entry.text, entry.color])[1]],
    [[GREEN, GREEN, GREEN, INK, GREEN, GREEN, INK, GREEN], [['0.20, first', 420 + 0.19803 * 380 + 8, 88, GREEN]], sorted(wantedTable(5, 5)), ['with one model, after 6 pages were embedded again: 5 of 5 find their page first', GREEN]],
    'six pages show the new model in green, the two that were edited keep theirs, and the only bar is the one of p1');
  assert.deepEqual([TABLE, 380 + 18 * 6.3 * 1.1 < 600, 300 + 6 * 6.3 * 1.1 < 380, 28 + 37 * 6.3 * 1.1 < 300, 288 + 4 * 14 < 364 - 10], [{ head: 272, first: 288, row: 14, page: 300, shipped: 380, ruled: 600 }, true, true, true, true]);
});

test('the practice line shows a search that moves to the new model too early', () => {
  assert.deepEqual([texts(drawn(endOf('again')), 364, 364), texts(drawn(beatOf('practice').start + 0.3), 364, 364)], [[], []]);
  const practice = drawn(endOf('practice'));
  assert.deepEqual([texts(practice, 364, 364), results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.4)).length, CALL],
    [[['practice: 3 of 8 pages have a new vector beside the old one; as shipped the search uses new, the answer old', 28, 364, AMBER]], ['practice: part of the way, as shipped 3 of 5 find their page; with the answer 5 of 5', AMBER], 2, { y: 364 }]);
});

test('the steps come in order: the pages, a question as shipped, a second one, all of them, the refusal, the pages embedded again, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.pages, now.rows, now.again, now.ruledRows].every((count) => Number.isInteger(count) && count >= 0) && now.pages <= 8 && now.rows <= 5 && now.again <= 6 && now.ruledRows <= 5 && now.grow >= 0 && now.grow <= 1, where);
    if (now.question >= 0) assert.equal(now.pages, 8, where);
    if (now.rows > 0 && (now.beat === 'all' || now.beat === 'refuse')) assert.deepEqual([now.question, now.way, now.grow], [2, 'shipped', 1], where);
    if (now.shippedLine > 0) assert.equal(now.rows, 5, where);
    if (now.refusal > 0) assert.equal(now.shippedLine, 1, where);
    if (now.again > 0) assert.equal(now.refusal, 1, where);
    if (now.way === 'ruled') assert.equal(now.again, 6, where);
    if (now.ruledRows > 0) assert.deepEqual([now.way, now.grow], ['ruled', 1], where);
    if (now.ruleLine > 0) assert.equal(now.ruledRows, 5, where);
    if (now.practice > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  // At every moment the picture agrees with itself: the rows of the pages and the table show what the fixture of the
  // Python run says for the parts that the scene counts, and each result stands with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    samePages(picture, now, where);
    assert.deepEqual(sorted(texts(picture, 272, 350)), sorted(wantedTable(now.rows, now.ruledRows)), where);
    assert.deepEqual([texts(picture, 250, 250).length, texts(picture, 364, 364).length, results(picture).length],
      [now.refusal > 0 ? 1 : 0, now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where);
  }
});

test('the final scene holds the pages under one model, the table, the practice line, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.pages, now.rows, now.shippedLine, now.refusal, now.again, now.ruledRows, now.ruleLine, now.practice, now.practiceLine];
  assert.deepEqual([fields(end), end.question, end.way, end.grow], [[8, 5, 1, 1, 6, 5, 1, 1, 1], 0, 'ruled', 1]);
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
  for (const text of ['vectors of two embedding models in one index: what does a question find?', 'every page with the model that made its vector, and its match to one question', 'as shipped: 2 of 5 questions find their page first, and nothing failed',
    'with one model, after 6 pages were embedded again: 5 of 5 find their page first', 'practice: part of the way, as shipped 3 of 5 find their page; with the answer 5 of 5', 'the page of the question', 'first as shipped, and wrong', 'with one model',
    'practice: two vectors a page']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 4, 10, INK], [230, 444, 18, 6, RED], [470, 444, 18, 6, GREEN], [630, 444, 18, 6, AMBER]], [['the page of the question', 40, DIM], ['first as shipped, and wrong', 255, DIM], ['with one model', 495, DIM], ['practice: two vectors a page', 655, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 655 + 28 * 6.3 * 1.1 < W, 495 + 14 * 6.3 * 1.1 < 630, 255 + 27 * 6.3 * 1.1 < 470, 40 + 24 * 6.3 * 1.1 < 230],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
