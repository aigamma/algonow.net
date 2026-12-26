// The lesson's animation, without a DOM: the same id_shipped, id_by_content,
// index, check, review, and count as solution.py (and the ids of the practice
// answer), run on the same chunks (python/fixtures/chunks.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable scene
// for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// The words of a text with single spaces, as " ".join(text.split()) gives them in Python.
export const words = (text) => text.split(/[ \t\n\r\v\f]+/).filter((word) => word !== '').join(' ');

// id_shipped: the document and the place of the chunk in it.
export const idShipped = (document, place) => `${document}#${place}`;

// id_by_content: the document and the start of a hash of the chunk's own text. A browser has no hash that
// answers at once, so the twelve signs come from the fixture, where the Python run has written them for
// every text, and a Python test pins them to the real function.
export function idByContent(document, text, digests) {
  const digest = digests[words(text)];
  if (digest === undefined) throw new Error(`no hash for this text: ${text}`);
  return `${document}-${digest}`;
}

// index: from the id of each chunk to its text.
export function index(document, chunks, makeId) {
  const byId = new Map();
  chunks.forEach((text, place) => byId.set(makeId(document, place, text), text));
  return byId;
}

// check: what a gold id points at after the edit.
export function check(goldId, text, newIndex) {
  if (!newIndex.has(goldId)) return 'gone';
  return newIndex.get(goldId) === text ? 'same text' : 'another text';
}

// review: for each question, the id of its gold chunk and what that id points at after the edit.
export function review(document, before, after, gold, makeId) {
  const newIndex = index(document, after, makeId);
  return gold.map(([, place]) => {
    const goldId = makeId(document, place, before[place]);
    return [goldId, check(goldId, before[place], newIndex)];
  });
}

export const count = (rows, status) => rows.filter(([, found]) => found === status).length;

// ids, from the practice answer: a later chunk with the same text gets its number at the end.
export function idsWithNumbers(document, chunks, digests) {
  const seen = new Map();
  return chunks.map((text) => {
    const plain = idByContent(document, text, digests);
    seen.set(plain, (seen.get(plain) || 0) + 1);
    return seen.get(plain) === 1 ? plain : `${plain}-${seen.get(plain)}`;
  });
}

const STATUSES = ['same text', 'another text', 'gone'];

