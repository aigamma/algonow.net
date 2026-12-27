// The lesson's animation, without a DOM: the same chunk_id, document_of,
// write_as_shipped, write, nightly, and found as solution.py (and both
// versions of nightly of the practice variation), run on the same
// documents of two nights (python/fixtures/documents.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable
// scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// chunk_id: the name a chunk is filed under. document_of: its name up to the last # sign.
export const chunkId = (name, place) => `${name}#${place}`;
export const documentOf = (key) => (key.lastIndexOf('#') < 0 ? key : key.slice(0, key.lastIndexOf('#')));
// The names of an index in their order, as sorted gives them in Python.
export const sortedKeys = (index) => [...index.keys()].sort();
// write_as_shipped: every chunk of the document is written, and nothing is removed.
export function writeAsShipped(index, name, chunks) {
  chunks.forEach((text, place) => index.set(chunkId(name, place + 1), text));
}
// write: the chunks that the index holds for the document and the new text does not have are removed, and then its
// chunks are written. Returns the names of the chunks that were removed.
export function write(index, name, chunks) {
  const keep = chunks.map((text, place) => chunkId(name, place + 1));
  const removed = sortedKeys(index).filter((key) => documentOf(key) === name && !keep.includes(key));
  for (const key of removed) index.delete(key);
  writeAsShipped(index, name, chunks);
  return removed;
}
// nightly: bring the index up to the documents of today. Returns the names of the chunks that were removed.
export function nightly(index, documents, byTheRule) {
  let removed = [];
  for (const name of Object.keys(documents)) {
    if (byTheRule) removed = removed.concat(write(index, name, documents[name]));
    else writeAsShipped(index, name, documents[name]);
  }
  if (byTheRule) {
    const gone = sortedKeys(index).filter((key) => !(documentOf(key) in documents));
    for (const key of gone) index.delete(key);
    removed = removed.concat(gone);
  }
  return removed;
}
// The words of a text, in small letters and without the full stops at its end.
export function wordsOf(text) {
  let plain = text.toLowerCase();
  while (plain.endsWith('.')) plain = plain.slice(0, -1);
  return plain.split(' ').filter((word) => word !== '');
}
// found: the chunks that share the most words with a question, the most first; equal ones in the order of their names.
export function found(index, question, count) {
  const asked = new Set(question.toLowerCase().split(' ').filter((word) => word !== ''));
  const scored = [];
  for (const [key, text] of index) {
    const shared = new Set(wordsOf(text).filter((word) => asked.has(word))).size;
    if (shared > 0) scored.push([shared, key]);
  }
  scored.sort((one, two) => two[0] - one[0] || (one[1] < two[1] ? -1 : 1));
  return scored.slice(0, count).map(([shared, key]) => [key, index.get(key)]);
}
// built: the index after the night before and the night of today.
export function built(data, byTheRule) {
  const index = new Map();
  nightly(index, data.before, byTheRule);
  const removed = nightly(index, data.now, byTheRule);
  return { index, removed };
}
// nightly of the practice variation: null is a document that could not be read. As the file ships it is written as
// a document with no text; in the answer it keeps its chunks and is named.
export function practiceNightly(index, documents, how) {
  let removed = [];
  const unread = [];
  for (const name of Object.keys(documents)) {
    if (documents[name] === null && how === 'answer') { unread.push(name); continue; }
    removed = removed.concat(write(index, name, documents[name] === null ? [] : documents[name]));
  }
  const gone = sortedKeys(index).filter((key) => !(documentOf(key) in documents));
  for (const key of gone) index.delete(key);
  return { removed: removed.concat(gone), unread };
}

