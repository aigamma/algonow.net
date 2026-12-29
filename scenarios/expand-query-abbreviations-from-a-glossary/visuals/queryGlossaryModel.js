// The lesson's animation, without a DOM: the same words, once, expand, holds,
// score, and search as solution.py (and the expand of the practice answer),
// run on the same pages, glossary, and queries (python/fixtures/queries.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.
import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const MARKS = '.,:;?!()';

// words: the words of a text in small letters, without the marks around them.
export function words(text) {
  const out = [];
  for (let word of text.toLowerCase().split(/[ \t\n\r\v\f]+/)) {
    while (word !== '' && MARKS.includes(word[0])) word = word.slice(1);
    while (word !== '' && MARKS.includes(word[word.length - 1])) word = word.slice(0, -1);
    if (word !== '') out.push(word);
  }
  return out;
}

// once: the items in their order, each kept the first time only.
export function once(items) {
  const out = [];
  for (const item of items) if (!out.includes(item)) out.push(item);
  return out;
}

// expand: the long form of each typed word that the glossary knows. A glossary may give one long form or a list of them (the practice variation).
export function expand(typed, glossary) {
  const added = [];
  for (const word of typed) {
    if (Object.hasOwn(glossary, word)) for (const phrase of [].concat(glossary[word])) added.push(phrase);
  }
  return once(added);
}

// holds: whether a page holds a phrase, its words one after another.
export const holds = (pageWords, phrase) => ` ${pageWords.join(' ')} `.includes(` ${phrase} `);

// score: one point for each typed word that the page holds, and `addedPoints` for each added long form that it holds as a phrase.
export function score(typed, added, pageWords, addedPoints) {
  let points = 0;
  for (const word of typed) if (pageWords.includes(word)) points += 1;
  for (const phrase of added) if (holds(pageWords, phrase)) points += addedPoints;
  return points;
}

// search: the pages with a score above zero as [page, score] pairs, the best first, and by id for two pages with one score.
export function search(query, pages, glossary, addedPoints) {
  const typed = once(words(query));
  const added = expand(typed, glossary);
  const found = [];
  for (const [page, text] of pages) {
    const points = score(typed, added, words(text), addedPoints);
    if (points > 0) found.push([page, points]);
  }
  return found.sort((one, other) => other[1] - one[1] || (one[0] < other[0] ? -1 : (one[0] > other[0] ? 1 : 0)));
}

const firstRight = (queries, pages, glossary, addedPoints) => queries.filter(([query, answer]) => {
  const found = search(query, pages, glossary, addedPoints);
  return found.length > 0 && found[0][0] === answer;
}).length;

