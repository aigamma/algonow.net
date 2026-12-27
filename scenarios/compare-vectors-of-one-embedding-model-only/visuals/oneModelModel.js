// The lesson's animation, without a DOM: the same embed, cosine, as_built,
// ranked, as_shipped, by_the_rule, and embedded_again as solution.py (and both
// versions of current of the practice variation), run on the same eight pages
// (python/fixtures/pages.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// embed: a stand-in for an embedding model. Every word adds one to one place of the vector, and the place depends
// on the word and on the model. The remainder is taken at every letter, which gives the same place as taking it
// once at the end and keeps the numbers small.
export function embed(text, model, data) {
  const vector = new Array(data.dims).fill(0);
  for (const word of text.split(' ').filter(Boolean)) {
    let total = 0;
    for (const letter of word) total = (total * data.models[model] + letter.charCodeAt(0)) % data.dims;
    vector[total] += 1;
  }
  return vector;
}

// cosine: how much two vectors point the same way. Two vectors of different lengths are refused.
export function cosine(first, second) {
  if (first.length !== second.length) throw new Error('ValueError');
  let dot = 0, one = 0, two = 0;
  for (let place = 0; place < first.length; place += 1) { dot += first[place] * second[place]; one += first[place] * first[place]; two += second[place] * second[place]; }
  return one === 0 || two === 0 ? 0 : dot / Math.sqrt(one * two);
}

// as_built: the index as the job left it, with a vector of the new model for an edited page and of the old model
// for the rest.
export const asBuilt = (pages, edited, data) => pages.map(([name, text]) => { const model = edited.includes(name) ? 'new' : 'old'; return { name, text, model, vector: embed(text, model, data) }; });

// ranked: every page with its match to the question, the best match first, and of two equal ones the first name.
export function ranked(index, question, model, data) {
  const asked = embed(question, model, data);
  return index.map((record) => [cosine(asked, record.vector), record.name]).sort((a, b) => (b[0] - a[0]) || (a[1] < b[1] ? -1 : 1));
}
// as_shipped: the question is compared with every vector, whatever model made it.
export const asShipped = (index, question, data) => ranked(index, question, data.now, data);
// by_the_rule: refuse an index in which a chunk has no vector of the model of the question.
export function byTheRule(index, question, model, data) {
  const others = index.filter((record) => record.model !== model).length;
  if (others > 0) throw new Error(`${others} of ${index.length} chunks have no vector of the model ${model}`);
  return ranked(index, question, model, data);
}
// embedded_again: the index with every chunk under one model, and how many were embedded again.
export function embeddedAgain(index, model, data) {
  let count = 0;
  const out = index.map((record) => { if (record.model === model) return record; count += 1; return { name: record.name, text: record.text, model, vector: embed(record.text, model, data) }; });
  return [out, count];
}

// The practice variation: every page has a vector of the old model, and the pages that are done have one of the
// new model beside it. As the practice file shipped, the search uses the newest model that any page has; with the
// answer, the newest model that every page has.
export const built = (pages, done, data) => pages.map(([name, text]) => ({ name, text, vectors: { old: embed(text, 'old', data), ...(done.includes(name) ? { new: embed(text, 'new', data) } : {}) } }));
export const currentShipped = (index, order) => order.filter((model) => index.some((record) => model in record.vectors)).pop() ?? null;
export const currentAnswer = (index, order) => order.filter((model) => index.every((record) => model in record.vectors)).pop() ?? null;
export function found(index, order, questions, current, data) {
  const model = current(index, order);
  let count = 0;
  for (const [question, page] of questions) {
    const asked = embed(question, model, data);
    const best = index.filter((record) => model in record.vectors).map((record) => [cosine(asked, record.vectors[model]), record.name]).sort((a, b) => (b[0] - a[0]) || (a[1] < b[1] ? -1 : 1))[0];
    if (best && best[1] === page) count += 1;
  }
  return { model, found: count };
}

const six = (value) => Math.round(value * 1e6) / 1e6;

