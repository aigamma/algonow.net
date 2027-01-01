// The lesson's animation, without a DOM: the same scores, text_of, scored,
// matches and ranked as solution.py (and both versions of text_of of the
// practice variation), run on the same pages and query
// (python/fixtures/pages.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which
// the Python suite derives from the real functions, so the picture cannot
// drift.
import { ease, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// The characters that Python holds to be blanks, which are not in every case those of JavaScript.
const BLANKS = '\\t-\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
const GAP = new RegExp(`[${BLANKS}]`);
// The words of a text in small letters, as lower and then split without an argument give them in Python.
export const wordsOf = (text) => text.toLowerCase().split(GAP).filter((word) => word !== '');
// scores: a BM25 score for each text. A word of the query counts for more when few texts have it, for less each
// time it comes again, and for less in a text that is longer than the others. A word that the query has twice is
// looked at once, and a text without the word adds nothing, also when no text has a word.
export function scores(query, texts, k = 1.2, b = 0.75) {
  const lists = texts.map(wordsOf);
  const total = lists.reduce((sum, words) => sum + words.length, 0);
  const mean = total / lists.length;
  const rare = new Map();
  for (const word of wordsOf(query)) {
    const having = lists.filter((words) => words.includes(word)).length;
    rare.set(word, Math.log(1 + (lists.length - having + 0.5) / (having + 0.5)));
  }
  return lists.map((words) => {
    let score = 0;
    for (const [word, worth] of rare) {
      const count = words.filter((one) => one === word).length;
      if (count) score += worth * count * (k + 1) / (count + k * (1 - b + b * words.length / mean));
    }
    return score;
  });
}
// A list with one text in it, times a number, as Python makes it: no item for 0 or less, and only a whole number
// will do.
const copies = (text, times) => {
  const count = typeof times === 'boolean' ? Number(times) : times;
  if (!Number.isInteger(count)) throw named('TypeError', "can't multiply sequence by non-int");
  return Array(Math.max(0, count)).fill(text);
};
// The parts of a text with one blank between them. Only texts can be joined.
const joinAll = (parts) => {
  if (parts.some((part) => typeof part !== 'string')) throw named('TypeError', 'sequence item: expected str instance');
  return parts.join(' ');
};
// What a page or a dictionary of weights has under a key, and the error of Python when it has no such key.
const under = (thing, key) => { if (!Object.hasOwn(thing, key)) throw named('KeyError', key); return thing[key]; };
// text_of: one text for a page, which is its title, weight times, and then its body.
export function textOf(page, weight) {
  const title = copies(under(page, 'title'), weight);
  return joinAll([...title, under(page, 'body')]);
}
// text_of as the practice variation ships it: the title and the body, each as often as its weight says, and no
// other field.
export function shippedText(page, weights) {
  const part = (field) => { const text = under(page, field); return copies(text, under(weights, field)); };
  return joinAll([...part('title'), ...part('body')]);
}
// text_of as the answer of the practice variation has it: every field that has a weight, as often as the weight
// says, and no word for a field that the page lacks. (A weight whose name is a whole number would come first here,
// where Python keeps the order in which the weights were written; the words of the text are the same.)
export function fieldsText(page, weights) {
  const parts = [];
  for (const [field, times] of Object.entries(weights)) parts.push(...copies(Object.hasOwn(page, field) ? page[field] : '', times));
  return joinAll(parts);
}
// scored: the score of each page, with a word of its title counted weight times. A weight of 1 is what shipped.
export const scored = (query, pages, weight) => scores(query, pages.map((page) => textOf(page, weight)));
// matches: how often the words of the query come in a text, each word of the query looked at once, and how many
// words the text has.
export function matches(query, text) {
  const words = wordsOf(text);
  let found = 0;
  for (const word of new Set(wordsOf(query))) found += words.filter((one) => one === word).length;
  return [found, words.length];
}
// ranked: the titles of the pages, the best score first, and the earlier page first of two with the same score,
// since sort keeps the order of what it finds equal.
export function ranked(pages, values) {
  if (values.length > pages.length) throw named('IndexError', 'list index out of range');
  const places = values.map((value, place) => place).sort((a, b) => values[b] - values[a]);
  return places.map((place) => under(pages[place], 'title'));
}
// A number kept to nine digits.
export const nine = (value) => Number(value.toPrecision(9));
const lengthOf = (text) => [...text].length;

// The room of the picture: rows for eight pages, titles of seventeen characters, a query of twenty, a weight up to
// nine, texts of fewer than a thousand words, and three fields in the practice variation.
export const ROOM = { pages: 8, title: 17, query: 20, weight: 9, words: 999, fields: 3, field: 6 };

export function buildTrace(data) {
  const { query, weight, pages, practice } = data;
  if (pages.length === 0 || pages.length > ROOM.pages) throw named('ValueError', `one to ${ROOM.pages} pages`);
  if (!Number.isInteger(weight) || weight < 1 || weight > ROOM.weight) throw named('ValueError', `a weight is a whole number from 1 to ${ROOM.weight}`);
  if (wordsOf(query).length === 0 || lengthOf(query) > ROOM.query) throw named('ValueError', `a query has a word, and ${ROOM.query} characters at most`);
  const titled = (list) => list.every((page) => typeof page.title === 'string' && lengthOf(page.title) > 0 && lengthOf(page.title) <= ROOM.title) && new Set(list.map((page) => page.title)).size === list.length;
  if (!titled(pages) || !titled(practice.pages)) throw named('ValueError', `every page has a title of its own, of ${ROOM.title} characters at most`);
  const shipped = scored(query, pages, 1);
  const counted = scored(query, pages, weight);
  if (Math.max(...shipped) <= 0) throw named('ValueError', 'a word of the query stands on a page');
  const side = (asked, text, value) => { const [found, words] = matches(asked, text); return { matches: found, words, score: nine(value) }; };
  const rows = pages.map((page, place) => ({ title: page.title, shipped: side(query, textOf(page, 1), shipped[place]), rule: side(query, textOf(page, weight), counted[place]) }));
  if (rows.some((row) => row.rule.words > ROOM.words)) throw named('ValueError', `a text has ${ROOM.words} words at most`);
  const fields = Object.entries(practice.weights);
  if (practice.pages.length === 0 || fields.length === 0 || fields.length > ROOM.fields || fields.some(([field, times]) => lengthOf(field) === 0 || lengthOf(field) > ROOM.field || !Number.isInteger(times) || times < 0 || times > ROOM.weight)) {
    throw named('ValueError', `the practice variation has a page, and one to ${ROOM.fields} fields with a name of ${ROOM.field} characters at most and a weight from 0 to ${ROOM.weight}`);
  }
  const last = practice.pages[practice.pages.length - 1];
  const one = (write) => {
    const found = scores(practice.query, practice.pages.map((page) => write(page, practice.weights)));
    const order = ranked(practice.pages, found);
    return { scores: found.map(nine), order, place: order.indexOf(last.title) + 1, ...side(practice.query, write(last, practice.weights), found[found.length - 1]) };
  };
  const firsts = [];
  for (let times = 1; times <= weight; times += 1) firsts.push(ranked(pages, scored(query, pages, times))[0]);
  return { query, weight, pages: rows, shipped: ranked(pages, shipped), rule: ranked(pages, counted), firsts, practice: { weights: practice.weights, shipped: one(shippedText), answer: one(fieldsText) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The pages and their matches, the scores as shipped, why the short
// text wins, the title written several times, the scores with the rule, the weight as a dial, and the practice
// variation.
const DURATION = { pages: 4.2, shipped: 4.2, why: 4.4, rule: 4.2, counted: 4.4, dial: 4.4, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// How often the words of the query stand in a text, in words: 4 matches in 61 words.
export const matchesSaid = (side) => `${side.matches === 0 ? 'no match' : several(side.matches, 'match', 'matches')} in ${several(side.words, 'word', 'words')}`;
// A score as the lesson prints it.
export const two = (value) => value.toFixed(2);
// The row of the page that comes first as shipped, and of the one that comes first with the rule.
export const firstRows = (trace) => [trace.pages.find((row) => row.title === trace.shipped[0]), trace.pages.find((row) => row.title === trace.rule[0])];
// What the weights up to that of the lesson do to the first page, in words.
export function dialSaid(trace) {
  const { firsts, weight } = trace;
  const changes = firsts.filter((title, place) => place > 0 && title !== firsts[place - 1]).length;
  if (weight === 1) return 'a weight of 1 is what shipped';
  if (changes === 0) return `up to a weight of ${weight} the first page is ${firsts[0]}`;
  if (changes > 1) return `the first page changes ${changes} times between a weight of 1 and a weight of ${weight}`;
  const still = firsts.findIndex((title) => title !== firsts[0]);
  return `up to a weight of ${still} the first page is still ${firsts[0]}; from ${still + 1} on it is ${firsts[still]}`;
}
// The weights of the practice variation, in words: title 5, body 1 and tags 3.
export const weightsSaid = (weights) => joined(Object.entries(weights).map(([field, times]) => `${field} ${times}`));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { query, weight, pages, practice } = trace;
  const [first, best] = firstRows(trace);
  const same = first === best;
  const last = practice.shipped.order.length;
  push('pages', `${several(pages.length, 'page', 'pages')} and the query "${query}". As shipped a page is one text: its title, and then its body. A match is a word of the query in that text: ${best.title} has ${matchesSaid(best.shipped)}${same ? '' : `, and ${
    first.title} ${matchesSaid(first.shipped)}`}.`);
  push('shipped', `BM25 gives each text one score. A match counts for less each time the word comes again, and the length of a text is held against it: ${first.title} scores ${two(first.shipped.score)}${same ? '' : `, and ${best.title} ${
    two(best.shipped.score)}`}.`);
  push('why', `So ${first.title} comes first${same ? '' : `, before ${best.title}`}. In the one text the words of a title count like any other words, and a title cannot make up for a long body.`);
  push('rule', `The rule writes the title into the text ${weight === 1 ? 'once, which is what shipped' : `${weight} times, so that a word of the title counts ${weight} times`}: ${best.title} has ${matchesSaid(best.rule)}${same ? '' : `, and ${first.title} ${
    matchesSaid(first.rule)}`}.`);
  push('counted', `The same formula scores the new texts: ${best.title} ${two(best.rule.score)}${same ? `. ${best.title} is first, as before.` : `, and ${first.title} ${two(first.rule.score)}. ${
    best.title} comes first, and one score still judges a page by its title and its body together.`}`);
  push('dial', `The weight is a dial: ${dialSaid(trace)}. However often a word comes, it adds less than a ceiling, so a title can lift a page and cannot count for everything.`);
  push('practice', `Practice variation: each field has a weight, ${weightsSaid(practice.weights)}. As shipped only the title and the body are read, and ${practice.shipped.order[practice.shipped.place - 1]} is number ${practice.shipped.place} of ${
    last}; with every field that has a weight it is number ${practice.answer.place}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// A row for each page: its title; as shipped, its matches, a bar for its score, and the score; and the same with
// the rule. The longest bar is that of the best score of all, so that the two sides can be compared.
export const X_NOTE = 28;
export const ROWS = { head: 86, first: 108, pitch: 20, page: 28, count: 164, bar: 236, rule: 490, ruleBar: 562, wide: 150, high: 9, letter: 7, lines: [276, 294, 312] };
export const yOf = (row) => ROWS.first + ROWS.pitch * row;
// The matches of a text as the table has them, with the numbers in columns: " 4 of  61".
export const countSaid = (side) => `${String(side.matches).padStart(2)} of ${String(side.words).padStart(3)}`;
// The best score of all pages, as shipped or with the rule: the score of the longest bar.
export const topOf = (trace) => Math.max(...trace.pages.map((row) => Math.max(row.shipped.score, row.rule.score)));

// The drawable state at `elapsed` seconds: how many rows of each column are there, how far the bars have grown,
// how much of each fading part is drawn, and the caption.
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
  // Rings close where the captions point, red on the side as shipped and green on the side of the rule, as the key
  // colors the two: on the matches of the page that comes first with the rule and of the page that comes first as
  // shipped, in the order the caption names them, once every row has come; on their scores as shipped once the scores
  // stand; on the word first as shipped; on the matches of both pages with the rule; and on the word first with the
  // rule. A ring stands 3 px around a text at 6.3 px a character, from 11 px over its foot to 3 px under it.
  const [rings, ring] = ringsFor(beat.kind, local), [first, best] = firstRows(trace), same = first === best, top = topOf(trace);
  const around = (x, page, text) => ({ box: [x - 3, yOf(trace.pages.indexOf(page)) - 11, 6.3 * text.length + 6, 14] });
  const valueAt = (x, side) => x + ROWS.wide * side.score / top + 6, firstAt = (x, side) => valueAt(x, side) + 6 + ROWS.letter * two(side.score).length;
  ring(around(ROWS.count, best, countSaid(best.shipped)), RED, 'pages', 3.0);
  if (!same) ring(around(ROWS.count, first, countSaid(first.shipped)), RED, 'pages', 3.4);
  ring(around(valueAt(ROWS.bar, first.shipped), first, two(first.shipped.score)), RED, 'shipped', 2.8);
  if (!same) ring(around(valueAt(ROWS.bar, best.shipped), best, two(best.shipped.score)), RED, 'shipped', 3.2);
  ring(around(firstAt(ROWS.bar, first.shipped), first, 'first'), RED, 'why', 0.9);
  ring(around(ROWS.rule, best, countSaid(best.rule)), GREEN, 'rule', 3.0);
  if (!same) ring(around(ROWS.rule, first, countSaid(first.rule)), GREEN, 'rule', 3.4);
  ring(around(firstAt(ROWS.ruleBar, best.rule), best, 'first'), GREEN, 'counted', 3.0);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    rows: Math.ceil(state('pages', 0.4, 2.4) * trace.pages.length),
    shippedBars: state('shipped', 0.4, 1.6),
    shippedValues: since('shipped', 2.2),
    shippedFirst: since('why', 0.4),
    shippedWhy: state('why', 1.0, 0.5),
    shippedLine: state('why', 2.6, 0.5),
    ruleRows: Math.ceil(state('rule', 0.4, 2.4) * trace.pages.length),
    ruleBars: state('counted', 0.4, 1.6),
    ruleValues: since('counted', 2.2),
    ruleFirst: since('counted', 2.6),
    ruleWhy: state('counted', 2.8, 0.5),
    ruleLine: state('counted', 3.4, 0.5),
    dial: state('dial', 0.6, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    // In motion: how far the rows of each side have come, one after another, at the pace at which they come at rest; how
    // far the scores and each word first have faded in, where at rest they stand whole as they come; and the rings.
    motion: { rows: state('pages', 0.4, 2.4) * trace.pages.length, values: state('shipped', 2.2, 0.4), first: state('why', 0.4, 0.4),
      ruleRows: state('rule', 0.4, 2.4) * trace.pages.length, ruleValues: state('counted', 2.2, 0.4), ruleFirst: state('counted', 2.6, 0.4), rings },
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
  const say = (alpha, text, x, y, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color);
    ctx.globalAlpha = 1;
  };
  // In motion a text that fades in rises DROP px into its place as it does, and a text that comes fades and rises in as
  // it comes, where at rest it stands whole.
  const m = scene.motion;
  const rise = (alpha, text, x, y, color) => say(alpha, text, x, y + (m ? away(alpha) : 0), color);
  const come = (p, text, x, y, color) => (m ? say(p, text, x, y + away(p), color) : label_(ctx, text, x, y, color));
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { query, weight, pages, practice } = trace;
  const [first, best] = firstRows(trace);
  const same = first === best;
  const top = topOf(trace);
  label_(ctx, `as shipped ${first.title} is first for "${query}"${same ? ', and with the rule as well' : `; with the rule, ${best.title}`}`, X_NOTE, 30, INK, 13);
  label_(ctx, 'one score for a page: BM25 counts the words of the query in its text and holds the length of the text against it', X_NOTE, 50, DIM);

  // The pages: as shipped, their matches, a bar for the score, and the score; then the same with the rule.
  label_(ctx, 'page', ROWS.page, ROWS.head);
  label_(ctx, 'as shipped: matches, and score', ROWS.count, ROWS.head, RED);
  if (scene.ruleRows > 0) come(m ? clamp01(m.ruleRows) : 1, `the title ${several(weight, 'time', 'times')}: matches, and score`, ROWS.rule, ROWS.head, GREEN);
  // One side of a row: the bar as far as it has grown, the score when the bar is full, and a word for the first page.
  // In motion the bar grows with an ease, where at rest it grows at an even pace, and the score and the word come.
  const scoreOf = (side, row, x, grown, values, isFirst, color, valueP, firstP) => {
    const wide = ROWS.wide * side.score / top;
    if (grown > 0 && wide > 0) bar(x, yOf(row) - ROWS.high + 1, wide * (m ? ease(grown) : grown), ROWS.high, color);
    if (values) come(valueP, two(side.score), x + wide + 6, yOf(row), side.score > 0 ? INK : DIM);
    if (isFirst) come(firstP, 'first', x + wide + 12 + ROWS.letter * two(side.score).length, yOf(row), color);
  };
  // In motion each row fades and rises into its place as it comes, where at rest it stands whole as soon as it comes.
  pages.slice(0, scene.rows).forEach((row, place) => {
    const p = m ? clamp01(m.rows - place) : 1, lift = m ? away(p) : 0;
    ctx.globalAlpha = p;
    label_(ctx, row.title, ROWS.page, yOf(place) + lift, INK);
    label_(ctx, countSaid(row.shipped), ROWS.count, yOf(place) + lift, row.shipped.matches > 0 ? INK : DIM);
    ctx.globalAlpha = 1;
    scoreOf(row.shipped, place, ROWS.bar, scene.shippedBars, scene.shippedValues, scene.shippedFirst && row === first, RED, m ? m.values : 1, m ? m.first : 1);
  });
  pages.slice(0, scene.ruleRows).forEach((row, place) => {
    const p = m ? clamp01(m.ruleRows - place) : 1;
    ctx.globalAlpha = p;
    label_(ctx, countSaid(row.rule), ROWS.rule, yOf(place) + (m ? away(p) : 0), row.rule.matches > 0 ? INK : DIM);
    ctx.globalAlpha = 1;
    scoreOf(row.rule, place, ROWS.ruleBar, scene.ruleBars, scene.ruleValues, scene.ruleFirst && row === best, GREEN, m ? m.ruleValues : 1, m ? m.ruleFirst : 1);
  });

  // Why each page is first, the weight as a dial, the practice variation, and the three results.
  rise(scene.shippedWhy, `as shipped ${first.title} is first: ${matchesSaid(first.shipped)}${same ? '' : `; ${best.title} has ${matchesSaid(best.shipped)}`}`, X_NOTE, ROWS.lines[0], RED);
  rise(scene.ruleWhy, `with the title ${several(weight, 'time', 'times')} ${best.title} is first: ${matchesSaid(best.rule)}${same ? '' : `; ${first.title} has ${matchesSaid(first.rule)}`}`, X_NOTE, ROWS.lines[1], GREEN);
  rise(scene.dial, dialSaid(trace), X_NOTE, ROWS.lines[2], DIM);
  const followed = practice.shipped.order[practice.shipped.place - 1];
  const hits = (side) => (side.matches === 0 ? 'no match' : several(side.matches, 'match', 'matches'));
  rise(scene.practice, `practice: a weight for each field: ${weightsSaid(practice.weights)}; as shipped only the title and the body are read`, X_NOTE, 342, AMBER);
  rise(scene.practice, `practice: ${followed}: ${hits(practice.shipped)}, number ${practice.shipped.place} of ${practice.shipped.order.length} as shipped; ${hits(practice.answer)}, number ${practice.answer.place} with every field written`, X_NOTE, 364, AMBER);
  rise(scene.shippedLine, `as shipped: the title counts once, and the first page is ${first.title}`, X_NOTE, 386, RED);
  rise(scene.ruleLine, `with the rule: the title counts ${several(weight, 'time', 'times')}, and the first page is ${best.title}`, X_NOTE, 404, GREEN);
  rise(scene.practiceLine, 'practice: every field that has a weight is written into the text, as often as its weight says', X_NOTE, 422, AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: the title once', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: the title several times', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
  // The rings of the scene, over everything.
  if (m) drawRings(ctx, m.rings, (each) => each.box);
}