export function buildTrace(data) {
  const { document, before, after, gold, practice, digests } = data;
  const byPlace = (doc, place) => idShipped(doc, place);
  const byContent = (doc, place, text) => idByContent(doc, text, digests);
  const shipped = review(document, before, after, gold, byPlace);
  const content = review(document, before, after, gold, byContent);
  const places = new Map(after.map((text, place) => [byContent(document, place, text), place]));
  const totals = (rows) => Object.fromEntries(STATUSES.map((status) => [status, count(rows, status)]));
  return {
    document,
    before,
    after,
    moved: before.map((text) => (after.includes(text) ? after.indexOf(text) : null)),
    new: after.map((text, place) => (before.includes(text) ? -1 : place)).filter((place) => place >= 0),
    gold: gold.map(([asked, place], number) => ({
      question: `q${number + 1}`, asked, place,
      shipped: { id: shipped[number][0], status: shipped[number][1], to: place < after.length ? place : null },
      content: { id: content[number][0], status: content[number][1], to: places.has(content[number][0]) ? places.get(content[number][0]) : null },
    })),
    totals: { shipped: totals(shipped), content: totals(content) },
    practice: { chunks: practice.chunks.length, before: new Set(practice.chunks.map((text) => idByContent(document, text, digests))).size,
      after: new Set(idsWithNumbers(document, practice.chunks, digests)).size },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The document, the edit, the
// ids by place, the ids by content, the chunk that is gone, the totals, and
// the practice variation.
const DURATION = { intro: 4.2, edit: 4.4, shipped: 4.6, content: 4.6, gone: 4.2, totals: 4.4, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { totals, practice } = trace;
  const changed = trace.moved.filter((place) => place === null).length;
  push('intro', `A ${trace.document} of ${trace.before.length} chunks, and ${trace.gold.length} questions. Each question has a gold chunk: the chunk that a good retrieval has to find.`);
  push('edit', `The ${trace.document} is edited: ${trace.new.length - changed} sentence is new, and ${changed} is changed. Every chunk below the new one has moved down one place.`);
  push('shipped', `As shipped, an id is the document and the place. After the edit the same places hold other texts: ${totals.shipped['another text']} of ${trace.gold.length} gold ids point at another text, and nothing says so.`);
  push('content', `By content, an id is the document and a hash of the text. It goes with its chunk to the new place: ${totals.content['same text']} gold ids point at the same text.`);
  push('gone', `The chunk that was changed has a new id, so its gold id points at nothing: ${totals.content.gone} is gone, and that question has to be judged again.`);
  push('totals', `By place: ${totals.shipped['same text']} same text and ${totals.shipped['another text']} another text. By content: ${totals.content['same text']} same text, ${totals.content.gone} gone, and none that points at another text.`);
  push('practice', `Practice variation: one sentence stands three times in a document of ${practice.chunks} chunks. Before the change there are ${practice.before} different ids, and after it ${practice.after}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how many chunks of each column
// are listed, how many arrows of each kind are drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, document: trace.document, before: trace.before, after: trace.after, moved: trace.moved, fresh: trace.new,
    gold: trace.gold, totals: trace.totals, practice: trace.practice,
    listed: state('intro', 0.4, 1.6) * trace.before.length,
    afterRows: state('edit', 0.4, 1.6) * trace.after.length,
    marks: state('edit', 2.2, 0.5),
    shippedArrows: state('shipped', 0.6, 2.0) * trace.gold.length,
    contentArrows: state('content', 0.6, 2.0) * trace.gold.length,
    goneMark: state('gone', 0.5, 0.5),
    shippedLine: state('shipped', 3.2, 0.5),
    contentLine: state('totals', 0.5, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', BOX = '#1b2233', EDGE = '#3a4560';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', VIOLET = '#b78cff';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_BEFORE = 28, X_AFTER = 542, BOX_W = 330, BOX_H = 24, ROW_TOP = 76, ROW = 34;
export const rowY = (place) => ROW_TOP + place * ROW;
// Where an arrow leaves the box of a chunk before the edit, and where it meets one after it: by place above, by content below.
export const lane = { shipped: 8, content: 17 };

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function box(ctx, x, y, edge) {
  ctx.fillStyle = BOX;
  ctx.fillRect(x, y + 2, BOX_W, BOX_H);
  ctx.strokeStyle = edge;
  ctx.strokeRect(x + 0.5, y + 2.5, BOX_W - 1, BOX_H - 1);
}

// A line from one point to another, with a head at its end.
function arrow(ctx, fromX, fromY, toX, toY, color) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX - 6, toY);
  ctx.stroke();
  const angle = Math.atan2(toY - fromY, toX - 6 - fromX);
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - 8 * Math.cos(angle - 0.4), toY - 8 * Math.sin(angle - 0.4));
  ctx.lineTo(toX - 8 * Math.cos(angle + 0.4), toY - 8 * Math.sin(angle + 0.4));
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1;
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  label(ctx, 'one document before and after an edit, and what each gold id points at', X_BEFORE, 30, INK, 13);
  label(ctx, 'before the edit', X_BEFORE, 62, DIM);
  if (scene.afterRows > 0) label(ctx, 'after the edit', X_AFTER, 62, DIM);
  const tagOf = new Map(scene.gold.map((entry) => [entry.place, entry.question]));

  scene.before.forEach((text, place) => {
    const shown = clamp01(scene.listed - place);
    if (shown <= 0) return;
    const y = rowY(place);
    ctx.globalAlpha = shown;
    box(ctx, X_BEFORE, y, EDGE);
    if (tagOf.has(place)) label(ctx, tagOf.get(place), X_BEFORE + 8, y + 18, INK);
    label(ctx, text, X_BEFORE + 34, y + 18, INK);
    ctx.globalAlpha = 1;
  });

  scene.after.forEach((text, place) => {
    const shown = clamp01(scene.afterRows - place);
    if (shown <= 0) return;
    const y = rowY(place);
    const fresh = scene.fresh.includes(place);
    ctx.globalAlpha = shown;
    box(ctx, X_AFTER, y, fresh && scene.marks > 0 ? VIOLET : EDGE);
    label(ctx, text, X_AFTER + 8, y + 18, INK);
    ctx.globalAlpha = 1;
  });

  // The gold ids. By place: straight across. By content: to wherever the same text stands now.
  scene.gold.forEach((entry, number) => {
    const fromY = rowY(entry.place);
    const byPlace = clamp01(scene.shippedArrows - number);
    if (byPlace > 0 && entry.shipped.to !== null) {
      ctx.globalAlpha = byPlace;
      arrow(ctx, X_BEFORE + BOX_W, fromY + lane.shipped, X_AFTER, rowY(entry.shipped.to) + lane.shipped, entry.shipped.status === 'same text' ? GREEN : RED);
      ctx.globalAlpha = 1;
    }
    const byContent = clamp01(scene.contentArrows - number);
    if (byContent > 0 && entry.content.to !== null) {
      ctx.globalAlpha = byContent;
      arrow(ctx, X_BEFORE + BOX_W, fromY + lane.content, X_AFTER, rowY(entry.content.to) + lane.content, GREEN);
      ctx.globalAlpha = 1;
    }
    if (entry.content.to === null && scene.goneMark > 0) {
      ctx.globalAlpha = scene.goneMark;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(X_BEFORE + BOX_W, fromY + lane.content);
      ctx.lineTo(X_BEFORE + BOX_W + 40, fromY + lane.content);
      ctx.stroke();
      ctx.lineWidth = 1;
      label(ctx, 'gone', X_BEFORE + BOX_W + 46, fromY + lane.content + 4, INK);
      ctx.globalAlpha = 1;
    }
  });

  const { totals, practice } = scene;
  say(scene.shippedLine, `by place, as shipped: ${totals.shipped['same text']} gold id points at the same text, and ${totals.shipped['another text']} at another text`, X_BEFORE, 356, RED);
  say(scene.contentLine, `by content: ${totals.content['same text']} gold ids point at the same text, none at another text, and ${totals.content.gone} is gone`, X_BEFORE, 374, GREEN);
  say(scene.practiceLine, `practice: one sentence three times in ${practice.chunks} chunks gives ${practice.before} different ids before the change, and ${practice.after} after`, X_BEFORE, 392, AMBER);

  // The key.
  let x = X_BEFORE;
  arrow(ctx, x, 456, x + 30, 456, RED);
  label(ctx, 'by place, to another text', x + 38, 460);
  x += 240;
  arrow(ctx, x, 456, x + 30, 456, GREEN);
  label(ctx, 'to the same text', x + 38, 460);
  x += 180;
  ctx.strokeStyle = VIOLET;
  ctx.strokeRect(x + 0.5, 450.5, 17, 11);
  label(ctx, 'a text that was not there before', x + 26, 460);
  ctx.globalAlpha = 1;
}
