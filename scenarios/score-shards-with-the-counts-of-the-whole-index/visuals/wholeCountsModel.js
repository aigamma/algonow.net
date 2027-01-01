// The lesson's animation, without a DOM: the same counts, score, best,
// search_as_shipped, whole, search, matched, and complete as solution.py (and
// both versions of the search of the practice variation), run on the same
// index (python/fixtures/index.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { ease, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// counts: how many documents a shard has, and in how many of them each word of the query is.
// The counts are a property of their own for every word, also for a word that every object has, such as constructor.
export function counts(documents, query) {
  const found = Object.fromEntries(query.map((word) => [word, 0]));
  for (const document of documents) for (const word of query) if (document.words.includes(word)) found[word] += 1;
  return { total: documents.length, found };
}
// score: for each word of the query that a document has, a weight that is larger the fewer documents have the word.
export const score = (words, query, total, found) => query.reduce((points, word) => (words.includes(word) ? points + Math.log(1 + total / found[word]) : points), 0);
// best: the k best of a list of pairs of a score and a name, the highest score first and equal scores by name.
export const best = (scored, k) => scored.slice().sort((one, two) => two[0] - one[0] || (one[1] < two[1] ? -1 : (one[1] > two[1] ? 1 : 0))).slice(0, k).map(([points, name]) => [name, points]);
// What shipped: every shard scores with its own counts, and the scores of all shards are compared.
export function searchAsShipped(shards, query, k) {
  const scored = [];
  for (const shard of shards) {
    const { total, found } = counts(shard.documents, query);
    for (const document of shard.documents) scored.push([score(document.words, query, total, found), document.name]);
  }
  return best(scored, k);
}
// whole: the counts of the whole index, which are those of the shards added up.
// With no shard there is no count at all, as in Python.
export function whole(shards, query) {
  const each = shards.map((shard) => counts(shard.documents, query));
  return { total: each.reduce((sum, here) => sum + here.total, 0), found: each.length ? Object.fromEntries(query.map((word) => [word, each.reduce((sum, here) => sum + here.found[word], 0)])) : {} };
}
// What one shard sends: its best documents that have a word of the query, no more than the limit.
export const fromShard = (documents, query, total, found, limit) => best(documents.map((document) => [score(document.words, query, total, found), document.name]).filter(([points]) => points > 0), limit);
// The rule: every shard scores with the counts of the whole index.
export function search(shards, query, k) {
  const { total, found } = whole(shards, query);
  return best(shards.flatMap((shard) => shard.documents.map((document) => [score(document.words, query, total, found), document.name])), k);
}
// The search of the practice variation: as the file ships every shard sends its share of k, and in the answer its
// best k. What comes back is the best k of what was sent, and how many results each shard sent.
export function practiceSearch(shards, query, k, how) {
  const { total, found } = whole(shards, query);
  const sent = shards.map((shard) => fromShard(shard.documents, query, total, found, how === 'shipped' ? Math.floor(k / shards.length) : k));
  return { names: best(sent.flat().map(([name, points]) => [points, name]), k).map(([name]) => name), sent: sent.map((results) => results.length) };
}
export const matched = (words, query) => query.filter((word) => words.includes(word));
const six = (number) => Math.round(number * 1e6) / 1e6;

