// The lesson's animation, without a DOM: the same index_of, found,
// how_close, closest, and read as solution.py (and both versions of closest
// of the practice variation), with a port of the two things of difflib that
// they use, run on the same pages and searches
// (python/fixtures/searches.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, and the port with
// python/fixtures/closeness.json, so the picture cannot drift.

import { ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it
// In motion a part comes in COME seconds, a bar grows from the left in GROW seconds, and a line of a bar grows down
// the picture in SWEEP seconds.
export const COME = 0.4, GROW = 0.6, SWEEP = 1.2;

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// The words of a text, as split without an argument gives them in Python: blanks around and between words make no words.
export const wordsOf = (text) => text.split(/\s+/).filter((word) => word !== '');
// index_of: for each word the names of the pages that have it.
export function indexOf(pages) {
  const index = new Map();
  for (const [name, text] of Object.entries(pages)) {
    for (const word of wordsOf(text)) index.set(word, (index.get(word) ?? new Set()).add(name));
  }
  return index;
}
// found: the pages that have every one of the words, in order. A word that the index does not have is on no page,
// and a search of no words has no first word, so it finds no page.
export function found(index, words) {
  return [...(index.get(words[0]) ?? [])].filter((name) => words.every((word) => index.get(word)?.has(name))).sort();
}
// The longest run of letters that two words share between two places each, as difflib finds it: of the longest
// runs the one that begins first in the first word, and of those the one that begins first in the second.
function longest(a, b, alo, ahi, blo, bhi) {
  let best = [alo, blo, 0];
  let ending = new Map();
  for (let i = alo; i < ahi; i += 1) {
    const next = new Map();
    for (let j = blo; j < bhi; j += 1) {
      if (a[i] !== b[j]) continue;
      const size = (ending.get(j - 1) ?? 0) + 1;
      next.set(j, size);
      if (size > best[2]) best = [i - size + 1, j - size + 1, size];
    }
    ending = next;
  }
  return best;
}
// The letters that match, as SequenceMatcher counts them: the longest shared run, and then the same to its left
// and to its right.
export function matching(a, b) {
  let count = 0;
  const waiting = [[0, a.length, 0, b.length]];
  while (waiting.length > 0) {
    const [alo, ahi, blo, bhi] = waiting.pop();
    const [i, j, size] = longest(a, b, alo, ahi, blo, bhi);
    if (size === 0) continue;
    count += size;
    waiting.push([alo, i, blo, j], [i + size, ahi, j + size, bhi]);
  }
  return count;
}
// how_close: how alike two words are, from 0 to 1: twice the letters that match, over the letters of both words.
// The words are compared the same way round as get_close_matches compares them, and two empty words are alike.
export const howClose = (word, other) => (word.length + other.length === 0 ? 1 : 2 * matching(other, word) / (word.length + other.length));
// get_close_matches: the words that are at least as close as the cutoff, the closest first and as many as n; of
// words that are equally close the later in the alphabet comes first.
export function closeMatches(word, possibilities, n, cutoff) {
  return possibilities.map((other) => [howClose(word, other), other]).filter(([score]) => score >= cutoff)
    .sort((one, two) => (two[0] - one[0]) || (one[1] < two[1] ? 1 : -1)).slice(0, n).map(([score, other]) => other);
}
// closest: the word of the index that is closest to this one, or null when none is at least as close as the bar.
export const closest = (word, index, bar) => closeMatches(word, [...index.keys()], 1, bar)[0] ?? null;
// read: the words of a search as the index reads them, and a note for every word that the index does not have.
export function read(index, query, bar) {
  const words = [], notes = [];
  for (const word of wordsOf(query)) {
    if (index.has(word)) {
      words.push(word);
      continue;
    }
    const other = closest(word, index, bar);
    words.push(other ?? word);
    notes.push(other === null ? `${word} has no close word` : `${word} read as ${other}`);
  }
  return { words, notes };
}
// closest, of the practice variation, in a list: as the file ships the closest word alone; in the answer both of
// the two closest, in the order of the alphabet, when they are equally close.
export function closestOnes(word, index, bar, how) {
  const close = closeMatches(word, [...index.keys()], how === 'shipped' ? 1 : 2, bar);
  return close.length === 2 && howClose(word, close[0]) === howClose(word, close[1]) ? [...close].sort() : close.slice(0, 1);
}
// A number kept to nine digits.
export const nine = (value) => Number(value.toPrecision(9));

export function buildTrace(data) {
  const index = indexOf(data.pages);
  const vocabulary = [...index.keys()];
  // The picture has room for three searches, and shows one word that the index does not have for each.
  if (data.searches.length === 0 || data.searches.length > ROWS.room) throw named('ValueError', `one to ${ROWS.room} searches`);
  const searches = data.searches.map((query) => {
    const typed = wordsOf(query);
    const unknown = typed.filter((word) => !index.has(word));
    if (unknown.length !== 1) throw named('AssertionError', 'the picture shows one word that the index does not have for each search');
    const word = unknown[0];
    const now = read(index, query, data.bar), low = read(index, query, data.low);
    return { query, unknown: word, close: closeMatches(word, vocabulary, 3, 0).map((other) => ({ word: other, close: nine(howClose(word, other)) })), read: closest(word, index, data.bar), shipped: found(index, typed), words: now.words,
      pages: found(index, now.words), note: now.notes[0], low: { read: closest(word, index, data.low), pages: found(index, low.words), note: low.notes[0] } };
  });
  const practiceIndex = indexOf(data.practice.pages);
  const { word, bar } = data.practice;
  return { pages: Object.keys(data.pages).length, words: index.size, bar: data.bar, low: data.low, searches,
    practice: { word, close: closeMatches(word, [...practiceIndex.keys()], 2, bar).map((other) => ({ word: other, close: nine(howClose(word, other)) })), shipped: closestOnes(word, practiceIndex, bar, 'shipped'),
      answer: closestOnes(word, practiceIndex, bar, 'answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The searches, what shipped finds, how close the words of the index
// are, the bar, what the rule finds, what a lower bar would do, and the practice variation.
const DURATION = { start: 4.4, shipped: 4.2, close: 4.4, bar: 4.2, rule: 4.4, low: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// A number with two decimals, as the Python output writes it.
export const two = (value) => value.toFixed(2);
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// The pages of a search in words.
export const shown = (pages) => (pages.length === 0 ? 'no page' : pages.join(' '));
// Whether the two closest words of the practice variation are equally close.
export const tied = (practice) => practice.close.length === 2 && practice.close[0].close === practice.close[1].close;
// What the two versions of the practice variation say about its word.
export const asked = (practice) => (practice.answer.length === 2 ? `the search asks: ${practice.answer.join(' or ')}` : (practice.answer.length === 1 ? `it is read as ${practice.answer[0]} too` : 'it has no close word'));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { searches, practice } = trace;
  const count = searches.length;
  const finds = (pages) => searches.filter((search) => search[pages].length > 0).length;
  const reads = searches.filter((search) => search.read !== null), none = searches.filter((search) => search.read === null);
  const lower = searches.filter((search) => search.low.read !== search.read);
  const of = `of the ${several(count, 'search', 'searches')}`;
  push('start', `A search finds the pages that have every word of it. The index has ${several(trace.words, 'word', 'words')} from ${several(trace.pages, 'page', 'pages')}. ${count === 1 ? 'The search has' : `Each of ${count} searches has`} one word that the index does not have: ${
    joined(searches.map((search) => search.unknown))}.`);
  push('shipped', `What shipped looked each word up as it was typed. A word that the index does not have is on no page, so ${count === 1 ? 'the search finds no page' : `none ${of} finds a page`}.`);
  push('close', `For such a word, difflib counts how close every word of the index is: twice the letters that match, over the letters of both words. The 3 closest are shown as bars, and the closest to ${searches[0].unknown} is ${searches[0].close[0].word}, at ${two(searches[0].close[0].close)}.`);
  push('bar', `The rule reads the word as the closest word of the index if that one is at least as close as the bar of ${two(trace.bar)}. ${
    reads.length ? `So ${joined(reads.map((search) => `${search.unknown} is read as ${search.read}`))}.` : 'Here no word is that close.'}${
    none.map((search) => ` For ${search.unknown} the closest word is ${search.close[0].word}, at ${two(search.close[0].close)}, which is under the bar.`).join('')}`);
  push('rule', `With the rule ${finds('pages')} ${of} ${finds('pages') === 1 ? 'finds' : 'find'} a page.${none.length ? ` ${joined(none.map((search) => search.unknown))} ${none.length === 1 ? 'stays as typed, and its search finds' : 'stay as typed, and their searches find'
  } no page: a help center that has nothing about a word should say so.` : ''}`);
  push('low', `With a bar of ${two(trace.low)}${trace.low === 0.6 ? ', which is the bar of get_close_matches when none is given' : ''}, ${lower.length
    ? `${lower.map((search) => `${search.unknown} is read as ${search.low.read ?? 'no word'} and its search finds ${shown(search.low.pages)}`).join('; ')}.${trace.low < trace.bar ? ' A lower bar reads more words, whether they were meant or not.' : ''}`
    : `every word is read here as it is with the bar of ${two(trace.bar)}.`}`);
  push('practice', `Practice variation: ${tied(practice)
    ? `${practice.word} is as close to ${practice.close[1].word} as to ${practice.close[0].word}, ${two(practice.close[0].close)} each` : `${practice.word} has ${practice.close.length === 0 ? 'no close word' : `one closest word, ${practice.close[0].word}`}`}. As the file ships, ${
    practice.shipped.length ? `it is read as ${practice.shipped[0]} and nothing is said` : 'it has no close word'}. With the change, ${asked(practice)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// A block for each search: at the left the search, what shipped finds and what the rule finds; at the right the
// three words of the index that are closest to the word that the index does not have, each with a bar as long as
// it is close and its count in a column at the right. A line stands at the bar of the rule.
export const X_NOTE = 28;
export const ROWS = { room: 3, head: 78, first: 82, pitch: 80, query: 14, shipped: 34, rule: 54, letters: 52, each: 18, label: 470, from: 480, full: 320, count: 814, high: 8, top: 84, foot: 364, note: 322, practice: 342 };
// The line of a block, from its number and how far down in the block the line stands.
export const yOf = (block, down) => ROWS.first + ROWS.pitch * block + down;
// Where a closeness stands along the bars.
export const xOf = (close) => Math.round(ROWS.from + ROWS.full * close);
// A text that is longer than its place is cut, with three points where it was cut and no blank before them.
export const short = (text) => (text.length > ROWS.letters ? `${text.slice(0, ROWS.letters - 3).trimEnd()}...` : text);

// The drawable state at `elapsed` seconds: how many searches are there, for how many each way has given its
// result, for how many the closest words are shown, whether the bar is drawn, how much of each fading part is
// drawn, and the caption. The motion on the way there: how far each block's search, results and bars have come,
// each at the moment its block comes; how far each line of a bar has grown down and the practice bars from the
// left; and a ring that closes on the closest word of each search that the lower bar reads another way.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  // A part that is there or is not: from a moment of its beat on.
  const since = (kind, from) => beatIndex > indexOf_(kind) || (beatIndex === indexOf_(kind) && local >= from);
  const count = trace.searches.length;
  const each = (kind, from, span, duration = COME) => Array.from({ length: count }, (_, k) => state(kind, from + span * k / count, duration));
  const [rings, ring] = ringsFor(beat.kind, local);
  trace.searches.forEach((search, block) => search.low.read !== search.read && ring({ block }, INK, 'low', 0.4 + SWEEP));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    queries: Math.ceil(state('start', 0.4, 1.8) * count),
    shipped: Math.ceil(state('shipped', 0.4, 1.8) * count),
    shippedLine: state('shipped', 2.8, 0.5),
    close: Math.ceil(state('close', 0.4, 2.0) * count),
    bar: since('bar', 0.4),
    rule: Math.ceil(state('rule', 0.4, 1.8) * count),
    ruleLine: state('rule', 2.8, 0.5),
    low: state('low', 0.4, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    motion: { rings, queries: each('start', 0.4, 1.8), shipped: each('shipped', 0.4, 1.8), close: each('close', 0.4, 2, GROW), rule: each('rule', 0.4, 1.8),
      bar: state('bar', 0.4, SWEEP), low: state('low', 0.4, SWEEP), practice: state('practice', 0.4, GROW) },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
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
  // In motion a text rises DROP px into its place as it fades in; without motion it stands in its place.
  const m = scene.motion;
  const say = (alpha, text, x, y, color, align) => faded(alpha, () => label_(ctx, text, x, y + (m ? away(alpha) : 0), color, 10.5, align));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { searches, practice } = trace;
  const count = searches.length;
  const finds = (pages) => searches.filter((search) => search[pages].length > 0).length;
  const none = searches.filter((search) => search.read === null);
  label_(ctx, `${several(count, 'search', 'searches')} with a word that the index does not have: as shipped ${finds('shipped')} find a page, and with the rule ${finds('pages')}`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a search finds the pages that have every word of it; the longer a bar, the closer a word of the index is', X_NOTE, 50, DIM);

  // The heads, and the line of the bar. In motion the line grows down from the top, and the closest word of a search
  // that reaches the bar turns green once the line has gone past its bar; the line of the lower bar grows down too.
  label_(ctx, 'search', X_NOTE, ROWS.head);
  label_(ctx, 'closest words', ROWS.label, ROWS.head, DIM, 10.5, 'right');
  label_(ctx, 'how close', ROWS.from, ROWS.head);
  const down = ROWS.top + (ROWS.foot - ROWS.top) * ease(got(m, 'bar')), foot = yOf(count - 1, ROWS.rule);
  if (scene.bar) {
    bar(xOf(trace.bar), ROWS.top, 1, down - ROWS.top, INK);
    say(got(m, 'bar'), `the bar, ${two(trace.bar)}`, xOf(trace.bar) + 6, ROWS.head, INK);
  }
  faded(scene.low, () => bar(xOf(trace.low), ROWS.top, 1, (foot - ROWS.top) * ease(got(m, 'low')), DIM));
  say(scene.low, two(trace.low), xOf(trace.low), foot + 12, DIM, 'center');

  // A block for each search that has come; in motion its bars grow from the left.
  searches.slice(0, scene.queries).forEach((search, block) => {
    say(got(m?.queries, block), short(search.query), X_NOTE, yOf(block, ROWS.query), INK);
    if (block < scene.shipped) say(got(m?.shipped, block), short(`as shipped: ${shown(search.shipped)}`), X_NOTE, yOf(block, ROWS.shipped), RED);
    if (block < scene.rule) say(got(m?.rule, block), short(`the rule: ${shown(search.pages)}, ${search.note}`), X_NOTE, yOf(block, ROWS.rule), GREEN);
    if (block < scene.close) {
      const come = got(m?.close, block);
      search.close.forEach((one, place) => {
        const y = yOf(block, ROWS.query + ROWS.each * place);
        const read = scene.bar && place === 0 && search.read !== null && down >= y;
        say(come, one.word, ROWS.label, y, read ? GREEN : DIM, 'right');
        bar(ROWS.from, y - ROWS.high, (xOf(one.close) - ROWS.from) * ease(come), ROWS.high, read ? GREEN : DIM);
        say(come, two(one.close), ROWS.count, y, read ? GREEN : DIM);
      });
    }
  });

  // What a lower bar would do, and the practice variation with the words that are closest to its word.
  const lower = searches.filter((search) => search.low.read !== search.read);
  say(scene.low, lower.length
    ? `with a bar of ${two(trace.low)}: ${lower[0].low.note}, and its search finds ${shown(lower[0].low.pages)}${lower.length > 1 ? `; ${several(lower.length - 1, 'more word is', 'more words are')} read in another way too` : ''}`
    : `with a bar of ${two(trace.low)} every word is read as it is with the bar of ${two(trace.bar)}`, X_NOTE, ROWS.note, INK);
  say(scene.practice, `practice: ${practice.word}, and how close`, X_NOTE, ROWS.practice, AMBER);
  say(scene.practice, `practice: ${tied(practice) ? 'two words that are equally close' : (practice.close.length ? 'one word that is closest' : 'no word that is close enough')}`, X_NOTE, 364, AMBER);
  practice.close.forEach((one, place) => {
    const y = ROWS.practice + ROWS.each * place;
    say(scene.practice, one.word, ROWS.label, y, AMBER, 'right');
    faded(scene.practice, () => bar(ROWS.from, y - ROWS.high, (xOf(one.close) - ROWS.from) * ease(got(m, 'practice')), ROWS.high, AMBER));
    say(scene.practice, two(one.close), ROWS.count, y, AMBER);
  });
  if (m) drawRings(ctx, m.rings, ({ block }) => [ROWS.from, yOf(block, ROWS.query) - ROWS.high, xOf(searches[block].close[0].close) - ROWS.from, ROWS.high]);

  say(scene.shippedLine, `as shipped: ${finds('shipped')} of ${several(count, 'search finds', 'searches find')} a page, since a word that the index does not have is on no page`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${finds('pages')} of ${several(count, 'search finds', 'searches find')} a page${none.length ? `; ${joined(none.map((search) => search.unknown))} ${none.length === 1 ? 'has' : 'have'} no close word` : ''}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: as shipped ${practice.shipped.length ? `${practice.word} is read as ${practice.shipped[0]}` : `${practice.word} has no close word`}; with the change ${asked(practice)}`, X_NOTE, 422, AMBER);

  // The key.
  bar(30, 443, 18, 8, DIM);
  label_(ctx, 'how close a word of the index is', 54, 451);
  bar(300, 446, 18, 2, RED);
  label_(ctx, 'as shipped', 325, 451);
  bar(430, 443, 18, 8, GREEN);
  label_(ctx, 'at least as close as the bar', 455, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
