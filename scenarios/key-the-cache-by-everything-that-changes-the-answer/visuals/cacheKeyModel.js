// The lesson's animation, without a DOM: the same by_prompt, by_all, made_for,
// serve, told and counted as solution.py (and the cacheable and serve of the
// practice files), run on the same input (python/fixtures/requests.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it
// In motion a part comes DROP px into its place, and a ring closes in on its part from CLOSE_IN px out: 0.3 seconds to
// close, and 0.4 to fade once it has closed. A part drops in over 0.4 seconds, and an answer from the cache glides
// down to its row over 0.6.
export const DROP = 8, CLOSE_IN = 6;
const RING_CLOSE = 0.3, RING_FADE = 0.4, COME = 0.4, GLIDE = 0.6;

// An error with the name that Python gives it.
const named = (name, message) => { const error = new Error(message); error.name = name; return error; };
// The fields that change the answer, as solution.py has them.
export const FIELDS = ['tenant', 'model', 'system', 'params', 'prompt'];
// A value as json.dumps writes it with sorted names and no blanks: a dictionary with its names in order, also
// inside another one, and a list in the order it has.
export function written(value) {
  if (Array.isArray(value)) return `[${value.map(written).join(',')}]`;
  if (value !== null && typeof value === 'object') return `{${Object.keys(value).sort().map((name) => `${JSON.stringify(name)}:${written(value[name])}`).join(',')}}`;
  return JSON.stringify(value);
}
// A field of a request, or the KeyError that Python gives when it is not there.
const field = (holder, name) => { if (!(name in holder)) throw named('KeyError', `'${name}'`); return holder[name]; };
// by_prompt, as shipped: the key is the prompt alone.
export const byPrompt = (request) => field(request, 'prompt');
// by_all, the rule: the key is made of every field that changes the answer. Python hashes this text to a key of
// one length; two requests have one hash when they have one text, so the picture keeps the text.
export function byAll(request) {
  const kept = {};
  for (const name of FIELDS) kept[name] = field(request, name);
  return written(kept);
}
// made_for: the settings that an answer is made for, in a few words.
export const madeFor = (request) => `${request.tenant} ${request.model} ${request.system} ${field(request.params, 'max_tokens')}`;
// serve: each request is answered from the cache when its key is there, and by a call of the model when not.
export function serve(requests, key) {
  const cache = new Map();
  return requests.map((request) => {
    const name = key(request);
    if (cache.has(name)) return [true, cache.get(name)];
    cache.set(name, madeFor(request));
    return [false, cache.get(name)];
  });
}
// told: one answer in words.
export const told = (request, [cached, settings]) => (!cached ? 'call' : (settings === madeFor(request) ? 'cache' : `cache: ${settings}`));
// counted: how many requests came from the cache, and how many of those got an answer made for other settings.
export function counted(requests, served) {
  if (requests.length !== served.length) throw named('ValueError', 'the requests and their answers are not as many');
  const hits = served.filter((pair) => pair[0]).length;
  return [hits, served.filter((pair, place) => pair[0] && pair[1] !== madeFor(requests[place])).length];
}
// cacheable of the practice files: as shipped every request, and with the answer only one whose temperature is
// zero or not named.
export const cacheable = (request, answer = true) => !answer || ('temperature' in request.params ? request.params.temperature : 0) === 0;
// serve of the practice files: a request that may not be kept is a call; the others use the cache of the rule.
export function servePractice(requests, answer = true) {
  const cache = new Map();
  let calls = 0;
  return requests.map((request) => {
    const name = cacheable(request, answer) ? byAll(request) : null;
    if (name !== null && cache.has(name)) return [true, cache.get(name)];
    calls += 1;
    if (name !== null) cache.set(name, calls);
    return [false, calls];
  });
}

