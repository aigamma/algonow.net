// The lesson's animation, without a DOM: the same plain, stem, stemmed, best
// and told as solution.py (and the stem of the practice answer), run on the
// same input (python/fixtures/search.json), recorded as a trace, laid out on
// a reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.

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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// At the top the pages, each with its words as written and, once the rule has read it, without their plural
// endings. Under them a line for each query: the query and what the search finds for it, and under each page how
// many words of the query the page has. Red is the search as shipped, green the search with the rule. A small box
// stands before the count of the page that is found, and a thin line under the page that the query is for.
export const X_NOTE = 28;
export const PAGES = { head: 72, top: 88, pitch: 15, text: 110, rule: 480 };
export const GRID = { head: 164, top: 184, pitch: 34, found: 250, left: 440, wide: 105, rule: 14, box: 6, boxLeft: 12, boxUp: 7, under: 19, underLeft: 14, underWide: 44 };
export const columnX = (place) => GRID.left + GRID.wide * place;
export const rowY = (place) => GRID.top + GRID.pitch * place;

// The drawable state at `elapsed` seconds: how many pages and queries are there, how many of each the rule has
// read, how many queries are searched again, how much of each fading part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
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
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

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
  const { trace } = scene;
  const size = trace.queries.length;
  const [word, old, fresh] = changed(trace);
  label_(ctx, `the right page for ${trace.found.shipped} of ${size} queries as written, and for ${trace.found.rule} of ${size} without the plural endings`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a query finds the page that has the most of its words; one rule reads the query and the pages', X_NOTE, 50, DIM);

  // The pages, as far as they have come: the name, the words as written, and the words without their plural
  // endings once the rule has read the page.
  label_(ctx, 'page', X_NOTE, PAGES.head);
  label_(ctx, 'its words as written', PAGES.text, PAGES.head);
  if (scene.cutPages > 0) label_(ctx, 'its words with the rule', PAGES.rule, PAGES.head);
  trace.pages.slice(0, scene.pages).forEach((page, place) => {
    const y = PAGES.top + PAGES.pitch * place;
    label_(ctx, page.name, X_NOTE, y, INK);
    label_(ctx, page.plain.join(' '), PAGES.text, y);
    if (place < scene.cutPages) label_(ctx, page.rule.join(' '), PAGES.rule, y, GREEN);
  });

  // The queries: what each finds as shipped, in red, with the count of every page, and under it the same with
  // the rule, in green. A box marks the page that is found, and a line the page that the query is for.
  if (scene.asked > 0) {
    label_(ctx, 'query', X_NOTE, GRID.head);
    label_(ctx, 'finds', GRID.found, GRID.head);
    trace.pages.forEach((page, place) => label_(ctx, page.name, columnX(place), GRID.head, INK));
  }
  trace.queries.slice(0, scene.asked).forEach((query, row) => {
    const y = rowY(row);
    label_(ctx, query.text, X_NOTE, y, INK);
    label_(ctx, query.shipped.told, GRID.found, y, RED);
    query.shipped.counts.forEach(([name, count], place) => {
      label_(ctx, String(count), columnX(place), y, RED);
      if (name === query.shipped.best[0]) bar(columnX(place) - GRID.boxLeft, y - GRID.boxUp, GRID.box, GRID.box, RED);
    });
    if (row < scene.cutQueries) label_(ctx, query.rule.words.join(' '), X_NOTE, y + GRID.rule, GREEN);
    if (row < scene.again) {
      label_(ctx, query.rule.told, GRID.found, y + GRID.rule, GREEN);
      query.rule.counts.forEach(([name, count], place) => {
        label_(ctx, String(count), columnX(place), y + GRID.rule, GREEN);
        if (name === query.rule.best[0]) bar(columnX(place) - GRID.boxLeft, y + GRID.rule - GRID.boxUp, GRID.box, GRID.box, GREEN);
      });
    }
  });
  faded(scene.wanted, () => trace.queries.forEach((query, row) => bar(columnX(trace.pages.findIndex((page) => page.name === query.wanted)) - GRID.underLeft, rowY(row) + GRID.under, GRID.underWide, 1, DIM)));

  // The practice variation, and the three results.
  say(scene.practiceLine, `practice: as shipped ${word} gives ${old}; with the answer it gives ${fresh}`, X_NOTE, 342, AMBER);
  say(scene.practiceLine, `practice: "${trace.practice.query}" finds ${told(trace.practice.shipped.best)} as shipped, and ${told(trace.practice.answer.best)} with the answer`, X_NOTE, 364, AMBER);
  say(scene.oldResult, `as written: the right page for ${trace.found.shipped} of ${size} queries, by ${wordsSaid(trace.most)} at most`, X_NOTE, 386, RED);
  say(scene.newResult, `with the rule on both sides: the right page for ${trace.found.rule} of ${size} queries`, X_NOTE, 404, GREEN);
  say(scene.practiceResult, 'practice: the ending es is cut after ss and after x', X_NOTE, 422, AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: the words as written', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: without plural endings', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