export function buildTrace(data) {
  const { added: addedPoints, pages, glossary, queries, practiceGlossary } = data;
  const texts = Object.fromEntries(pages);
  const rows = queries.map(([query, answer]) => {
    const typed = search(query, pages, {}, addedPoints);
    const found = search(query, pages, glossary, addedPoints);
    return { query, answer, added: expand(once(words(query)), glossary), typed, glossary: found,
      typedRight: typed.length > 0 && typed[0][0] === answer, glossaryRight: found.length > 0 && found[0][0] === answer };
  });
  const exampleQuery = 'pto rules';
  const typedWords = once(words(exampleQuery));
  const addedPhrases = expand(typedWords, glossary);
  const example = search(exampleQuery, pages, {}, addedPoints).map(([page]) => {
    const pageWords = words(texts[page]);
    return { page, text: texts[page], typed: typedWords.filter((word) => pageWords.includes(word)), added: addedPhrases.filter((phrase) => holds(pageWords, phrase)),
      points: score(typedWords, addedPhrases, pageWords, addedPoints) };
  });
  const results = Object.fromEntries(queries.map(([query]) => [query, search(query, pages, practiceGlossary, addedPoints)]));
  return {
    added: addedPoints,
    queries: rows,
    typedRight: firstRight(queries, pages, {}, addedPoints),
    glossaryRight: firstRight(queries, pages, glossary, addedPoints),
    typedFound: rows.reduce((sum, row) => sum + row.typed.length, 0),
    glossaryFound: rows.reduce((sum, row) => sum + row.glossary.length, 0),
    example: { query: exampleQuery, pages: example },
    practice: { forms: Object.values(practiceGlossary).reduce((sum, forms) => sum + forms.length, 0), found: Object.values(results).reduce((sum, found) => sum + found.length, 0),
      right: firstRight(queries, pages, practiceGlossary, addedPoints), results },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The queries, the long forms
// that are added, the pages found as typed, the pages found with the
// glossary, the points of two pages, the totals, and the practice variation.
const DURATION = { intro: 4.2, glossary: 4.4, shipped: 4.6, rule: 4.6, score: 4.6, totals: 4.2, practice: 4.4 };

const points = (value) => value.toFixed(1);
const plural = (count, one, many) => (count === 1 ? one : many);
// The three lines of the results, as shipped, with the glossary, and of the practice, for a trace or a scene, which
// carry the same counts.
export function linesOf(of) {
  const rows = of.queries.length;
  const nothing = of.queries.filter((row) => row.typed.length === 0).length;
  const other = of.queries.filter((row) => row.typed.length > 0 && !row.typedRight).length;
  return [`as typed: ${of.typedRight} of ${rows} queries have their page first; ${nothing} find nothing, and ${other} ${plural(other, 'finds', 'find')} another page first`,
    `with the glossary: ${of.glossaryRight} of ${rows} have their page first; a typed word counts 1, and an added long form ${of.added} as a phrase`,
    `practice: with all ${of.practice.forms} long forms of the glossary, the ${rows} queries find ${of.practice.found} pages, where one long form each found ${of.glossaryFound}`];
}
// The parts of the points of a page for the query of the example: a typed word counts 1, an added long form `added`.
export const partsOf = (page, added) => page.typed.map((word) => `${word} 1`).concat(page.added.map((phrase) => `${phrase} ${added}`));

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const total = trace.queries.length;
  const expanded = trace.queries.filter((row) => row.added.length > 0).length;
  const nothing = trace.queries.filter((row) => row.typed.length === 0).length;
  const other = trace.queries.filter((row) => row.typed.length > 0 && !row.typedRight).length;
  const [low, high] = trace.example.pages;
  push('intro', `${total} queries, as staff typed them. ${expanded} of them hold an abbreviation that the handbook mostly writes out.`);
  push('glossary', `Each typed word is looked up in the glossary, and its long form is added to the query: ${expanded} of the ${total} queries get one.`);
  push('shipped', `As typed: ${nothing} queries find nothing, and ${other} ${plural(other, 'finds', 'find')} another page first. ${trace.typedRight} of ${total} have their page first.`);
  push('rule', `With the glossary, an added long form has to stand in the page as a phrase, and it counts ${trace.added}. ${trace.glossaryRight} of ${total} queries have their page first.`);
  push('score', `For ${trace.example.query}: ${low.page} holds ${low.typed.join(' and ')}, ${points(low.points)}. ${high.page} holds ${high.typed.join(' and ')} and the phrase ${high.added.join(' and ')}: ${points(high.points)}, so it stands first.`);
  push('totals', `Pages found for the ${total} queries: ${trace.typedFound} as typed, ${trace.glossaryFound} with the glossary. What was typed still stands before what was added.`);
  push('practice', `Practice variation: a word can have several long forms. With all ${trace.practice.forms} of them, the ${total} queries find ${trace.practice.found} pages.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a row drops into its place (or a line of text rises), and how far a ring closes in.
export const DROP = 8, CLOSE_IN = 6;
// Seconds: the drop of a row, and the closing and the fading of a ring.
const LAND = 0.35, RING_CLOSE = 0.3, RING_FADE = 0.4;

// The drawable state at `elapsed` seconds: how many rows of each part are drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const rows = trace.queries.length;

  // The motion, all of it on the way to the picture that the fields below describe: each row of a column drops into its
  // place as it fades in, at the moment the scene writes it, and so does each line of the points; each line of the
  // results rises in as it fades in; and rings close on the words, the boxes, and the columns that make the point of a
  // step, and fade once they have made it.
  const rings = [];
  const ringOn = (spec, color, kind, from, goneAt) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  // A part of a line of text, `pad` px out, after the text before it; the box of the first page of a list, 2 px out; and
  // a column of lists, 4 px out. Each ring is measured where it is drawn.
  const part = (x, y, before, text, pad) => ({ kind: 'part', x, y, before, text, pad });
  const chip = (x, place) => ({ kind: 'chip', x, y: rowY(place) });
  const column = (x, lists) => ({ kind: 'column', x, top: rowY(0), bottom: rowY(rows - 1), lists: lists.map((found) => ({ found: found.length, rest: found.slice(1).map(([page, value]) => `${page} ${points(value)}`).join(', ') })) });
  // A row of a column begins to come when the scene's count of rows passes it.
  const comes = (from, span, length, place) => from + span * place / length;
  const sequence = (kind, from, span, length) => Array.from({ length }, (_, place) => state(kind, comes(from, span, length, place), LAND));
  // The queries: once they stand, each abbreviation that the glossary knows, word by word, in turn.
  const glossary = data.glossary;
  const known = trace.queries.flatMap((row, place) => row.query.split(' ').map((token, at, tokens) => [token, tokens.slice(0, at).map((one) => `${one} `).join('')])
    .filter(([token]) => words(token).some((word) => Object.hasOwn(glossary, word))).map(([token, before]) => part(X_QUERY, rowY(place) + 15, before, token, 2)));
  const gap = Math.min(0.12, 0.8 / Math.max(1, known.length));
  known.forEach((spec, k) => ringOn(spec, INK, 'intro', 2.45 + gap * k, 2.85 + gap * k));
  // As typed: each query that finds nothing, or another page first, once its row is in place; and then what the line says
  // of them, if there are any.
  trace.queries.forEach((row, place) => {
    const from = comes(0.6, 2.0, rows, place) + LAND + 0.05;
    if (row.typed.length === 0) ringOn(part(X_TYPED, rowY(place) + 15, '', 'nothing', 2), RED, 'shipped', from, from + 0.4);
    else if (!row.typedRight) ringOn(chip(X_TYPED, place), RED, 'shipped', from, from + 0.4);
    // With the glossary: each query that it puts right, and any that it still gets wrong, once its row is in place.
    if (row.glossary.length === 0) ringOn(part(X_RULE, rowY(place) + 15, '', 'nothing', 2), RED, 'rule', from, from + 0.4);
    else if (!row.glossaryRight) ringOn(chip(X_RULE, place), RED, 'rule', from, from + 0.4);
    else if (!row.typedRight) ringOn(chip(X_RULE, place), GREEN, 'rule', from, from + 0.4);
  });
  const [shippedText, ruleText, practiceText] = linesOf(trace), cut = shippedText.indexOf('; ') + 2;
  if (trace.typedRight < rows) ringOn(part(X_QUERY, 372, shippedText.slice(0, cut), shippedText.slice(cut), 2), RED, 'shipped', 3.75, 4.1);
  ringOn(part(X_QUERY, 390, 'with the glossary: ', ruleText.slice('with the glossary: '.length, ruleText.indexOf(';')), 2), GREEN, 'rule', 3.75, 4.1);
  // The points: the added long form that each page holds, once both lines stand; then the first page of the query of
  // the example, with the glossary.
  trace.example.pages.forEach((page, place) => {
    const parts = partsOf(page, trace.added);
    page.added.forEach((phrase, k) => {
      const at = page.typed.length + k;
      ringOn(part(X_POINTS, EXAMPLE_TOP + place * 20 + 4, parts.slice(0, at).map((one) => `${one} + `).join(''), parts[at], 2), GREEN, 'score', 2.1, 2.5);
    });
  });
  const example = trace.queries.findIndex((row) => row.query === trace.example.query);
  if (example >= 0 && trace.queries[example].glossary.length > 0) ringOn(chip(X_RULE, example), trace.queries[example].glossaryRight ? GREEN : RED, 'score', 3.0, 3.4);
  // The totals: the pages that each column finds, as typed and then with the glossary.
  ringOn(column(X_TYPED, trace.queries.map((row) => row.typed)), RED, 'totals', 0.6, 1.4);
  ringOn(column(X_RULE, trace.queries.map((row) => row.glossary)), GREEN, 'totals', 1.8, 2.6);
  // The practice: what it changes, and what that comes to.
  const comma = practiceText.indexOf(', '), where = practiceText.indexOf(', where');
  ringOn(part(X_QUERY, 408, 'practice: ', practiceText.slice('practice: '.length, comma), 2), AMBER, 'practice', 1.2, 1.6);
  ringOn(part(X_QUERY, 408, practiceText.slice(0, comma + 2), practiceText.slice(comma + 2, where), 2), AMBER, 'practice', 2.1, 2.5);
  const motion = { rings,
    listed: sequence('intro', 0.4, 1.6, rows),
    added: sequence('glossary', 0.6, 1.8, rows),
    typed: sequence('shipped', 0.6, 2.0, rows),
    ruled: sequence('rule', 0.6, 2.0, rows),
    score: sequence('score', 0.6, 1.4, trace.example.pages.length),
    texts: { shippedLine: state('shipped', 3.2, 0.5), ruleLine: state('rule', 3.2, 0.5), practiceLine: state('practice', 0.6, 0.5) } };

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, added: trace.added, queries: trace.queries, example: trace.example, practice: trace.practice, motion,
    typedRight: trace.typedRight, glossaryRight: trace.glossaryRight, typedFound: trace.typedFound, glossaryFound: trace.glossaryFound,
    listed: state('intro', 0.4, 1.6) * rows,
    addedRows: state('glossary', 0.6, 1.8) * rows,
    typedRows: state('shipped', 0.6, 2.0) * rows,
    ruleRows: state('rule', 0.6, 2.0) * rows,
    scoreLines: state('score', 0.6, 1.4) * trace.example.pages.length,
    shippedLine: state('shipped', 3.2, 0.5),
    ruleLine: state('rule', 3.2, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_QUERY = 28, X_ADDED = 150, X_TYPED = 400, X_RULE = 640, CHIP = 70, ROW_TOP = 74, ROW = 24, X_POINTS = 560, EXAMPLE_TOP = 300;
export const rowY = (place) => ROW_TOP + place * ROW;

// The width of a text: measured by the canvas where it can measure, and counted in signs where it cannot.
export const CHAR = 6.3;
export const widthOf = (ctx, text) => { ctx.font = `10.5px ${MONO}`; return ctx.measureText(text)?.width ?? [...text].length * CHAR; };
// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], listed: [], added: [], typed: [], ruled: [], score: [], texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
// The box of a ring: the box of a first page, 2 px out; a column of lists, from the left of its boxes to the right of
// its longest list, 4 px out; or a part of a line of text, from the left of its first sign to the right of its last,
// `pad` px out.
function boxOf(ctx, ring) {
  if (ring.kind === 'chip') return [ring.x - 2, ring.y + 1, CHIP + 4, 22];
  if (ring.kind === 'column') {
    const right = Math.max(...ring.lists.map((list) => (list.found === 0 ? widthOf(ctx, 'nothing') : CHIP + (list.rest === '' ? 0 : 8 + widthOf(ctx, list.rest)))));
    return [ring.x - 4, ring.top - 1, right + 8, ring.bottom - ring.top + 26];
  }
  const left = ring.x + widthOf(ctx, ring.before);
  return [left - ring.pad, ring.y - 11, widthOf(ctx, ring.text) + 2 * ring.pad, 15];
}

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The pages found for one query: the first in a box, green when it is the page that answers the query and red when it is another, and the rest beside it.
function results(ctx, found, right, x, y) {
  if (found.length === 0) {
    label(ctx, 'nothing', x, y + 15, RED);
    return;
  }
  ctx.fillStyle = right ? GREEN : RED;
  ctx.fillRect(x, y + 3, CHIP, 18);
  label(ctx, `${found[0][0]} ${points(found[0][1])}`, x + CHIP / 2, y + 16, BG, 10.5, 'center');
  const rest = found.slice(1).map(([page, value]) => `${page} ${points(value)}`).join(', ');
  if (rest !== '') label(ctx, rest, x + CHIP + 8, y + 15, DIM);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const m = scene.motion || REST;
  // A text that drops into its place as it fades in: at 1 it is in its place, in full.
  const put = (progress, text, x, y, color) => {
    if (progress <= 0) return;
    ctx.globalAlpha = progress;
    label(ctx, text, x, y - away(progress), color);
    ctx.globalAlpha = 1;
  };
  // How far a row or a line of the points still has to drop, and a line of the results to rise.
  const fall = (list, place) => away(got(list, place));
  const rise = (key) => away(got(m.texts, key));
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const rows = scene.queries.length;
  label(ctx, 'eight queries: the pages found as typed, and with the long forms of the glossary', X_QUERY, 30, INK, 13);
  label(ctx, 'query', X_QUERY, 62, DIM);
  if (scene.addedRows > 0) put(got(m.added, 0), 'added from the glossary', X_ADDED, 62, DIM);
  if (scene.typedRows > 0) put(got(m.typed, 0), 'as typed', X_TYPED, 62, DIM);
  if (scene.ruleRows > 0) put(got(m.ruled, 0), 'with the glossary', X_RULE, 62, DIM);

  scene.queries.forEach((row, place) => {
    const appear = clamp01(scene.listed - place);
    if (appear <= 0) return;
    const y = rowY(place);
    say(appear, row.query, X_QUERY, y + 15 - fall(m.listed, place), INK);
    say(clamp01(scene.addedRows - place), row.added.length > 0 ? `+ ${row.added.join(', ')}` : 'nothing to add', X_ADDED, y + 15 - fall(m.added, place), DIM);
    const typed = clamp01(scene.typedRows - place);
    if (typed > 0) {
      ctx.globalAlpha = typed;
      results(ctx, row.typed, row.typedRight, X_TYPED, y - fall(m.typed, place));
      ctx.globalAlpha = 1;
    }
    const ruled = clamp01(scene.ruleRows - place);
    if (ruled > 0) {
      ctx.globalAlpha = ruled;
      results(ctx, row.glossary, row.glossaryRight, X_RULE, y - fall(m.ruled, place));
      ctx.globalAlpha = 1;
    }
  });

  // The points of the two pages that the query of the example finds: what each page holds, and what that adds up to.
  if (scene.scoreLines > 0) put(got(m.score, 0), `the points of two pages for the query ${scene.example.query}`, X_QUERY, EXAMPLE_TOP - 16, DIM);
  scene.example.pages.forEach((page, place) => {
    const alpha = clamp01(scene.scoreLines - place);
    const y = EXAMPLE_TOP + place * 20 - fall(m.score, place);
    say(alpha, `${page.page}  ${page.text}`, X_QUERY, y + 4, INK);
    say(alpha, `${partsOf(page, scene.added).join(' + ')} = ${points(page.points)}`, X_POINTS, y + 4, page.added.length > 0 ? GREEN : DIM);
  });

  const [shippedText, ruleText, practiceText] = linesOf(scene);
  say(scene.shippedLine, shippedText, X_QUERY, 372 + rise('shippedLine'), RED);
  say(scene.ruleLine, ruleText, X_QUERY, 390 + rise('ruleLine'), GREEN);
  say(scene.practiceLine, practiceText, X_QUERY, 408 + rise('practiceLine'), AMBER);

  // The key.
  let x = X_QUERY;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 440, 24, 14);
  label(ctx, 'the first page answers the query', x + 32, 451);
  x += 290;
  ctx.fillStyle = RED; ctx.fillRect(x, 440, 24, 14);
  label(ctx, 'another page stands first', x + 32, 451);
  x += 240;
  label(ctx, 'nothing', x, 451, RED);
  label(ctx, 'no page holds a typed word', x + 58, 451);
  ctx.globalAlpha = 1;

  // The rings, last, over everything: each closes in on its part, and fades once it has made its point.
  for (const ring of m.rings) {
    const box = boxOf(ctx, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(box[0] - out, box[1] - out, box[2] + 2 * out, box[3] + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