export function buildTrace(data) {
  const before = new Map();
  nightly(before, data.before, false);
  const shipped = built(data, false), ruled = built(data, true);
  const told = (index) => ({ keys: sortedKeys(index), found: found(index, data.question, 2) });
  const practice = (how) => {
    const index = new Map(Object.entries(data.practice.index));
    const night = practiceNightly(index, data.practice.tonight, how);
    return { removed: night.removed, unread: night.unread, keys: sortedKeys(index) };
  };
  return { question: data.question, live: Object.values(data.now).reduce((sum, chunks) => sum + chunks.length, 0), before: sortedKeys(before), shipped: told(shipped.index), rule: told(ruled.index), removed: ruled.removed,
    practice: { shipped: practice('shipped'), answer: practice('answer') } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The index of the night before, the writes of tonight as shipped, the
// chunks of old text, what a search finds among them, the rule, what the search finds then, and the practice
// variation.
const DURATION = { start: 4.2, change: 4.4, shipped: 4.2, search: 4.4, rule: 4.4, result: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const all = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// What became of the documents between the two nights, one clause for each that is not as it was.
export function changes(data) {
  const said = [];
  for (const name of Object.keys(data.before)) {
    const had = data.before[name].length;
    if (!(name in data.now)) said.push(`${name} was taken down`);
    else if (data.now[name].length !== had) said.push(`${name} has ${several(data.now[name].length, 'chunk', 'chunks')} where it had ${had}`);
    else if (data.now[name].some((text, place) => text !== data.before[name][place])) said.push(`${name} has new text in its ${several(had, 'chunk', 'chunks')}`);
  }
  for (const name of Object.keys(data.now)) if (!(name in data.before)) said.push(`${name} is new`);
  return said;
}
// The chunks of an index that the documents of today do not have.
export const oldOf = (data, keys) => keys.filter((key) => !(documentOf(key) in data.now) || Number(key.slice(key.lastIndexOf('#') + 1)) > data.now[documentOf(key)].length);

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { shipped, rule, removed, practice } = trace;
  const old = oldOf(data, shipped.keys), said = changes(data);
  const hits = shipped.found.map((pair) => pair[0]), stale = hits.filter((key) => old.includes(key));
  const kept = practice.answer.unread.map((name) => `${name} keeps ${practice.answer.keys.filter((key) => documentOf(key) === name).length}`);
  push('start', `Orbit's assistant answers from an index of chunks, each filed under its document and its place in it. ${trace.before.length ? `The night before, ${several(Object.keys(data.before).length, 'document', 'documents')} gave ${several(trace.before.length, 'chunk', 'chunks')}.` : 'The night before, the index was empty.'}`);
  push('change', `${said.length ? `Tonight ${all(said)}.` : 'Tonight every document is as it was.'} As shipped, the chunks of today are written, and nothing is removed.`);
  push('shipped', old.length
    ? `So the index holds ${several(shipped.keys.length, 'chunk', 'chunks')}, and ${old.length} of them ${old.length === 1 ? 'is' : 'are'} from text that is gone: ${all(old)}.`
    : (shipped.keys.length ? `So the index holds ${several(shipped.keys.length, 'chunk', 'chunks')}, and all of them are in the documents of today.` : 'So the index is empty, as the documents are.'));
  push('search', hits.length
    ? `The question, ${trace.question}, finds ${all(hits)}.${stale.length ? ` Of these, ${all(stale)} ${stale.length === 1 ? 'is' : 'are'} from text that is gone, and the assistant reads ${stale.length === 1 ? 'it' : 'them'} like any other chunk.` : ` Here ${hits.length === 1 ? 'it is' : 'all of them are'} in the documents of today.`}`
    : `The question, ${trace.question}, finds no chunk.`);
  push('rule', removed.length
    ? `With the rule, the chunks that a document no longer has are removed when it is written again, and so are the chunks of a document that was taken down: ${several(removed.length, 'chunk', 'chunks')} here.`
    : 'With the rule, the chunks that a document no longer has are removed when it is written again. Here there is none to remove.');
  push('result', `Now the index holds ${several(rule.keys.length, 'chunk', 'chunks')}, the same as the documents of today${rule.found.length ? `, and the question finds ${all(rule.found.map((pair) => pair[0]))}` : ''}.`);
  push('practice', kept.length
    ? `Practice variation: a document that could not be read is not a document with no text. It keeps its chunks, and is reported: here ${all(kept)}.`
    : 'Practice variation: a document that could not be read is not a document with no text. It keeps its chunks, and is reported. Here every document could be read.');
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, data,
    // The chunks of the night before come in one after another.
    before: Math.ceil(state('start', 0.3, 2.4) * trace.before.length),
    // The chunks of tonight are written over them, one after another.
    written: Math.ceil(state('change', 0.4, 2.6) * trace.live),
    // The chunks of text that is gone turn red.
    old: state('shipped', 0.4, 0.5),
    shippedLine: state('shipped', 2.0, 0.5),
    // What the question finds as shipped.
    hits: state('search', 0.5, 0.5),
    // The index with the rule, row by row.
    ruled: Math.ceil(state('rule', 0.4, 2.6) * trace.shipped.keys.length),
    ruleHits: state('result', 0.5, 0.5),
    ruleLine: state('result', 1.6, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Two lists of the same rows, one row for each chunk that either index holds: the index as shipped on the left and
// the index with the rule on the right. A row is the name of a chunk and its text. A chunk of text that is gone is
// red as shipped, and its row says removed with the rule. A mark stands before a chunk that the question finds.
export const X_NOTE = 28, LIST = { shipped: 42, rule: 482, text: 84, top: 98, row: 18, mark: 14, most: 10 }, TEXT = { head: 76, question: 294, call: 364 };
export const yOfRow = (place) => LIST.top + place * LIST.row;
// A text of a chunk cut to what a row has room for.
export const shown = (text) => (text.length > 40 ? `${text.slice(0, 37)}...` : text);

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
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace, data } = scene;
  const { shipped, rule, removed, practice } = trace;
  const old = oldOf(data, shipped.keys);
  label_(ctx, `${several(shipped.keys.length, 'chunk', 'chunks')} in the index, and ${several(trace.live, 'chunk', 'chunks')} in the documents of today`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a row for each chunk in the index: its name and its text; a red row is a chunk of text that is gone', X_NOTE, 50, DIM);

  // The texts that the index as shipped holds at this moment: those of the night before, with the chunks of
  // tonight written over them as far as the scene has come.
  const now = new Map();
  nightly(now, data.before, false);
  const tonight = [];
  for (const name of Object.keys(data.now)) data.now[name].forEach((text, place) => tonight.push([chunkId(name, place + 1), text]));
  tonight.slice(0, scene.written).forEach(([key, text]) => now.set(key, text));
  const first = trace.before.slice(0, scene.before);

  // The rows that the picture has room for; the chunks beyond them are counted under the list.
  const rows = shipped.keys.slice(0, LIST.most);
  if (scene.before > 0) label_(ctx, 'as shipped', LIST.shipped, TEXT.head, INK);
  if (scene.before > 0 && shipped.keys.length > LIST.most) label_(ctx, `and ${several(shipped.keys.length - LIST.most, 'chunk', 'chunks')} more`, LIST.shipped, yOfRow(LIST.most), DIM);
  rows.forEach((key, place) => {
    if (!now.has(key) || (!first.includes(key) && trace.before.includes(key))) return;
    const gone = scene.old > 0 && old.includes(key);
    label_(ctx, key, LIST.shipped, yOfRow(place), gone ? RED : INK);
    label_(ctx, shown(now.get(key)), LIST.shipped + LIST.text, yOfRow(place), gone ? RED : DIM);
  });
  if (scene.hits > 0) shipped.found.filter(([key]) => rows.includes(key)).forEach(([key]) => bar(LIST.shipped - LIST.mark, yOfRow(rows.indexOf(key)) - 10, 4, 12, old.includes(key) ? RED : INK));

  // The index with the rule: the same rows, and a word in place of a chunk that was removed.
  if (scene.ruled > 0) label_(ctx, 'with the rule', LIST.rule, TEXT.head, INK);
  const ruledIndex = built(data, true).index;
  rows.slice(0, scene.ruled).forEach((key, place) => {
    label_(ctx, key, LIST.rule, yOfRow(place), ruledIndex.has(key) ? INK : DIM);
    if (ruledIndex.has(key)) label_(ctx, shown(ruledIndex.get(key)), LIST.rule + LIST.text, yOfRow(place), DIM);
    else label_(ctx, 'removed', LIST.rule + LIST.text, yOfRow(place), GREEN);
  });
  if (scene.ruleHits > 0) rule.found.filter(([key]) => rows.includes(key)).forEach(([key]) => bar(LIST.rule - LIST.mark, yOfRow(rows.indexOf(key)) - 10, 4, 12, INK));

  say(scene.hits, `the question: ${trace.question}`, X_NOTE, TEXT.question, INK);

  // The practice variation.
  say(scene.practice, 'practice: a document that could not be read keeps its chunks, and is reported', X_NOTE, TEXT.call, AMBER);

  const stale = shipped.found.filter(([key]) => old.includes(key)).length;
  // What the question finds as shipped: no chunk, only chunks of today, or some of the old ones.
  let search = '; the question finds no chunk';
  if (shipped.found.length) search = stale ? `; so ${stale === 1 ? 'is' : 'are'} ${stale} of the ${several(shipped.found.length, 'chunk', 'chunks')} found` : '; every chunk found is in the documents of today';
  say(scene.shippedLine, `as shipped: ${several(shipped.keys.length, 'chunk', 'chunks')} in the index, ${old.length} from text that is gone${scene.hits > 0 ? search : ''}`, X_NOTE, 386, RED);
  // With the rule the index holds the chunks of today and nothing else, so no chunk found can be an old one.
  say(scene.ruleLine, `with the rule: ${several(removed.length, 'chunk', 'chunks')} removed and ${rule.keys.length} left${rule.found.length ? ', and every chunk found is in the documents of today' : ''}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, practice.answer.unread.length
    ? `practice: ${several(practice.answer.unread.length, 'document', 'documents')} could not be read and ${practice.answer.unread.length === 1 ? 'keeps its' : 'keep their'} chunks; as the file shipped, ${practice.shipped.removed.length - practice.answer.removed.length} of them were removed`
    : 'practice: every document could be read, and the file as shipped removes the same chunks', X_NOTE, 422, AMBER);

  // The key.
  bar(29, 442, 16, 10, RED);
  label_(ctx, 'a chunk of text that is gone', 52, 451);
  bar(292, 441, 4, 12, INK);
  label_(ctx, 'found by the question', 303, 451);
  bar(478, 442, 16, 10, GREEN);
  label_(ctx, 'removed by the rule', 501, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);
}