// The room of the picture: the fields of the lesson; two to nine requests and one to eight of the practice
// variation, each with a whole id from 1 to 99, once; a tenant, a model and a system prompt of five small letters
// or digits at most; a prompt of thirteen small letters, blanks and question marks at most; and params that are a
// limit from 1 to 9999 with, if it is named, a temperature from 0 to 2 that is written with four signs at most.
export const ROOM = { requests: [2, 9], practice: [1, 8], id: 99, word: 5, prompt: 13, limit: 9999, heat: 2, digits: 4 };
const isWord = (text) => typeof text === 'string' && text.length >= 1 && text.length <= ROOM.word && [...text].every((sign) => (sign >= 'a' && sign <= 'z') || (sign >= '0' && sign <= '9'));
const isPrompt = (text) => typeof text === 'string' && text.length >= 1 && text.length <= ROOM.prompt && [...text].every((sign) => (sign >= 'a' && sign <= 'z') || sign === ' ' || sign === '?');
const isParams = (params) => params !== null && typeof params === 'object' && Object.keys(params).every((name) => name === 'max_tokens' || name === 'temperature')
  && Number.isInteger(params.max_tokens) && params.max_tokens >= 1 && params.max_tokens <= ROOM.limit && (!('temperature' in params) || (typeof params.temperature === 'number' && params.temperature >= 0 && params.temperature <= ROOM.heat && String(params.temperature).length <= ROOM.digits));
const isRequest = (request) => request !== null && Number.isInteger(request.id) && request.id >= 1 && request.id <= ROOM.id && isWord(request.tenant) && isWord(request.model) && isWord(request.system) && isPrompt(request.prompt)
  && isParams(request.params);
const fits = (requests, [least, most]) => Array.isArray(requests) && requests.length >= least && requests.length <= most && requests.every(isRequest) && new Set(requests.map((request) => request.id)).size === requests.length;

