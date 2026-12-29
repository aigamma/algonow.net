// The lesson's animation, without a DOM: the same plain, stem, stemmed, best
// and told as solution.py (and the stem of the practice answer), run on the
// same input (python/fixtures/search.json), recorded as a trace, laid out on
// a reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.

import { ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// plain: as shipped, the words of a text in small letters, cut at blanks of any length.
export const plain = (text) => text.toLowerCase().split(/\s+/).filter((word) => word.length > 0);
// stem: a word without its plural ending. policies gives policy and refunds gives refund; a short word, and a
// word that ends in ss or us, is left as it is. With the answer of the practice variation, the ending es is cut
// after ss and after x as well.
export function stem(word, answer = false) {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (answer && word.length > 4 && (word.endsWith('sses') || word.endsWith('xes'))) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us')) return word.slice(0, -1);
  return word;
}
// stemmed: the words of a text, in small letters, each without its plural ending.
export const stemmed = (text, answer = false) => plain(text).map((word) => stem(word, answer));
// How many of the words of a query each page has, with one function for both sides. A word counts once.
export function counted(query, pages, words) {
  const wanted = new Set(words(query));
  return pages.map(([name, text]) => [name, new Set(words(text).filter((word) => wanted.has(word))).size]);
}
// best: the page that has the most of the words of a query, and how many of them it has; of pages with as many
// the first, and nothing with a count of 0 when no page has any.
export function best(query, pages, words) {
  let top = [null, 0];
  for (const pair of counted(query, pages, words)) if (pair[1] > top[1]) top = pair;
  return top;
}
// told: what a search found, in words: invoice (1 word).
export const told = ([name, count]) => (name === null ? 'nothing' : `${name} (${count} word${count === 1 ? '' : 's'})`);
const isText = (text, most) => typeof text === 'string' && text.length >= 1 && text.length <= most && [...text].every((sign) => (sign >= 'a' && sign <= 'z') || sign === ' ') && !text.startsWith(' ') && !text.endsWith(' ') && !text.includes('  ');
const isWord = (word, most) => isText(word, most) && !word.includes(' ');

// The room of the picture: two to four pages, each with a name of eight small letters at most, once, and a text
// of 40 small letters and single blanks at most; one to four queries of 25 at most, each for one of the pages; and
// for the practice variation a query of 25 at most and one to six words of twelve letters at most, of which the
// answer cuts at least one another way than the worked example.
export const ROOM = { pages: [2, 4], name: 8, text: 40, queries: [1, 4], query: 25, words: [1, 6], word: 12 };

export function buildTrace(data) {
  const { pages, queries, practice } = data;
  if (pages.length < ROOM.pages[0] || pages.length > ROOM.pages[1] || !pages.every(([name, text]) => isWord(name, ROOM.name) && isText(text, ROOM.text)) || new Set(pages.map((page) => page[0])).size !== pages.length) {
    throw named('ValueError', `${ROOM.pages[0]} to ${ROOM.pages[1]} pages, each with a name of ${ROOM.name} small letters at most, once, and a text of ${ROOM.text} small letters and single blanks at most`);
  }
  if (queries.length < ROOM.queries[0] || queries.length > ROOM.queries[1] || !queries.every(([text, wanted]) => isText(text, ROOM.query) && pages.some((page) => page[0] === wanted))) {
    throw named('ValueError', `${ROOM.queries[0]} to ${ROOM.queries[1]} queries of ${ROOM.query} small letters and single blanks at most, each for one of the pages`);
  }
  if (!isText(practice.query, ROOM.query) || practice.words.length > ROOM.words[1] || !practice.words.every((word) => isWord(word, ROOM.word)) || !practice.words.some((word) => stem(word) !== stem(word, true))) {
    throw named('ValueError', `for the practice variation a query of ${ROOM.query} at most and ${ROOM.words[0]} to ${ROOM.words[1]} words of ${ROOM.word} small letters at most, of which the answer cuts one another way`);
  }
  const found = { shipped: 0, rule: 0 };
  let most = 0;
  const asked = queries.map(([text, wanted]) => {
    const ways = {};
    [['shipped', plain], ['rule', (line) => stemmed(line)]].forEach(([way, words]) => {
      const top = best(text, pages, words);
      found[way] += top[0] === wanted ? 1 : 0;
      ways[way] = { words: words(text), counts: counted(text, pages, words), best: top, told: told(top) };
    });
    most = Math.max(most, ways.shipped.best[1]);
    return { text, wanted, ...ways };
  });
  return { pages: pages.map(([name, text]) => ({ name, text, plain: plain(text), rule: stemmed(text) })), queries: asked, found, most,
    practice: { query: practice.query, words: practice.words, shipped: { stems: practice.words.map((word) => stem(word)), best: best(practice.query, pages, (line) => stemmed(line)) },
      answer: { stems: practice.words.map((word) => stem(word, true)), best: best(practice.query, pages, (line) => stemmed(line, true)) } } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The pages, the search as shipped, the queries that miss their
// page, the rule on the words of both sides, the search with the rule, the two results, and the practice variation.
const DURATION = { pages: 4.2, plain: 4.2, miss: 4.4, stems: 4.4, rule: 4.4, both: 4.2, practice: 4.2 };
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// One word or several, in words.
export const wordsSaid = (count) => `${count} ${count === 1 ? 'word' : 'words'}`;
// What every query finds one way, in words: "refund for my cards" finds policy (1 word).
export const findings = (trace, way) => joined(trace.queries.map((query) => `"${query.text}" finds ${query[way].told}`));
// The first query that the rule reads otherwise than it is written, and the first if there is none.
export const example = (trace) => trace.queries.find((query) => query.rule.words.join(' ') !== query.shipped.words.join(' ')) ?? trace.queries[0];
// The first word of the practice variation that the answer cuts another way, as written, as shipped, and with
// the answer.
export function changed(trace) {
  const place = trace.practice.words.findIndex((word, at) => trace.practice.shipped.stems[at] !== trace.practice.answer.stems[at]);
  return [trace.practice.words[place], trace.practice.shipped.stems[place], trace.practice.answer.stems[place]];
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const size = trace.queries.length;
  const shown = example(trace);
  const [word, old, fresh] = changed(trace);
  push('pages', `${trace.pages.length} help pages, each with a short text. The search cuts a text into words, in small letters: the page ${trace.pages[0].name} has ${wordsSaid(trace.pages[0].plain.length)}.`);
  push('plain', `As shipped a query finds the page that has the most of its words, as they are written. ${findings(trace, 'shipped')}.`);
  push('miss', `So the right page is found for ${trace.found.shipped} of ${size} queries, by ${wordsSaid(trace.most)} at most. A word and its plural are two words to this search.`);
  push('stems', `The rule cuts a plural ending from every word, of the pages and of the queries alike: "${shown.text}" is read as ${shown.rule.words.join(' ')}.`);
  push('rule', `With the rule on both sides: ${findings(trace, 'rule')}.`);
  push('both', `As written, the right page is found for ${trace.found.shipped} of ${size} queries; with the rule, for ${trace.found.rule} of ${size}. The rule has to read both sides: cut on one side alone, a word and its plural are still two words.`);
  push('practice', `Practice variation: as shipped ${word} gives ${old}, and with the answer ${fresh}. The answer cuts es after ss and after x, and "${trace.practice.query}" finds ${told(trace.practice.answer.best)} where it found ${told(trace.practice.shipped.best)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// Each part comes into its place: a text rises DROP px into it as it fades in (a heading drops into it), a box
// grows from its left edge, and a ring closes on what a step points at from CLOSE_IN px out, then fades. Every
// part is in its place, and every ring gone, before its step ends, so that each step ends on the picture at rest.
export const DROP = 8, CLOSE_IN = 6;
const RING_CLOSE = 0.3, RING_FADE = 0.4, COME = 0.4, GROW = 0.2, PACE = 0.05;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';

// At the top the pages, each with its words as written and, once the rule has read it, without their plural
// endings. Under them a line for each query: the query and what the search finds for it, and under each page how
// many words of the query the page has. Red is the search as shipped, green the search with the rule. A small box
// stands before the count of the page that is found, and a thin line under the page that the query is for.
export const X_NOTE = 28;
export const PAGES = { head: 72, top: 88, pitch: 15, text: 110, rule: 480 };
export const GRID = { head: 164, top: 184, pitch: 34, found: 250, left: 440, wide: 105, rule: 14, box: 6, boxLeft: 12, boxUp: 7, under: 19, underLeft: 14, underWide: 44 };
export const columnX = (place) => GRID.left + GRID.wide * place;
export const rowY = (place) => GRID.top + GRID.pitch * place;

// The lines under the table, each in the pieces that a ring points into, which make up the line when they are
// joined: the result as written, the result with the rule, the two lines of the practice variation, and its result.
export function linesOf(trace) {
  const size = trace.queries.length;
  const [word, old, fresh] = changed(trace);
  return {
    oldResult: ['as written: the right page for ', `${trace.found.shipped} of ${size} queries`, `, by ${wordsSaid(trace.most)} at most`],
    newResult: ['with the rule on both sides: the right page for ', `${trace.found.rule} of ${size} queries`],
    practiceStem: [`practice: as shipped ${word} gives `, old, '; with the answer it gives ', fresh],
    practiceFind: [`practice: "${trace.practice.query}" finds `, told(trace.practice.shipped.best), ' as shipped, and ', told(trace.practice.answer.best), ' with the answer'],
    practiceResult: ['practice: ', 'the ending es is cut after ss and after x'],
  };
}

// The first word of a query that the rule reads as a word of the page that the query is for, which the page has
// written otherwise: refund in "refund for my cards", which the page refunds has as refunds. Given as the row of
// the query, the place of the word in it, the place of the page, and the place of the word on the page; null when
// no query has such a word.
export function pairOf(trace) {
  for (const [row, query] of trace.queries.entries()) {
    const place = trace.pages.findIndex((page) => page.name === query.wanted);
    const page = trace.pages[place];
    for (const [word, written] of query.shipped.words.entries()) {
      const there = page.rule.findIndex((ruled, spot) => ruled === query.rule.words[word] && page.plain[spot] !== written);
      if (there >= 0) return { row, word, place, there };
    }
  }
  return null;
}

// The words of a text before its word `place`, with the blank after them: where that word starts.
const before = (words, place) => (place > 0 ? `${words.slice(0, place).join(' ')} ` : '');

// The drawable state at `elapsed` seconds: how many pages and queries are there, how many of each the rule has
// read, how many queries are searched again, how much of each fading part is drawn, the caption, and the motion:
// how far each part has come into its place, and the rings.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  const pageCount = trace.pages.length, size = trace.queries.length;
  // The moment that the place-th of `count` rows is counted in, when they come one after another over `span`
  // seconds from `from`.
  const at = (from, span, place, count) => from + span * place / Math.max(1, count);
  // The words of a text come one after another, closer together in a long text, so that each text is in within
  // 0.8 seconds of its first word.
  const longest = Math.max(...trace.pages.map((page) => page.plain.length), ...trace.queries.map((query) => query.shipped.words.length));
  const pace = Math.min(PACE, 0.4 / Math.max(1, longest - 1));
  const wordsAt = (kind, from, words) => words.map((unused, word) => state(kind, from + pace * word, COME));
  // A search of every query: the count of each page rises in, one page after another, and then the box before the
  // count of the page that is found grows, and what the query finds rises in beside it.
  const searched = (kind) => trace.queries.map((query, row) => {
    const from = at(0.45, 2.4, row, size);
    return { counts: trace.pages.map((page, place) => state(kind, from + 0.1 + 0.06 * place, COME)), box: state(kind, from + 0.45, GROW), told: state(kind, from + 0.45, COME) };
  });
  const shipped = searched('plain'), ruled = searched('rule');
  const motion = {
    names: trace.pages.map((page, place) => state('pages', at(0.45, 2.4, place, pageCount), COME)),
    words: trace.pages.map((page, place) => wordsAt('pages', at(0.45, 2.4, place, pageCount), page.plain)),
    heads: { grid: state('plain', 0.45, COME), rule: state('stems', 0.45, COME) },
    queries: trace.queries.map((query, row) => state('plain', at(0.45, 2.4, row, size), COME)),
    oldCounts: shipped.map((one) => one.counts), oldBoxes: shipped.map((one) => one.box), oldTold: shipped.map((one) => one.told),
    under: trace.queries.map((query, row) => state('miss', 0.4 + 0.6 * row / Math.max(1, size - 1), 0.3)),
    cut: trace.pages.map((page, place) => wordsAt('stems', at(0.45, 1.6, place, pageCount), page.rule)),
    cutQueries: trace.queries.map((query, row) => wordsAt('stems', at(2.35, 1.6, row, size), query.rule.words)),
    newCounts: ruled.map((one) => one.counts), newBoxes: ruled.map((one) => one.box), newTold: ruled.map((one) => one.told),
    texts: { oldResult: state('miss', 1.6, 0.5), newResult: state('both', 0.4, 0.5), practiceLine: state('practice', 0.4, 0.5), practiceResult: state('practice', 2.6, 0.5) },
  };

  // The rings: what each step points at, each closing in 0.3 seconds and fading in 0.4 more, gone before its step
  // ends.
  const rings = [];
  const ringOn = (spec, color, kind, start) => {
    if (beatIndex !== indexOf_(kind)) return;
    const close = ramp(local, start, RING_CLOSE), gone = ramp(local, start + 0.35, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  const part = (x, y, ahead, text) => ({ x, y, before: ahead, text, pad: 2 });
  const spread = (from, span, k, count) => from + span * k / Math.max(1, count - 1);
  const pageY = (place) => PAGES.top + PAGES.pitch * place;
  const lines = linesOf(trace);
  // The words of the first page, one after another: the search cuts its text into them.
  const first = trace.pages[0].plain;
  first.forEach((word, place) => ringOn(part(PAGES.text, pageY(0), before(first, place), word), INK, 'pages', spread(2.6, 0.7, place, first.length)));
  trace.queries.forEach((query, row) => {
    const from = at(0.45, 2.4, row, size);
    // What each query finds as it comes: as shipped, and with the rule.
    ringOn(part(GRID.found, rowY(row), '', query.shipped.told), RED, 'plain', from + 0.85);
    ringOn(part(GRID.found, rowY(row) + GRID.rule, '', query.rule.told), GREEN, 'rule', from + 0.85);
    // How many words of the query the page that it is for has, once the line under that page has grown.
    const place = trace.pages.findIndex((page) => page.name === query.wanted);
    ringOn(part(columnX(place), rowY(row), '', String(query.shipped.counts[place][1])), INK, 'miss', 0.7 + 0.6 * row / Math.max(1, size - 1));
  });
  ringOn(part(X_NOTE, 386, lines.oldResult[0], lines.oldResult[1]), RED, 'miss', 2.2);
  // A word and its plural: two words as written, and one word once the rule reads both sides.
  const pair = pairOf(trace);
  if (pair) {
    const query = trace.queries[pair.row], page = trace.pages[pair.place];
    ringOn(part(X_NOTE, rowY(pair.row), before(query.shipped.words, pair.word), query.shipped.words[pair.word]), INK, 'miss', 2.9);
    ringOn(part(PAGES.text, pageY(pair.place), before(page.plain, pair.there), page.plain[pair.there]), INK, 'miss', 3.3);
    ringOn(part(X_NOTE, rowY(pair.row) + GRID.rule, before(query.rule.words, pair.word), query.rule.words[pair.word]), GREEN, 'both', 2.2);
    ringOn(part(PAGES.rule, pageY(pair.place), before(page.rule, pair.there), page.rule[pair.there]), GREEN, 'both', 2.6);
  }
  // Each word of a page that the rule cuts, as it comes; then the query that the caption reads, once it has come,
  // or late in the step if it comes later.
  trace.pages.forEach((page, place) => page.rule.forEach((word, spot) => {
    if (word !== page.plain[spot]) ringOn(part(PAGES.rule, pageY(place), before(page.rule, spot), word), GREEN, 'stems', at(0.45, 1.6, place, pageCount) + pace * spot + COME);
  }));
  const shown = example(trace), shownRow = trace.queries.indexOf(shown);
  ringOn(part(X_NOTE, rowY(shownRow) + GRID.rule, '', shown.rule.words.join(' ')), GREEN, 'stems', Math.min(3.6, at(2.35, 1.6, shownRow, size) + pace * (shown.rule.words.length - 1) + COME));
  ringOn(part(X_NOTE, 404, lines.newResult[0], lines.newResult[1]), GREEN, 'both', 1.0);
  ringOn(part(X_NOTE, 386, lines.oldResult[0], lines.oldResult[1]), RED, 'both', 1.5);
  ringOn(part(X_NOTE, 342, lines.practiceStem[0], lines.practiceStem[1]), AMBER, 'practice', 1.0);
  ringOn(part(X_NOTE, 342, lines.practiceStem.slice(0, 3).join(''), lines.practiceStem[3]), AMBER, 'practice', 1.4);
  ringOn(part(X_NOTE, 364, lines.practiceFind[0], lines.practiceFind[1]), AMBER, 'practice', 1.8);
  ringOn(part(X_NOTE, 364, lines.practiceFind.slice(0, 3).join(''), lines.practiceFind[3]), AMBER, 'practice', 2.2);
  ringOn(part(X_NOTE, 422, lines.practiceResult[0], lines.practiceResult[1]), AMBER, 'practice', 3.2);

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    pages: Math.ceil(state('pages', 0.45, 2.4) * trace.pages.length),
    asked: Math.ceil(state('plain', 0.45, 2.4) * trace.queries.length),
    wanted: state('miss', 0.4, 0.5),
    oldResult: state('miss', 1.6, 0.5),
    cutPages: Math.ceil(state('stems', 0.45, 1.6) * trace.pages.length),
    cutQueries: Math.ceil(state('stems', 2.35, 1.6) * trace.queries.length),
    again: Math.ceil(state('rule', 0.45, 2.4) * trace.queries.length),
    newResult: state('both', 0.4, 0.5),
    practiceLine: state('practice', 0.4, 0.5),
    practiceResult: state('practice', 2.6, 0.5),
    finished,
    motion: { ...motion, rings } };
}

// ------------------------------------------------------------------ drawing

const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// The motion of a scene that has none: every part in its place, and no ring.
const REST = { rings: [], names: [], words: [], heads: {}, queries: [], oldCounts: [], oldBoxes: [], oldTold: [], under: [], cut: [], cutQueries: [], newCounts: [], newBoxes: [], newTold: [], texts: {} };
// How far a part has come: all the way when the scene has no motion for it.
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
// How far a part still is from its place, at a progress.
const away = (progress) => DROP * (1 - ease(progress));
// The width of a text as it is drawn; where the canvas cannot measure, 6.3 px a character.
export const CHAR = 6.3;
export const widthOf = (ctx, text) => { ctx.font = `10.5px ${MONO}`; return ctx.measureText(text)?.width ?? [...text].length * CHAR; };
// The box of a ring: around a part of a text, from its top to a little under its foot.
function boxOf(ctx, ring) {
  const left = ring.x + widthOf(ctx, ring.before);
  return [left - ring.pad, ring.y - 9 - ring.pad, widthOf(ctx, ring.text) + 2 * ring.pad, 11 + 2 * ring.pad];
}

function label_(ctx, text, x, y, color = DIM, size = 10.5) {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  // What fades in: drawn with its share of the full strength, and the strength is set back after it.
  const faded = (alpha, draw) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    draw();
    ctx.globalAlpha = 1;
  };
  const say = (alpha, text, x, y, color) => faded(alpha, () => label_(ctx, text, x, y, color));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const m = scene.motion ?? REST;
  // A text that comes into its place as it fades in: it rises from under it, or, a heading, drops from over it.
  const rise = (progress, text, x, y, color) => say(progress, text, x, y + away(progress), color);
  const drop = (progress, text, x, y, color) => say(progress, text, x, y - away(progress), color);
  // The words of a text, each rising into its place as it comes; drawn whole, as at rest, once every word is in.
  const wordsIn = (words, x, y, color, progress) => {
    if (progress === undefined || progress.every((p) => p >= 1)) { label_(ctx, words.join(' '), x, y, color); return; }
    // A word that has not begun to come is drawn at no strength, which say leaves out.
    words.forEach((word, place) => rise(progress[place], word, x + widthOf(ctx, before(words, place)), y, color));
  };
  // The small box before a count, grown from its left edge as far as it has come.
  const grown = (progress, x, y, color) => { const wide = GRID.box * ease(progress); if (wide > 0) bar(x, y, wide, GRID.box, color); };
  const { trace } = scene;
  const size = trace.queries.length;
  const lines = linesOf(trace);
  label_(ctx, `the right page for ${trace.found.shipped} of ${size} queries as written, and for ${trace.found.rule} of ${size} without the plural endings`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a query finds the page that has the most of its words; one rule reads the query and the pages', X_NOTE, 50, DIM);

  // The pages, as far as they have come: the name, the words as written, and the words without their plural
  // endings once the rule has read the page.
  label_(ctx, 'page', X_NOTE, PAGES.head);
  label_(ctx, 'its words as written', PAGES.text, PAGES.head);
  if (scene.cutPages > 0) drop(got(m.heads, 'rule'), 'its words with the rule', PAGES.rule, PAGES.head, DIM);
  trace.pages.slice(0, scene.pages).forEach((page, place) => {
    const y = PAGES.top + PAGES.pitch * place;
    rise(got(m.names, place), page.name, X_NOTE, y, INK);
    wordsIn(page.plain, PAGES.text, y, DIM, m.words[place]);
    if (place < scene.cutPages) wordsIn(page.rule, PAGES.rule, y, GREEN, m.cut[place]);
  });

  // The queries: what each finds as shipped, in red, with the count of every page, and under it the same with
  // the rule, in green. A box marks the page that is found, and a line the page that the query is for.
  if (scene.asked > 0) {
    const head = got(m.heads, 'grid');
    drop(head, 'query', X_NOTE, GRID.head, DIM);
    drop(head, 'finds', GRID.found, GRID.head, DIM);
    trace.pages.forEach((page, place) => drop(head, page.name, columnX(place), GRID.head, INK));
  }
  trace.queries.slice(0, scene.asked).forEach((query, row) => {
    const y = rowY(row);
    rise(got(m.queries, row), query.text, X_NOTE, y, INK);
    rise(got(m.oldTold, row), query.shipped.told, GRID.found, y, RED);
    query.shipped.counts.forEach(([name, count], place) => {
      rise(got(m.oldCounts[row], place), String(count), columnX(place), y, RED);
      if (name === query.shipped.best[0]) grown(got(m.oldBoxes, row), columnX(place) - GRID.boxLeft, y - GRID.boxUp, RED);
    });
    if (row < scene.cutQueries) wordsIn(query.rule.words, X_NOTE, y + GRID.rule, GREEN, m.cutQueries[row]);
    if (row < scene.again) {
      rise(got(m.newTold, row), query.rule.told, GRID.found, y + GRID.rule, GREEN);
      query.rule.counts.forEach(([name, count], place) => {
        rise(got(m.newCounts[row], place), String(count), columnX(place), y + GRID.rule, GREEN);
        if (name === query.rule.best[0]) grown(got(m.newBoxes, row), columnX(place) - GRID.boxLeft, y + GRID.rule - GRID.boxUp, GREEN);
      });
    }
  });
  faded(scene.wanted, () => trace.queries.forEach((query, row) => {
    const wide = GRID.underWide * ease(got(m.under, row));
    if (wide > 0) bar(columnX(trace.pages.findIndex((page) => page.name === query.wanted)) - GRID.underLeft, rowY(row) + GRID.under, wide, 1, DIM);
  }));

  // The practice variation, and the three results, each rising into its place as it fades in.
  const off = (key) => away(got(m.texts, key));
  say(scene.practiceLine, lines.practiceStem.join(''), X_NOTE, 342 + off('practiceLine'), AMBER);
  say(scene.practiceLine, lines.practiceFind.join(''), X_NOTE, 364 + off('practiceLine'), AMBER);
  say(scene.oldResult, lines.oldResult.join(''), X_NOTE, 386 + off('oldResult'), RED);
  say(scene.newResult, lines.newResult.join(''), X_NOTE, 404 + off('newResult'), GREEN);
  say(scene.practiceResult, lines.practiceResult.join(''), X_NOTE, 422 + off('practiceResult'), AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: the words as written', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: without plural endings', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, over everything else: each closes in on its part of a text and then fades.
  for (const ring of m.rings) {
    const edge = boxOf(ctx, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(edge[0] - out, edge[1] - out, edge[2] + 2 * out, edge[3] + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