export function buildTrace(data) {
  const { query, shards } = data;
  const all = whole(shards, query);
  const wordsOf = new Map(shards.flatMap((shard) => shard.documents.map((document) => [document.name, document.words])));
  const complete = (results) => results.filter(([name]) => matched(wordsOf.get(name), query).length === query.length).length;
  const shipped = searchAsShipped(shards, query, 3), ruled = search(shards, query, 3);
  return { query, total: all.total, found: all.found,
    shards: shards.map((shard) => {
      const here = counts(shard.documents, query);
      return { name: shard.name, total: here.total, found: here.found, documents: shard.documents.map((document) => ({ name: document.name, words: matched(document.words, query),
        own: six(score(document.words, query, here.total, here.found)), whole: six(score(document.words, query, all.total, all.found)) })) };
    }),
    shipped: { names: shipped.map(([name]) => name), complete: complete(shipped) }, rule: { names: ruled.map(([name]) => name), complete: complete(ruled) },
    practice: { shipped: practiceSearch(shards, query, 4, 'shipped'), answer: practiceSearch(shards, query, 4, 'answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The documents, the counts of each shard, the scores as shipped, the
// counts of the whole index, the scores of the rule, one document both ways, and the practice variation.
const DURATION = { start: 4.2, counts: 4.4, shipped: 4.4, whole: 4.2, rule: 4.4, one: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const all = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// The best results in words: how many there are, their names, and how many of them have every word of the query.
export const bestOf = (found) => {
  if (found.names.length === 0) return 'no document is found';
  if (found.names.length === 1) return `the one result is ${found.names[0]}, which ${found.complete ? 'has' : 'does not have'} every word of the query`;
  return `the ${found.names.length} best results are ${all(found.names)}, and ${found.complete} of them ${found.complete === 1 ? 'has' : 'have'} every word of the query`;
};
// Whether every shard has the same counts: as many documents, and each word of the query in as many of them. Then
// a word weighs the same in every shard, and as much as with the counts of the whole index.
export const alike = (trace) => trace.shards.every((shard) => shard.total === trace.shards[0].total && trace.query.every((word) => shard.found[word] === trace.shards[0].found[word]));
// Counts in words: the documents, and those that have each word of the query.
export const counted = (total, found, query) => `${several(total, 'document', 'documents')}${[...new Set(query)].filter((word) => Object.hasOwn(found, word)).map((word) => `, ${word} in ${found[word]}`).join('')}`;
// Names in words, or the word nothing where there is none.
export const named = (names) => (names.length ? all(names) : 'nothing');
// A document of the trace by its name, and a score with two decimals.
export const documentOf = (trace, name) => trace.shards.flatMap((shard) => shard.documents).find((document) => document.name === name);
export const two = (number) => number.toFixed(2);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { query, shards, shipped, rule, practice } = trace;
  const full = shards.flatMap((shard) => shard.documents).filter((document) => document.words.length === query.length).length;
  const first = shipped.names.length ? documentOf(trace, shipped.names[0]) : null, right = rule.names.length ? documentOf(trace, rule.names[0]) : null;
  push('start', `Orbit's help center search keeps its documents in ${several(shards.length, 'shard', 'shards')}, one for each product. The query is ${query.join(' ')}: ${several(full, 'document has', 'documents have')} every word of it.`);
  push('counts', `A word weighs more the fewer documents have it, and as shipped every shard counts in its own documents: ${shards.length ? shards.map((shard) => `${shard.name} has ${counted(shard.total, shard.found, query)}`).join('; ') : 'here there is no shard'}.`);
  push('shipped', `${alike(trace) ? 'Here every shard has the same counts, so the scores are made the same way' : 'So the shards do not score with the same counts, and their scores are compared all the same'}: ${bestOf(shipped)}.`);
  push('whole', `With the rule the counts are asked for first and added up: the whole index has ${counted(trace.total, trace.found, query)}.`);
  push('rule', `Then every shard scores with those counts, so a word weighs the same wherever a document is: ${bestOf(rule)}.`);
  push('one', first && first.name !== right.name
    ? `Look at ${first.name}, which came first as shipped with ${several(first.words.length, 'word', 'words')} of the query: ${two(first.own)} with the counts of its shard, and ${two(first.whole)} with those of the index, where ${right.name} gets ${two(right.whole)}.`
    : (first ? `Here ${first.name} comes first both ways: ${two(first.own)} with the counts of its shard, and ${two(first.whole)} with those of the index.` : 'Here the index has no document, and nothing is found.'));
  push('practice', `Practice variation: a shard sends its best results and not all of them. With 4 shared out among the ${several(shards.length, 'shard', 'shards')}, the search gives ${named(practice.shipped.names)}; with 4 from each shard, ${named(practice.answer.names)}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The rows of the picture: no more than the first shards and the first documents of each that it has room for.
export const rowsOf = (trace) => trace.shards.slice(0, TABLE.shards).map((shard) => ({ ...shard, documents: shard.documents.slice(0, TABLE.documents) }));

// The drawable state at `elapsed` seconds: how much of each part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const rows = rowsOf(trace);
  // The documents the picture draws, and where each stands; the line of a shard stands over its documents, and is
  // drawn once a document at or after it has come, so a shard with no document at the end has none.
  const count = rows.reduce((sum, shard) => sum + shard.documents.length, 0), lines = [], documentY = new Map();
  rows.reduce(([y, before], shard) => {
    if (before < count) lines.push([shard, y]);
    shard.documents.forEach((document, place) => documentY.set(document.name, y + TABLE.pitch * (place + 1)));
    return [y + TABLE.pitch * (shard.documents.length + 1) + TABLE.gap, before + shard.documents.length];
  }, [TABLE.top, 0]);
  // Rings close where the captions point, red on the counts of a shard and on what they give, and green on the counts
  // of the whole index and on what they give, as the key colors the two: on the line of each shard with its counts,
  // one after another, once both have come; on the places of the best three as shipped, one after another, once the
  // places stand; on the line of the counts of the whole index; on the places of the best three with the rule; and on
  // the scores of the document that came first as shipped, both ways, and then on the score with the rule of the
  // document first with the rule, or on its two scores where it is the same document. A ring stands 3 px around a
  // text at 6.3 px a character, from 11 px over its foot to 3 px under it, and only on what the picture draws; a ring
  // on counts closes on their whole line, which starts where the ring starts in any font.
  const [rings, ring] = ringsFor(beat.kind, local), around = (x, y, text) => ({ box: [x - 3, y - 11, 6.3 * text.length + 6, 14] });
  lines.forEach(([shard, y], at) => ring(around(X_NOTE, y, `${shard.name}: ${counted(shard.total, shard.found, trace.query)}`), RED, 'counts', 2.3 + 0.4 * at));
  const places = (names, column, color, kind) => names.forEach((name, place) => { if (documentY.has(name)) ring(around(column.place, documentY.get(name), PLACES[place]), color, kind, 2.7 + 0.3 * place); });
  places(trace.shipped.names, OWN, RED, 'shipped');
  ring(around(X_NOTE, TABLE.whole, `the whole index: ${counted(trace.total, trace.found, trace.query)}`), GREEN, 'whole', 1.3);
  places(trace.rule.names, RULE, GREEN, 'rule');
  if (trace.shipped.names.length) {
    const first = documentOf(trace, trace.shipped.names[0]), right = documentOf(trace, trace.rule.names[0]);
    const onScore = (document, column, points, color, start) => { if (documentY.has(document.name)) ring(around(column.value, documentY.get(document.name), two(points)), color, 'one', start); };
    onScore(first, OWN, first.own, RED, 1.3);
    onScore(first, RULE, first.whole, GREEN, 1.7);
    if (first.name !== right.name) onScore(right, RULE, right.whole, GREEN, 2.1);
  }
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The documents, one after another, with the words of the query that they have.
    documents: Math.ceil(state('start', 0.4, 2.4) * rows.reduce((sum, shard) => sum + shard.documents.length, 0)),
    // The counts of each shard, one shard after another.
    heads: Math.ceil(state('counts', 0.5, 1.6) * rows.length),
    // The scores as shipped: the bars grow, and then the best three are named.
    own: state('shipped', 0.4, 1.6),
    ownRanks: state('shipped', 2.2, 0.4),
    shippedLine: state('shipped', 3.0, 0.5),
    // The counts of the whole index.
    whole: state('whole', 0.5, 0.5),
    // The scores of the rule.
    rule: state('rule', 0.4, 1.6),
    ruleRanks: state('rule', 2.2, 0.4),
    ruleLine: state('rule', 3.0, 0.5),
    // One document both ways.
    one: state('one', 0.5, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    // In motion: how far the documents and the counts of the shards have come, one after another, at the pace at which
    // they come at rest; how far the numbers of each set of scores have faded in with their heading, where at rest they
    // stand whole as soon as their bars start; and the rings.
    motion: { documents: state('start', 0.4, 2.4) * count, heads: state('counts', 0.5, 1.6) * rows.length,
      own: state('shipped', 0.4, 0.4), rule: state('rule', 0.4, 0.4), rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', READ = '#1b2334';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A row for each document under a line for its shard: the name, the words of the query that it has, and twice a
// score, a bar, and a place among the best three: with the counts of its shard, and with those of the whole index.
export const X_NOTE = 28;
export const TABLE = { name: 42, words: 78, top: 94, pitch: 18, gap: 10, shards: 2, documents: 5, head: 72, whole: 330, one: 346 };
export const OWN = { value: 216, left: 256, full: 180, place: 446 };
export const RULE = { value: 530, left: 570, full: 180, place: 760 };
export const BAR = { high: 10, up: 9 };
const PLACES = ['1st', '2nd', '3rd'];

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
  const { query, shards, shipped, rule, practice } = trace;
  const rows = rowsOf(trace);
  const every = shards.flatMap((shard) => shard.documents), drawn = rows.flatMap((shard) => shard.documents);
  const more = drawn.length < every.length ? ` (${drawn.length} of ${every.length} documents are drawn)` : '';
  label_(ctx, `${query.join(' ')}: as shipped ${shipped.complete} of the best ${shipped.names.length} ${shipped.complete === 1 ? 'has' : 'have'} every word, with the rule ${rule.complete} of ${rule.names.length}`, X_NOTE, 30, INK, 13);
  label_(ctx, `a row for each document: its words of the query, and its score with each of two sets of counts${more}`, X_NOTE, 50, DIM);

  // The longest bar is the highest score of the picture, whichever counts gave it.
  const most = Math.max(0, ...drawn.map((document) => Math.max(document.own, document.whole)));
  const wide = (points, full) => (most > 0 ? Math.round(full * points / most) : 0);
  // One score of a document: the number, a bar on a dark track that grows, and its place among the best three. In
  // motion the number comes with its heading, the bar grows with an ease, where at rest it grows at an even pace, and
  // the place comes.
  const scoreOf = (points, y, column, grown, color, names, name, placed, shown) => {
    come(shown, two(points), column.value, y, points > 0 ? color : DIM);
    bar(column.left, y - BAR.up, column.full, BAR.high, READ);
    bar(column.left, y - BAR.up, Math.round(wide(points, column.full) * (m ? ease(grown) : grown)), BAR.high, color);
    if (placed > 0 && names.includes(name)) come(placed, PLACES[names.indexOf(name)], column.place, y, color);
  };
  if (scene.own > 0) come(m ? m.own : 1, 'with the counts of its shard', OWN.value, TABLE.head, RED);
  if (scene.rule > 0) come(m ? m.rule : 1, 'with the counts of the whole index', RULE.value, TABLE.head, GREEN);
  // In motion each document fades and rises into its place as it comes, and the line of its shard with the first of
  // them; the counts of a shard come in with their line as they come, where at rest each stands whole as soon as it
  // comes.
  let y = TABLE.top, shown = 0;
  rows.forEach((shard, at) => {
    if (shown < scene.documents) {
      if (at < scene.heads) come(m ? Math.min(1, m.heads - at) : 1, `${shard.name}: ${counted(shard.total, shard.found, query)}`, X_NOTE, y, INK);
      else come(m ? Math.min(1, m.documents - shown) : 1, shard.name, X_NOTE, y, DIM);
    }
    y += TABLE.pitch;
    for (const document of shard.documents) {
      if (shown < scene.documents) {
        const p = m ? Math.min(1, m.documents - shown) : 1, lift = m ? away(p) : 0;
        ctx.globalAlpha = p;
        label_(ctx, document.name, TABLE.name, y + lift, INK);
        label_(ctx, document.words.length ? document.words.join(' ') : 'none', TABLE.words, y + lift, document.words.length === query.length ? INK : DIM);
        ctx.globalAlpha = 1;
        if (scene.own > 0) scoreOf(document.own, y, OWN, scene.own, RED, shipped.names, document.name, scene.ownRanks, m ? m.own : 1);
        if (scene.rule > 0) scoreOf(document.whole, y, RULE, scene.rule, GREEN, rule.names, document.name, scene.ruleRanks, m ? m.rule : 1);
      }
      shown += 1;
      y += TABLE.pitch;
    }
    y += TABLE.gap;
  });
  // The counts of the whole index, and one document both ways.
  if (scene.whole > 0) come(scene.whole, `the whole index: ${counted(trace.total, trace.found, query)}`, X_NOTE, TABLE.whole, GREEN);
  if (scene.one > 0 && shipped.names.length) {
    const first = documentOf(trace, shipped.names[0]), right = documentOf(trace, rule.names[0]);
    come(scene.one, first.name === right.name ? `${first.name} is first both ways: ${two(first.own)} with the counts of its shard, ${two(first.whole)} with those of the index`
      : `${first.name}, ${several(first.words.length, 'word', 'words')}: ${two(first.own)} and ${two(first.whole)}; ${right.name}, ${several(right.words.length, 'word', 'words')}: ${two(right.own)} and ${two(right.whole)}`, X_NOTE, TABLE.one, INK);
  }

  // The practice variation.
  rise(scene.practice, 'practice: every shard sends its best 4, and not its share of 4', X_NOTE, 364, AMBER);

  rise(scene.shippedLine, `as shipped: ${bestOf(shipped)}`, X_NOTE, 386, RED);
  rise(scene.ruleLine, `with the rule: ${bestOf(rule)}`, X_NOTE, 404, GREEN);
  rise(scene.practiceLine, `practice: with shares the search gives ${named(practice.shipped.names)}; with 4 from each shard, ${named(practice.answer.names)}`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 444, 18, 6, RED);
  label_(ctx, 'a score with the counts of its shard', 54, 451);
  bar(330, 444, 18, 6, GREEN);
  label_(ctx, 'a score with the counts of the whole index', 355, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);
  // The rings of the scene, over everything.
  if (m) drawRings(ctx, m.rings, (each) => each.box);
}