export function buildTrace(data) {
  if (JSON.stringify(data.fields) !== JSON.stringify(FIELDS)) throw named('ValueError', `the fields ${FIELDS.join(', ')}`);
  if (!fits(data.requests, ROOM.requests) || !fits(data.practice, ROOM.practice)) {
    throw named('ValueError', `${ROOM.requests[0]} to ${ROOM.requests[1]} requests and ${ROOM.practice[0]} to ${ROOM.practice[1]} of the practice variation, each with an id from 1 to ${ROOM.id}, once, a tenant, a model and a system prompt of ${ROOM.word} small letters or digits at most, a prompt of ${
      ROOM.prompt} small letters, blanks and question marks at most, a limit from 1 to ${ROOM.limit} and, if it is named, a temperature from 0 to ${ROOM.heat} with ${ROOM.digits} signs at most`);
  }
  const { requests, practice } = data;
  const ways = { shipped: serve(requests, byPrompt), rule: serve(requests, byAll) };
  const counts = {};
  for (const [name, served] of Object.entries(ways)) {
    const [hits, other] = counted(requests, served);
    counts[name] = [hits, other, requests.length - hits];
  }
  const tried = { shipped: servePractice(practice, false), answer: servePractice(practice, true) };
  const sums = (served) => [served.filter((pair) => pair[0]).length, served.filter((pair) => !pair[0]).length];
  return { requests: requests.map((request, place) => ({ id: request.id, prompt: request.prompt, asked: madeFor(request), shipped: { cached: ways.shipped[place][0], settings: ways.shipped[place][1], told: told(request, ways.shipped[place]) },
    rule: { cached: ways.rule[place][0], settings: ways.rule[place][1], told: told(request, ways.rule[place]) } })), counts,
    practice: { requests: practice.map((request, place) => ({ id: request.id, temperature: 'temperature' in request.params ? String(request.params.temperature) : 'none', shipped: tried.shipped[place], answer: tried.answer[place] })), shipped: sums(tried.shipped),
      answer: sums(tried.answer) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The requests, the cache as shipped, the answers made for other
// settings, the key of the rule, the cache with the rule, the two results, and the practice variation.
const DURATION = { requests: 4.2, shipped: 4.2, wrong: 4.4, key: 4.4, rule: 4.4, both: 4.2, practice: 4.2 };
// Items in a row: the last after "and", and commas between those before it.
export const joined = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
// The settings in which an answer was made for something else than was asked for, by their names.
export const NAMES = ['tenant', 'model', 'system', 'limit'];
export const differing = (row) => NAMES.filter((name, place) => row.asked.split(' ')[place] !== row.shipped.settings.split(' ')[place]);
// Every such setting of a trace, once, in the order of the names, as it is said in a sentence.
export const reasons = (trace) => NAMES.filter((name) => trace.requests.some((row) => differing(row).includes(name))).map((name) => `another ${name === 'system' ? 'system prompt' : name}`);
// How many requests of the practice variation ask for answers that vary: a temperature that is not named is no
// number, and so not above zero.
export const warm = (trace) => trace.practice.requests.filter((row) => Number(row.temperature) > 0).length;

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const size = trace.requests.length;
  const first = trace.requests[0];
  const [hits, other, calls] = trace.counts.shipped;
  const [kept, wrong, made] = trace.counts.rule;
  const why = reasons(trace);
  push('requests', `${size} requests to the gateway. Each has a prompt and asks for a tenant, a model, a version of the system prompt and a limit of the answer: request ${first.id} asks for ${first.asked}.`);
  push('shipped', `As shipped the key of the cache is the prompt alone. ${hits} of ${size} requests are answered from the cache, and each gets what was kept for the first request with its prompt.`);
  push('wrong', other === 0 ? 'None of those answers was made for other settings than the request asks for.'
    : `${other} of those answers ${other === 1 ? 'was' : 'were'} made for other settings: for ${joined(why)}. Nothing fails, and such an answer looks like any other.`);
  push('key', `The rule: the key is made of every field that changes the answer. The fields are written as one text with their names in sorted order, so that the same request gives the same text, and the text is hashed. Request ${first.id} gives a text of ${
    byAll(data.requests[0]).length} characters.`);
  push('rule', `With the rule ${kept} of ${size} requests are answered from the cache, and ${wrong} of them with an answer made for other settings. The other ${made} are calls of the model.`);
  push('both', `As shipped: ${hits} from the cache, ${other} of them made for other settings, ${calls} calls of the model. With the rule: ${kept} from the cache, ${wrong} of them made for other settings, ${made} calls. The rule costs calls, and every answer is the right one.`);
  push('practice', `Practice variation: ${warm(trace)} of ${trace.practice.requests.length} requests ask for answers that vary, with a temperature above 0. As shipped ${trace.practice.shipped[0]} requests come from the cache; with the answer ${
    trace.practice.answer[0]}, since an answer that is meant to vary is not kept.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// A line for each request: its id, its prompt, the settings that it asks for, how it is answered as shipped, the
// settings in which that answer was made for something else, and how it is answered with the rule. Under the
// lines stands the text that the key of the rule is made of, for the first request.
export const X_NOTE = 28;
export const ROWS = { head: 72, top: 92, pitch: 24, prompt: 56, asked: 160, shipped: 330, why: 540, rule: 760, box: 6, boxLeft: 12, boxUp: 7 };
export const KEY = { label: 304, text: 320 };
export const rowY = (place) => ROWS.top + ROWS.pitch * place;
// Whose kept answer each request gets under a key: the place of the first request with that key, which is its own
// place when its key is new and it is a call of the model.
export const keptFrom = (requests, key) => requests.map((request) => requests.findIndex((other) => key(other) === key(request)));
// A setting in a text of settings (a tenant, a model, a system prompt and a limit, with a blank between two): what
// comes before it in the text, after `lead`, and the setting.
export const wordAt = (lead, settings, place) => { const words = settings.split(' '); return [`${lead}${words.slice(0, place).map((word) => `${word} `).join('')}`, words[place]]; };
// The fields of the text that the rule makes of a request, in the order in which it writes them: each with what comes
// before it in the text.
export function fieldsOf(request) {
  const kept = {};
  for (const name of FIELDS) kept[name] = field(request, name);
  const parts = Object.keys(kept).sort().map((name) => `${JSON.stringify(name)}:${written(kept[name])}`);
  return parts.map((part, place) => [`{${parts.slice(0, place).map((one) => `${one},`).join('')}`, part]);
}
// The requests whose answer as shipped was made for other settings than they ask for.
export const badOf = (trace) => trace.requests.map((row, place) => (differing(row).length > 0 ? place : -1)).filter((place) => place >= 0);
// The lines under the table that a ring points into, each in the pieces that a ring closes on and what comes between
// them: the result as shipped and the result of the rule (what comes before the answers made for other settings, those
// answers, a comma, and the calls of the model); and the three counts of the practice variation: the requests that ask
// for answers that vary, those that come from the cache as shipped, and those with the answer.
export const PRACTICE_KEPT = 'an answer that is meant to vary is not kept';
export function linesOf(trace) {
  const size = trace.requests.length, tried = trace.practice, many = tried.requests.length;
  const [hits, other, calls] = trace.counts.shipped;
  const [kept, wrong, made] = trace.counts.rule;
  return {
    shipped: [`as shipped: ${hits} of ${size} from the cache, `, `${other} of them made for other settings`, ', ', `${calls} calls of the model`],
    rule: [`with the rule: ${kept} of ${size} from the cache, `, `${wrong} of them made for other settings`, ', ', `${made} calls of the model`],
    practice: [`${warm(trace)} of ${many} requests ask for answers that vary`, `as shipped ${tried.shipped[0]} of ${many} come from the cache`, `with the answer ${tried.answer[0]}`],
  };
}

// The drawable state at `elapsed` seconds: how many requests are there, how many are answered as shipped and
// with the rule, how much of each fading part is drawn, the caption, and the motion: how far each part has come, where
// each answer from the cache comes from, and the rings.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf_ = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf_(kind) ? 1 : (beatIndex === indexOf_(kind) ? ramp(local, from, duration) : 0));
  const size = trace.requests.length;
  const why = state('wrong', 0.4, 0.5), oldResult = state('wrong', 1.6, 0.5), keyLine = state('key', 0.4, 0.5), newResult = state('both', 0.4, 0.5);
  const practiceLine = state('practice', 0.4, 0.5), practiceResult = state('practice', 2.6, 0.5);

  // In motion. Each request comes at the moment that it is counted in and drops into its place. An answer that is a
  // call drops into its place too; an answer from the cache glides down to its row from the row of the request whose
  // answer was kept under its key, as shipped and with the rule. Each head drops in with the first answer under it,
  // and each setting in which an answer was made for something else drops in beside it, one after another.
  const from = { shipped: keptFrom(data.requests, byPrompt), rule: keptFrom(data.requests, byAll) };
  const comingOf = (kind, kept) => trace.requests.map((row, place) => state(kind, 0.45 + 2.7 * place / size, kept !== undefined && kept[place] !== place ? GLIDE : COME));
  const bad = badOf(trace);
  // Several parts one after another over a window of `span` seconds.
  const spread = (start, span, k, count) => start + span * k / Math.max(1, count - 1);
  const coming = { rows: comingOf('requests'), shipped: comingOf('shipped', from.shipped), ruled: comingOf('rule', from.rule), why: bad.map((place, k) => state('wrong', spread(0.4, 0.9, k, bad.length), COME)) };
  const heads = { shipped: state('shipped', 0.45, COME), why: state('wrong', 0.4, COME), rule: state('rule', 0.45, COME) };

  // The rings: each closes in on a part that its step points at, and is gone before the step ends.
  const rings = [];
  const ringOn = (spec, color, kind, start) => {
    if (beatIndex !== indexOf_(kind)) return;
    const close = ramp(local, start, RING_CLOSE), gone = ramp(local, start + 0.35, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  const part = (x, y, before, text) => ({ x, y, before, text, pad: 2 });
  const lines = linesOf(trace), first = trace.requests[0];
  // The requests: the prompt of the first, and then each setting that it asks for.
  ringOn(part(ROWS.prompt, rowY(0), '', first.prompt), INK, 'requests', 1.0);
  NAMES.forEach((name, k) => ringOn(part(ROWS.asked, rowY(0), ...wordAt('', first.asked, k)), INK, 'requests', 1.4 + 0.4 * k));
  // As shipped the prompt is the key: the prompt of each request that is answered from the cache, as its answer comes.
  trace.requests.forEach((row, place) => { if (row.shipped.cached) ringOn(part(ROWS.prompt, rowY(place), '', row.prompt), INK, 'shipped', 0.45 + 2.7 * place / size); });
  // The answers made for other settings, one after another: each setting that differs, in what the request asks for and
  // in what its answer was made for; and then how many such answers there are.
  bad.forEach((place, k) => {
    const row = trace.requests[place], start = spread(1.2, 1.0, k, bad.length);
    for (const name of differing(row)) {
      const index = NAMES.indexOf(name);
      ringOn(part(ROWS.asked, rowY(place), ...wordAt('', row.asked, index)), INK, 'wrong', start);
      ringOn(part(ROWS.shipped, rowY(place), ...wordAt('cache: ', row.shipped.settings, index)), RED, 'wrong', start);
    }
  });
  ringOn(part(X_NOTE, 386, lines.shipped[0], lines.shipped[1]), RED, 'wrong', 3.2);
  // The key of the rule: each field of the text, in the order in which the rule writes them.
  fieldsOf(data.requests[0]).forEach(([before, text], k) => ringOn(part(X_NOTE, KEY.text, before, text), GREEN, 'key', 1.2 + 0.5 * k));
  // With the rule: what the request whose answer was kept asks for, as an answer from the cache comes, and the answer
  // as it lands.
  trace.requests.forEach((row, place) => {
    if (!row.rule.cached) return;
    const source = from.rule[place], start = 0.45 + 2.7 * place / size;
    ringOn(part(ROWS.asked, rowY(source), '', trace.requests[source].asked), INK, 'rule', start);
    ringOn(part(ROWS.rule, rowY(place), '', row.rule.told), GREEN, 'rule', start + GLIDE);
  });
  // The two results: the answers made for other settings each way, and then the calls of the model each way.
  ringOn(part(X_NOTE, 386, lines.shipped[0], lines.shipped[1]), RED, 'both', 1.1);
  ringOn(part(X_NOTE, 404, lines.rule[0], lines.rule[1]), GREEN, 'both', 1.6);
  ringOn(part(X_NOTE, 386, lines.shipped.slice(0, 3).join(''), lines.shipped[3]), INK, 'both', 2.2);
  ringOn(part(X_NOTE, 404, lines.rule.slice(0, 3).join(''), lines.rule[3]), INK, 'both', 2.7);
  // The practice variation: how many requests ask for answers that vary, how many come from the cache each way, and
  // the result.
  const [vary, asShipped, answered] = lines.practice;
  ringOn(part(X_NOTE, 342, 'practice: ', vary), AMBER, 'practice', 1.1);
  ringOn(part(X_NOTE, 364, 'practice: ', asShipped), AMBER, 'practice', 1.6);
  ringOn(part(X_NOTE, 364, `practice: ${asShipped}; `, answered), AMBER, 'practice', 2.1);
  ringOn(part(X_NOTE, 422, 'practice: ', PRACTICE_KEPT), AMBER, 'practice', 3.2);

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, text: byAll(data.requests[0]),
    rows: Math.ceil(state('requests', 0.45, 2.7) * size),
    shipped: Math.ceil(state('shipped', 0.45, 2.7) * size),
    why,
    oldResult,
    keyLine,
    ruled: Math.ceil(state('rule', 0.45, 2.7) * size),
    newResult,
    practiceLine,
    practiceResult,
    finished,
    motion: { rings, ...coming, heads, from, texts: { oldResult, keyLine, newResult, practiceLine, practiceResult } } };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], rows: [], shipped: [], ruled: [], why: [], heads: {}, from: {}, texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
export const CHAR = 6.3;
// The width of a text of the table and the lines: measured by the canvas in their size where it can measure, and
// counted in signs where it cannot.
export const widthOf = (ctx, text) => { ctx.font = `10.5px ${MONO}`; return ctx.measureText(text)?.width ?? [...text].length * CHAR; };
// The box of a ring: a part of a text, from the left of its first sign to the right of its last, and from its top to
// its foot; `pad` px out.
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
  const m = scene.motion || REST;
  const off = (key) => away(got(m.texts, key));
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
  const size = trace.requests.length;
  const [, other] = trace.counts.shipped;
  const [, wrong] = trace.counts.rule;
  const tried = trace.practice;
  label_(ctx, `an answer made for other settings: for ${other} of ${size} requests as shipped, and for ${wrong} of ${size} with the rule`, X_NOTE, 30, INK, 13);
  label_(ctx, 'the cache gives a request the answer that was kept under its key; the key decides whose answer that is', X_NOTE, 50, DIM);

  // The requests, as far as they have come, with how each is answered as shipped and with the rule. An answer
  // from the cache that was made for other settings is red, with a box before it; one of the rule is green. In motion
  // a request drops into its place, and so does an answer that is a call; an answer from the cache glides down to its
  // row, with its box, from the row of the request whose answer was kept under its key; and each head drops in with the
  // first answer under it.
  const head = (progress, text, x) => say(progress, text, x, ROWS.head - away(progress));
  // Where an answer stands: dropping into its row, or on its way down from the row of the answer that it gets.
  const placed = (progress, kind, place) => {
    const source = m.from[kind] === undefined ? place : m.from[kind][place];
    return source === place ? rowY(place) - away(progress) : lerp(rowY(source), rowY(place), ease(progress));
  };
  label_(ctx, 'id', X_NOTE, ROWS.head);
  label_(ctx, 'prompt', ROWS.prompt, ROWS.head);
  label_(ctx, 'asks for', ROWS.asked, ROWS.head);
  if (scene.shipped > 0) head(got(m.heads, 'shipped'), 'as shipped', ROWS.shipped);
  if (scene.ruled > 0) head(got(m.heads, 'rule'), 'with the rule', ROWS.rule);
  trace.requests.slice(0, scene.rows).forEach((row, place) => {
    const progress = got(m.rows, place), y = rowY(place) - away(progress);
    say(progress, String(row.id), X_NOTE, y, INK);
    say(progress, row.prompt, ROWS.prompt, y);
    say(progress, row.asked, ROWS.asked, y, INK);
    if (place < scene.shipped) {
      const bad = differing(row).length > 0, shown = got(m.shipped, place), at_ = placed(shown, 'shipped', place);
      say(shown, row.shipped.told, ROWS.shipped, at_, bad ? RED : (row.shipped.cached ? INK : DIM));
      if (bad) faded(shown, () => bar(ROWS.shipped - ROWS.boxLeft, at_ - ROWS.boxUp, ROWS.box, ROWS.box, RED));
    }
    if (place < scene.ruled) {
      const shown = got(m.ruled, place), at_ = placed(shown, 'rule', place);
      say(shown, row.rule.told, ROWS.rule, at_, row.rule.cached ? GREEN : DIM);
      if (row.rule.cached) faded(shown, () => bar(ROWS.rule - ROWS.boxLeft, at_ - ROWS.boxUp, ROWS.box, ROWS.box, GREEN));
    }
  });
  // In which settings each of those answers was made for something else. In motion the head drops into its place, and
  // each setting drops in beside its answer, one after another.
  if (scene.why > 0) {
    const progress = got(m.heads, 'why');
    say(scene.why * progress, 'made for another', ROWS.why, ROWS.head - away(progress), RED);
    badOf(trace).forEach((place, k) => {
      const shown = got(m.why, k);
      say(scene.why * shown, differing(trace.requests[place]).join(', '), ROWS.why, rowY(place) - away(shown), RED);
    });
  }
  // The text that the key of the rule is made of, for the first request. In motion it rises into its place as it fades
  // in.
  say(scene.keyLine, `the rule writes request ${trace.requests[0].id} as this text, with the names in sorted order, and hashes it:`, X_NOTE, KEY.label + off('keyLine'), DIM);
  say(scene.keyLine, scene.text, X_NOTE, KEY.text + off('keyLine'), GREEN);

  // The practice variation, and the three results. In motion each rises into its place as it fades in.
  const lines = linesOf(trace), [vary, asShipped, answered] = lines.practice;
  say(scene.practiceLine, `practice: ${vary}, with a temperature above 0`, X_NOTE, 342 + off('practiceLine'), AMBER);
  say(scene.practiceLine, `practice: ${asShipped}; ${answered}, and ${tried.answer[1]} are calls of the model`, X_NOTE, 364 + off('practiceLine'), AMBER);
  say(scene.oldResult, lines.shipped.join(''), X_NOTE, 386 + off('oldResult'), RED);
  say(scene.newResult, lines.rule.join(''), X_NOTE, 404 + off('newResult'), GREEN);
  say(scene.practiceResult, `practice: ${PRACTICE_KEPT}`, X_NOTE, 422 + off('practiceResult'), AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: the prompt is the key', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: every field that changes the answer', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, over everything: each closes in on its part from a little way out, and fades once it has closed.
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