export function buildTrace(data) {
  const index = asBuilt(data.pages, data.edited, data);
  const [whole, again] = embeddedAgain(index, data.now, data);
  let refusal = null;
  try { byTheRule(index, data.questions[0][0], data.now, data); } catch (problem) { refusal = problem.message; }
  const pairs = (list) => list.map(([score, name]) => [name, six(score)]);
  const questions = data.questions.map(([question, page]) => ({ question, page, shipped: pairs(asShipped(index, question, data)), ruled: pairs(byTheRule(whole, question, data.now, data)) }));
  const names = data.pages.map(([name]) => name);
  const practice = (current) => ({ part: found(built(data.pages, data.practice.done, data), data.practice.order, data.questions, current, data), whole: found(built(data.pages, names, data), data.practice.order, data.questions, current, data) });
  return { now: data.now, pages: index.map((record) => [record.name, record.model]), questions, found: { shipped: questions.filter((row) => row.shipped[0][0] === row.page).length, ruled: questions.filter((row) => row.ruled[0][0] === row.page).length },
    refusal, again, same: six(cosine(embed(data.pages[0][1], 'old', data), embed(data.pages[0][1], 'new', data))), practice: { done: data.practice.done, shipped: practice(currentShipped), answer: practice(currentAnswer) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The pages, a question about a page with an old vector, a question
// about an edited page, all questions, the refusal of the rule, the pages embedded again, and the practice
// variation.
const DURATION = { start: 4.0, ask: 4.4, edited: 4.2, all: 4.2, refuse: 4.0, again: 4.6, practice: 4.4 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const two = (value) => value.toFixed(2);
export const placeOf = (list, page) => list.findIndex(([name]) => name === page) + 1;
// The two questions that the picture follows: the first whose page still has an old vector, and the first whose
// page was edited. Either may be missing.
export function followed(trace) {
  const model = (page) => trace.pages.find(([name]) => name === page)[1];
  return { old: trace.questions.findIndex((row) => model(row.page) !== trace.now), fresh: trace.questions.findIndex((row) => model(row.page) === trace.now), model };
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { pages, questions, practice } = trace;
  const { old, fresh, model } = followed(trace);
  const stale = pages.filter(([, made]) => made !== trace.now).length;
  const count = questions.length;
  push('start', `Orbit's help search after a change of embedding model. Questions are embedded with the ${trace.now} model. ${stale ? several(stale, 'page still has', 'pages still have') : 'No page has'} a vector of another model, and ${pages.length - stale ? several(pages.length - stale, 'page has', 'pages have') : 'no page has'} one of the ${trace.now} model.`);
  if (old >= 0) {
    const row = questions[old], place = placeOf(row.shipped, row.page);
    push('ask', `A question is embedded with the ${trace.now} model and compared with every vector. Its page ${row.page} has a vector of the ${model(row.page)} model: it scores ${two(row.shipped[place - 1][1])} and stands at place ${place}${place > 1 ? `, and ${row.shipped[0][0]} comes first with ${two(row.shipped[0][1])}${model(row.shipped[0][0]) !== trace.now ? ', by chance' : ''}` : ''}.`);
  } else push('ask', 'No question here is about a page with a vector of another model, so every question meets a vector of its own model.');
  if (fresh >= 0) {
    const row = questions[fresh], place = placeOf(row.shipped, row.page);
    push('edited', `A question about a page with a vector of the ${trace.now} model ${place === 1 ? 'finds it' : `has it at place ${place}`}: ${row.page} scores ${two(row.shipped[place - 1][1])}. So the search does not look broken. It works for every page that has been embedded with the ${trace.now} model.`);
  } else push('edited', `No question here is about a page with a vector of the ${trace.now} model.`);
  push('all', `As shipped, ${trace.found.shipped} of ${count} ${count === 1 ? 'question' : 'questions'} ${trace.found.shipped === 1 ? 'finds its' : 'find their'} page first. Nothing failed on the way: the vectors of both models have the same length.`);
  push('refuse', trace.refusal ? `The rule reads the name of the model beside every vector, and refuses this index: ${trace.refusal}.` : 'The rule reads the name of the model beside every vector, and finds one model in this index.');
  push('again', `${trace.again ? `${several(trace.again, 'page is', 'pages are')} embedded again from ${trace.again === 1 ? 'its' : 'their'} text. Now every vector is of one model` : 'No page has to be embedded again: every vector is of one model already'}, and ${trace.found.ruled} of ${count} ${count === 1 ? 'question' : 'questions'} ${trace.found.ruled === 1 ? 'finds its' : 'find their'} page first.`);
  push('practice', `Practice variation: new vectors are written beside the old ones, and ${practice.done.length} of ${several(pages.length, 'page has', 'pages have')} one. As shipped the search uses the ${practice.shipped.part.model} model and finds ${practice.shipped.part.found} of ${count}. The answer uses the ${practice.answer.part.model} model, the newest that every page has: ${practice.answer.part.found} of ${count}.`);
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
  const { old, fresh } = followed(trace);
  const at = (kind) => beatIndex >= indexOf(kind);
  // Which question the bars show, and under which reading: first a question about a page with an old vector, then
  // one about an edited page, and after the pages are embedded again the first one once more.
  let question = -1, way = 'shipped', grow = 0;
  if (at('again')) { question = old >= 0 ? old : Math.max(fresh, 0); way = state('again', 1.6, 0.1) > 0 ? 'ruled' : 'shipped'; grow = way === 'ruled' ? state('again', 1.7, 1.2) : 1; if (way === 'shipped' && old < 0 && fresh < 0) question = -1; }
  else if (at('edited') && fresh >= 0) { question = fresh; grow = state('edited', 0.4, 1.4); }
  else if (at('ask') && old >= 0) { question = old; grow = beatIndex > indexOf('ask') ? 1 : state('ask', 0.5, 1.6); }
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, data,
    // The pages, one after another, each with the model of its vector.
    pages: Math.ceil(state('start', 0.3, 1.6) * trace.pages.length),
    question, way, grow,
    // The table of all questions as shipped, and its result.
    rows: Math.ceil(state('all', 0.3, 1.6) * trace.questions.length),
    shippedLine: state('all', 2.6, 0.5),
    // The refusal of the rule, the pages that are embedded again, the table with one model, and its result.
    refusal: state('refuse', 0.5, 0.5),
    again: Math.ceil(state('again', 0.3, 1.2) * trace.again),
    ruledRows: Math.ceil(state('again', 3.0, 0.8) * trace.questions.length),
    ruleLine: state('again', 4.0, 0.4),
    // The practice variation.
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// The pages stand in rows: a name, the model of the vector, the beginning of the text, and a bar for the match to
// the question that is shown. Under them a table of all questions, and one line for the practice variation.
export const X_NOTE = 28, ROWS = { head: 70, first: 88, row: 19, model: 62, text: 100, bar: 420, scale: 380, cut: 42 }, NOTE = { refusal: 250 }, TABLE = { head: 272, first: 288, row: 14, page: 300, shipped: 380, ruled: 600 }, CALL = { y: 364 };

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
  const { pages, questions, practice } = trace;
  const { model } = followed(trace);
  const count = questions.length;
  label_(ctx, 'vectors of two embedding models in one index: what does a question find?', X_NOTE, 30, INK, 13);
  label_(ctx, 'every page with the model that made its vector, and its match to one question', X_NOTE, 50, DIM);

  // The pages. A page that has been embedded again shows the new model in green. The page that the question is
  // about has a mark in front of its name.
  const shown = scene.question >= 0 ? questions[scene.question] : null;
  const scores = shown ? Object.fromEntries(shown[scene.way]) : {};
  const best = shown ? shown[scene.way][0][0] : null;
  const stale = pages.filter(([, made]) => made !== trace.now).map(([name]) => name);
  if (scene.pages > 0) label_(ctx, shown ? `match to: ${shown.question}` : 'page, the model of its vector, and its text', shown ? ROWS.bar : X_NOTE, ROWS.head, shown ? INK : DIM);
  pages.slice(0, scene.pages).forEach(([name, made], place) => {
    const y = ROWS.first + place * ROWS.row;
    const redone = stale.indexOf(name) >= 0 && stale.indexOf(name) < scene.again;
    const text = data.pages[place][1];
    if (shown && shown.page === name) bar(X_NOTE - 10, y - 9, 4, 10, INK);
    label_(ctx, name, X_NOTE, y, shown && shown.page === name ? INK : DIM);
    label_(ctx, redone ? trace.now : made, ROWS.model, y, redone ? GREEN : (made === trace.now ? INK : DIM));
    label_(ctx, text.length > ROWS.cut ? `${text.slice(0, ROWS.cut - 3)}...` : text, ROWS.text, y, DIM);
    if (shown) {
      const score = scores[name] || 0, first = name === best, right = name === shown.page;
      const color = scene.way === 'ruled' ? (first ? GREEN : TRACK) : (first ? (right ? INK : RED) : (right ? INK : TRACK));
      if (score > 0) bar(ROWS.bar, y - 8, Math.max(1, score * ROWS.scale * scene.grow), 9, color);
      if (scene.grow >= 1 && (first || right)) label_(ctx, `${two(score)}${first ? ', first' : `, place ${placeOf(shown[scene.way], name)}`}`, ROWS.bar + score * ROWS.scale + 8, y, color === TRACK ? DIM : color);
    }
  });

  // What the rule says about the index.
  say(scene.refusal, trace.refusal ? `the rule refuses the index: ${trace.refusal}` : 'the rule finds one model in the index', X_NOTE, NOTE.refusal, GREEN);

  // All questions: where the page of each stands as shipped, and with one model.
  if (scene.rows > 0) {
    label_(ctx, 'question', X_NOTE, TABLE.head, DIM);
    label_(ctx, 'its page', TABLE.page, TABLE.head, DIM);
    label_(ctx, 'as shipped', TABLE.shipped, TABLE.head, RED);
  }
  if (scene.ruledRows > 0) label_(ctx, 'with one model', TABLE.ruled, TABLE.head, GREEN);
  questions.forEach((row, place) => {
    const y = TABLE.first + place * TABLE.row;
    const was = placeOf(row.shipped, row.page), now = placeOf(row.ruled, row.page);
    if (place < scene.rows) {
      label_(ctx, row.question, X_NOTE, y, DIM);
      label_(ctx, `${row.page} ${model(row.page)}`, TABLE.page, y, DIM);
      label_(ctx, was === 1 ? 'first' : `place ${was}, behind ${row.shipped[0][0]}`, TABLE.shipped, y, was === 1 ? INK : RED);
    }
    if (place < scene.ruledRows) label_(ctx, now === 1 ? 'first' : `place ${now}, behind ${row.ruled[0][0]}`, TABLE.ruled, y, now === 1 ? GREEN : RED);
  });

  // The practice variation.
  say(scene.practice, `practice: ${practice.done.length} of ${pages.length} pages have a new vector beside the old one; as shipped the search uses ${practice.shipped.part.model}, the answer ${practice.answer.part.model}`, X_NOTE, CALL.y, AMBER);

  say(scene.shippedLine, `as shipped: ${trace.found.shipped} of ${count} ${count === 1 ? 'question' : 'questions'} ${trace.found.shipped === 1 ? 'finds its' : 'find their'} page first, and nothing failed`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with one model${trace.again ? `, after ${several(trace.again, 'page was', 'pages were')} embedded again` : ''}: ${trace.found.ruled} of ${count} ${trace.found.ruled === 1 ? 'finds its' : 'find their'} page first`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: part of the way, as shipped ${practice.shipped.part.found} of ${count} find their page; with the answer ${practice.answer.part.found} of ${count}`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 442, 4, 10, INK);
  label_(ctx, 'the page of the question', 40, 451);
  bar(230, 444, 18, 6, RED);
  label_(ctx, 'first as shipped, and wrong', 255, 451);
  bar(470, 444, 18, 6, GREEN);
  label_(ctx, 'with one model', 495, 451);
  bar(630, 444, 18, 6, AMBER);
  label_(ctx, 'practice: two vectors a page', 655, 451);
}
