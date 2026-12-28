// The lesson's animation, without a DOM: the same by_prompt, by_all, made_for,
// serve, told and counted as solution.py (and the cacheable and serve of the
// practice files), run on the same input (python/fixtures/requests.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// A line for each request: its id, its prompt, the settings that it asks for, how it is answered as shipped, the
// settings in which that answer was made for something else, and how it is answered with the rule. Under the
// lines stands the text that the key of the rule is made of, for the first request.
export const X_NOTE = 28;
export const ROWS = { head: 72, top: 92, pitch: 24, prompt: 56, asked: 160, shipped: 330, why: 540, rule: 760, box: 6, boxLeft: 12, boxUp: 7 };
export const KEY = { label: 304, text: 320 };
export const rowY = (place) => ROWS.top + ROWS.pitch * place;

// The drawable state at `elapsed` seconds: how many requests are there, how many are answered as shipped and
// with the rule, how much of each fading part is drawn, and the caption.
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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, text: byAll(data.requests[0]),
    rows: Math.ceil(state('requests', 0.45, 2.7) * size),
    shipped: Math.ceil(state('shipped', 0.45, 2.7) * size),
    why: state('wrong', 0.4, 0.5),
    oldResult: state('wrong', 1.6, 0.5),
    keyLine: state('key', 0.4, 0.5),
    ruled: Math.ceil(state('rule', 0.45, 2.7) * size),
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
  const size = trace.requests.length;
  const [hits, other, calls] = trace.counts.shipped;
  const [kept, wrong, made] = trace.counts.rule;
  const tried = trace.practice;
  label_(ctx, `an answer made for other settings: for ${other} of ${size} requests as shipped, and for ${wrong} of ${size} with the rule`, X_NOTE, 30, INK, 13);
  label_(ctx, 'the cache gives a request the answer that was kept under its key; the key decides whose answer that is', X_NOTE, 50, DIM);

  // The requests, as far as they have come, with how each is answered as shipped and with the rule. An answer
  // from the cache that was made for other settings is red, with a box before it; one of the rule is green.
  label_(ctx, 'id', X_NOTE, ROWS.head);
  label_(ctx, 'prompt', ROWS.prompt, ROWS.head);
  label_(ctx, 'asks for', ROWS.asked, ROWS.head);
  if (scene.shipped > 0) label_(ctx, 'as shipped', ROWS.shipped, ROWS.head);
  if (scene.ruled > 0) label_(ctx, 'with the rule', ROWS.rule, ROWS.head);
  trace.requests.slice(0, scene.rows).forEach((row, place) => {
    const y = rowY(place);
    label_(ctx, String(row.id), X_NOTE, y, INK);
    label_(ctx, row.prompt, ROWS.prompt, y);
    label_(ctx, row.asked, ROWS.asked, y, INK);
    if (place < scene.shipped) {
      const bad = differing(row).length > 0;
      label_(ctx, row.shipped.told, ROWS.shipped, y, bad ? RED : (row.shipped.cached ? INK : DIM));
      if (bad) bar(ROWS.shipped - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, RED);
    }
    if (place < scene.ruled) {
      label_(ctx, row.rule.told, ROWS.rule, y, row.rule.cached ? GREEN : DIM);
      if (row.rule.cached) bar(ROWS.rule - ROWS.boxLeft, y - ROWS.boxUp, ROWS.box, ROWS.box, GREEN);
    }
  });
  // In which settings each of those answers was made for something else.
  faded(scene.why, () => {
    label_(ctx, 'made for another', ROWS.why, ROWS.head, RED);
    trace.requests.forEach((row, place) => { if (differing(row).length > 0) label_(ctx, differing(row).join(', '), ROWS.why, rowY(place), RED); });
  });
  // The text that the key of the rule is made of, for the first request.
  faded(scene.keyLine, () => {
    label_(ctx, `the rule writes request ${trace.requests[0].id} as this text, with the names in sorted order, and hashes it:`, X_NOTE, KEY.label, DIM);
    label_(ctx, scene.text, X_NOTE, KEY.text, GREEN);
  });

  // The practice variation, and the three results.
  say(scene.practiceLine, `practice: ${warm(trace)} of ${tried.requests.length} requests ask for answers that vary, with a temperature above 0`, X_NOTE, 342, AMBER);
  say(scene.practiceLine, `practice: as shipped ${tried.shipped[0]} of ${tried.requests.length} come from the cache; with the answer ${tried.answer[0]}, and ${tried.answer[1]} are calls of the model`, X_NOTE, 364, AMBER);
  say(scene.oldResult, `as shipped: ${hits} of ${size} from the cache, ${other} of them made for other settings, ${calls} calls of the model`, X_NOTE, 386, RED);
  say(scene.newResult, `with the rule: ${kept} of ${size} from the cache, ${wrong} of them made for other settings, ${made} calls of the model`, X_NOTE, 404, GREEN);
  say(scene.practiceResult, 'practice: an answer that is meant to vary is not kept', X_NOTE, 422, AMBER);

  // The key.
  bar(30, 446, 18, 2, RED);
  label_(ctx, 'as shipped: the prompt is the key', 55, 451);
  bar(330, 446, 18, 2, GREEN);
  label_(ctx, 'the rule: every field that changes the answer', 355, 451);
  bar(778, 446, 18, 2, AMBER);
  label_(ctx, 'practice', 803, 451);
}
