// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other inputs, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, written, byPrompt, byAll, madeFor, serve, told, counted, cacheable, servePractice, joined, differing, reasons, warm, rowY, FIELDS, NAMES, X_NOTE, ROWS, KEY, ROOM, W, H, STEP_MS } from '../scenarios/key-the-cache-by-everything-that-changes-the-answer/visuals/cacheKeyModel.js';

const from = (relative) => new URL(`../scenarios/key-the-cache-by-everything-that-changes-the-answer/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('requests.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const python = JSON.parse(fs.readFileSync(from('keys.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace, data);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const at = (kind, seconds) => beatOf(kind).start + seconds;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
// A context that writes down what is drawn: texts and filled boxes, and apart from them the boxes that clear the canvas.
function recorder() {
  const calls = new Set();
  const written_ = [], rects = [], clears = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target_, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written_.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font, base: state.textBaseline });
      if (name === 'fillRect' && args[2] === W && args[3] === H) clears.push([args[0], args[1], state.fillStyle, state.globalAlpha, written_.length + rects.length]);
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target_, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written: written_, rects, clears };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// A place in the picture, kept to four decimals.
const four = (value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
// The lesson, written out here: the nine requests with their prompt, the settings that each asks for, how each is answered as shipped, in which setting that answer was made for something else, and how each is answered with the rule.
const FIRST = 'acme m1 s1 200';
const LINES = [{ id: 1, prompt: 'refund time?', asked: 'acme m1 s1 200', old: 'call', why: '', fresh: 'call' }, { id: 2, prompt: 'refund time?', asked: 'acme m1 s1 200', old: 'cache', why: '', fresh: 'cache' },
  { id: 3, prompt: 'refund time?', asked: 'bolt m1 s1 200', old: `cache: ${FIRST}`, why: 'tenant', fresh: 'call' }, { id: 4, prompt: 'refund time?', asked: 'acme m2 s1 200', old: `cache: ${FIRST}`, why: 'model', fresh: 'call' },
  { id: 5, prompt: 'refund time?', asked: 'acme m1 s2 200', old: `cache: ${FIRST}`, why: 'system', fresh: 'call' }, { id: 6, prompt: 'refund time?', asked: 'acme m1 s1 50', old: `cache: ${FIRST}`, why: 'limit', fresh: 'call' },
  { id: 7, prompt: 'invoice copy?', asked: 'bolt m1 s1 200', old: 'call', why: '', fresh: 'call' }, { id: 8, prompt: 'refund time?', asked: 'bolt m1 s1 200', old: `cache: ${FIRST}`, why: 'tenant', fresh: 'cache' },
  { id: 9, prompt: 'refund time?', asked: 'acme m1 s2 200', old: `cache: ${FIRST}`, why: 'system', fresh: 'cache' }];
// Places in the picture, worked out apart from the model. A request has a line: the first at 92 and the others 24 apart, under headings at 72. Its id stands at 28, its prompt at 56, what it asks for at 160, how it is answered as shipped at 330, in which setting that
// answer was made for something else at 540, and how it is answered with the rule at 760. A box of 6 stands 12 left of an answer as shipped that was made for other settings, 7 above its line, and of an answer from the cache with the rule. Under the lines, at 304 and
// 320, stand a label and the text that the key of the rule is made of.
const Y = (place) => 92 + 24 * place;
const TITLE = 'an answer made for other settings: for 6 of 9 requests as shipped, and for 0 of 9 with the rule';
const SECOND = 'the cache gives a request the answer that was kept under its key; the key decides whose answer that is';
const KEY_LABEL = 'the rule writes request 1 as this text, with the names in sorted order, and hashes it:';
const KEY_TEXT = '{"model":"m1","params":{"max_tokens":200,"temperature":0},"prompt":"refund time?","system":"s1","tenant":"acme"}';
const PRACTICE = 'practice: 3 of 7 requests ask for answers that vary, with a temperature above 0';
const PRACTICE_CACHE = 'practice: as shipped 4 of 7 come from the cache; with the answer 2, and 5 are calls of the model';
const OLD_LINE = 'as shipped: 7 of 9 from the cache, 6 of them made for other settings, 2 calls of the model';
const NEW_LINE = 'with the rule: 3 of 9 from the cache, 0 of them made for other settings, 6 calls of the model';
const PRACTICE_LINE = 'practice: an answer that is meant to vary is not kept';
const textsAt = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
// The texts of the headings, the requests and the key, and every box above the key of the picture, each with how strongly it is drawn.
const table = (picture) => picture.written.filter((entry) => entry.y > 60 && entry.y < 330).map((entry) => [entry.text, entry.x, entry.y, entry.color, four(entry.alpha)]);
const boxes = (picture) => picture.rects.filter((rect) => rect.y < 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color, four(rect.alpha)]);
// What the texts must be for a state of the scene, in the order in which they are drawn.
const wantedTable = (now) => [['id', 28, 72, DIM, 1], ['prompt', 56, 72, DIM, 1], ['asks for', 160, 72, DIM, 1], ...((now.shipped ?? 0) > 0 ? [['as shipped', 330, 72, DIM, 1]] : []), ...((now.ruled ?? 0) > 0 ? [['with the rule', 760, 72, DIM, 1]] : []),
  ...LINES.slice(0, now.rows ?? 0).flatMap((line, place) => [[String(line.id), 28, Y(place), INK, 1], [line.prompt, 56, Y(place), DIM, 1], [line.asked, 160, Y(place), INK, 1],
    ...(place < (now.shipped ?? 0) ? [[line.old, 330, Y(place), line.why ? RED : (line.old === 'cache' ? INK : DIM), 1]] : []), ...(place < (now.ruled ?? 0) ? [[line.fresh, 760, Y(place), line.fresh === 'cache' ? GREEN : DIM, 1]] : [])]),
  ...((now.why ?? 0) > 0 ? [['made for another', 540, 72, RED, four(now.why)], ...LINES.flatMap((line, place) => (line.why ? [[line.why, 540, Y(place), RED, four(now.why)]] : []))] : []),
  ...((now.keyLine ?? 0) > 0 ? [[KEY_LABEL, 28, 304, DIM, four(now.keyLine)], [KEY_TEXT, 28, 320, GREEN, four(now.keyLine)]] : [])];
// What the boxes must be: a red box before each answer as shipped that was made for other settings, and a green one before each answer from the cache with the rule.
const wantedBoxes = (now) => LINES.slice(0, now.rows ?? 0).flatMap((line, place) => [...(place < (now.shipped ?? 0) && line.why ? [[318, Y(place) - 7, 6, 6, RED, 1]] : []), ...(place < (now.ruled ?? 0) && line.fresh === 'cache' ? [[748, Y(place) - 7, 6, 6, GREEN, 1]] : [])]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
// The two ends of a text at 0.6 em a character and a width of 1.1, as the audit of the figure text measures it.
const wideOf = (entry) => [...entry.text].length * 6.3 * 1.1 * (entry.y === 30 ? 13 / 10.5 : 1);
const rightOf = (entry) => entry.x + wideOf(entry);
// No two texts of one line meet.
const meeting = (picture) => {
  const found = [];
  for (const y of new Set(picture.written.map((entry) => entry.y))) {
    const spans = picture.written.filter((entry) => entry.y === y).map((entry) => [entry.x, rightOf(entry), entry.text]).sort((first, second) => first[0] - second[0]);
    for (let place = 1; place < spans.length; place += 1) if (spans[place][0] < spans[place - 1][1]) found.push([y, spans[place - 1][2], spans[place][2]]);
  }
  return found;
};
const other = (changed_) => { const given = { ...data, ...changed_ }; const traced = buildTrace(given); const line = buildTimeline(traced, given); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const named = (name, message) => (error) => error.name === name && (message === undefined || error.message === message);
const asked = (id, tenant, model, system, limit, prompt, heat) => ({ id, tenant, model, system, params: heat === undefined ? { max_tokens: limit } : { temperature: heat, max_tokens: limit }, prompt });

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([data.fields, data.requests.map((request) => [request.id, request.prompt, madeFor(request), Object.keys(request.params).join(' ')]), data.practice.map((request) => [request.id, request.prompt, request.params.temperature ?? 'none']),
    trace.requests.map((row) => [row.id, row.prompt, row.asked, row.shipped.told, row.rule.told]), trace.counts, trace.practice],
    [['tenant', 'model', 'system', 'params', 'prompt'], LINES.map((line, place) => [line.id, line.prompt, line.asked, place === 1 ? 'max_tokens temperature' : 'temperature max_tokens']),
      [[1, 'refund time?', 0], [2, 'refund time?', 0], [3, 'name a slogan', 0.8], [4, 'name a slogan', 0.8], [5, 'name a slogan', 0.8], [6, 'refund time?', 'none'], [7, 'refund time?', 'none']],
      LINES.map((line) => [line.id, line.prompt, line.asked, line.old, line.fresh]), { shipped: [7, 6, 2], rule: [3, 0, 6] },
      { requests: [{ id: 1, temperature: '0', shipped: [false, 1], answer: [false, 1] }, { id: 2, temperature: '0', shipped: [true, 1], answer: [true, 1] }, { id: 3, temperature: '0.8', shipped: [false, 2], answer: [false, 2] },
        { id: 4, temperature: '0.8', shipped: [true, 2], answer: [false, 3] }, { id: 5, temperature: '0.8', shipped: [true, 2], answer: [false, 4] }, { id: 6, temperature: 'none', shipped: [false, 3], answer: [false, 5] },
        { id: 7, temperature: 'none', shipped: [true, 3], answer: [true, 5] }], shipped: [4, 3], answer: [2, 5] }]);
  // The lesson once more, by hand: which requests have the prompt of an earlier one, which have every field of an earlier one, and in which setting the first request with their prompt differs from them.
  const earlier = (same) => data.requests.map((request, place) => data.requests.slice(0, place).some((before) => same(before, request)));
  const alike = (one, another) => ['tenant', 'model', 'system', 'prompt'].every((name) => one[name] === another[name]) && one.params.max_tokens === another.params.max_tokens && one.params.temperature === another.params.temperature;
  assert.deepEqual([earlier((one, another) => one.prompt === another.prompt), earlier(alike), LINES.map((line) => line.old !== 'call'), LINES.map((line) => line.fresh === 'cache'),
    LINES.map((line) => (line.old.startsWith('cache: ') ? ['tenant', 'model', 'system', 'limit'].filter((name, place) => line.asked.split(' ')[place] !== FIRST.split(' ')[place]).join(', ') : '')), LINES.map((line) => line.why)],
    [[false, true, true, true, true, true, false, true, true], [false, true, false, false, false, false, false, true, true], [false, true, true, true, true, true, false, true, true], [false, true, false, false, false, false, false, true, true],
      ['', '', 'tenant', 'model', 'system', 'limit', '', 'tenant', 'system'], ['', '', 'tenant', 'model', 'system', 'limit', '', 'tenant', 'system']],
    'seven requests have the prompt of an earlier one and are answered from the cache as shipped; three have every field of an earlier one and are answered from the cache with the rule');

  // The port of the functions, against what Python gives: for 18 requests made by hand the text that the key is made of, the key as shipped, what an answer is made for, and whether the request may be kept in both versions of the practice variation; for 5 lists of them
  // how each request is served; and the requests that are refused.
  for (const [request, text, key, prompt, made, kept, keptAnswer] of python.texts) {
    assert.deepEqual([byAll(request), byPrompt(request), madeFor(request), cacheable(request, false), cacheable(request, true), cacheable(request), key.length], [text, prompt, made, kept, keptAnswer, keptAnswer, 64], JSON.stringify(request));
  }
  for (const [one, textOne, keyOne] of python.texts) for (const [another, textAnother, keyAnother] of python.texts) assert.equal(byAll(one) === byAll(another), keyOne === keyAnother, 'two requests have one text when they have one key');
  for (const [places, shipped, rule, tellings, counts, starter, answer] of python.served) {
    const requests = places.map((place) => python.texts[place][0]);
    const before = JSON.stringify(requests);
    assert.deepEqual([serve(requests, byPrompt), serve(requests, byAll), serve(requests, byAll).map((pair, place) => told(requests[place], pair)), counted(requests, serve(requests, byPrompt)), servePractice(requests, false), servePractice(requests, true), servePractice(requests)],
      [shipped, rule, tellings, counts, starter, answer, answer], JSON.stringify(places));
    assert.equal(JSON.stringify(requests), before, 'the requests are as they were');
  }
  for (const [request, refusal] of python.refused) assert.throws(() => byAll(request), named(refusal.error, refusal.says), JSON.stringify(request));
  assert.deepEqual([python.texts.length, new Set(python.texts.map((row) => row[1])).size, python.texts.filter((row) => !row[6]).length, python.served.length, python.served.map((row) => row[0].length), python.refused.map((row) => row[1].says)],
    [18, 15, 2, 5, [11, 5, 6, 0, 8], ["'tenant'", "'params'", "'prompt'"]]);

  // The same functions, against what they must give, worked out by hand.
  const first = asked(1, 'acme', 'm1', 's1', 200, 'refund time?', 0);
  assert.deepEqual([written({ b: 1, a: { d: [2, { z: null, y: true }], c: 'x' } }), written([]), written({}), written('say "hi"\\'), written(0.8), written(null), written(false), byAll(first), byAll({ ...first, id: 7, user: 'u1' }) === byAll(first),
    byAll({ prompt: first.prompt, params: { max_tokens: 200, temperature: 0 }, system: 's1', model: 'm1', tenant: 'acme' }) === byAll(first), byAll(asked(1, 'acme', 'm1', 's1', 200, 'refund time?')) === byAll(first), byPrompt(first), madeFor(first),
    madeFor(asked(2, 'bolt', 'm2', 's2', 50, 'x')), byPrompt({ prompt: 'X  y' }), told(first, [false, 'acme m1 s1 200']), told(first, [true, 'acme m1 s1 200']), told(first, [true, 'bolt m1 s1 200']), told(first, [false, 'bolt m1 s1 200'])],
    ['{"a":{"c":"x","d":[2,{"y":true,"z":null}]},"b":1}', '[]', '{}', '"say \\"hi\\"\\\\"', '0.8', 'null', 'false', KEY_TEXT, true, true, false, 'refund time?', 'acme m1 s1 200', 'bolt m2 s2 50', 'X  y', 'call', 'cache', 'cache: bolt m1 s1 200', 'call'],
    'a dictionary is written with its names in sorted order, also inside a list inside another dictionary; an id and a user do not change the text, the order of the names does not, and a temperature that is not named gives another text than a temperature of 0');
  const few = [first, asked(2, 'bolt', 'm1', 's1', 200, 'refund time?', 0), asked(3, 'acme', 'm1', 's1', 200, 'x', 0), asked(4, 'bolt', 'm1', 's1', 200, 'refund time?', 0), asked(5, 'acme', 'm1', 's1', 200, 'refund time?', 0.8), asked(6, 'acme', 'm1', 's1', 200, 'refund time?', 0.8)];
  assert.deepEqual([serve(few, byPrompt), serve(few, byAll), serve([], byAll), counted(few, serve(few, byPrompt)), counted(few, serve(few, byAll)), counted([], []), counted([first, first], [[false, 'bolt m1 s1 200'], [true, 'acme m1 s1 50']]), [first, few[4], asked(7, 'a', 'b', 'c', 1, 'x'), asked(8, 'a', 'b', 'c', 1, 'x', 0.01)].map((request) => cacheable(request)),
    [first, few[4]].map((request) => cacheable(request, false)), servePractice(few, false), servePractice(few), servePractice([few[4], first, few[4], first]), servePractice([])],
    [[[false, 'acme m1 s1 200'], [true, 'acme m1 s1 200'], [false, 'acme m1 s1 200'], [true, 'acme m1 s1 200'], [true, 'acme m1 s1 200'], [true, 'acme m1 s1 200']],
      [[false, 'acme m1 s1 200'], [false, 'bolt m1 s1 200'], [false, 'acme m1 s1 200'], [true, 'bolt m1 s1 200'], [false, 'acme m1 s1 200'], [true, 'acme m1 s1 200']], [], [4, 2], [2, 0], [0, 0], [1, 1], [true, false, true, false], [true, true],
      [[false, 1], [false, 2], [false, 3], [true, 2], [false, 4], [true, 4]], [[false, 1], [false, 2], [false, 3], [true, 2], [false, 4], [false, 5]], [[false, 1], [false, 2], [false, 3], [true, 2]], []],
    'as shipped the fifth request gets the answer of the first, which was made for a temperature of 0: the limit and the three other settings are the same, so it is not told as one for other settings; in the practice variation a request that varies is a call every time');
  assert.throws(() => counted(few, []), named('ValueError'));
  assert.throws(() => madeFor({ tenant: 'a', model: 'b', system: 'c', params: {} }), named('KeyError', "'max_tokens'"));
  assert.throws(() => byPrompt({ tenant: 'a' }), named('KeyError', "'prompt'"));
  assert.deepEqual([joined([]), joined(['a']), joined(['a', 'b']), joined(['a', 'b', 'c']), trace.requests.map((row) => differing(row).join(', ')), differing({ asked: 'acme m1 s1 200', shipped: { told: 'cache: bolt m2 s1 50', settings: 'bolt m2 s1 50' } }),
    differing({ asked: 'acme m1 s1 200', shipped: { told: 'cache', settings: 'acme m1 s1 200' } }), reasons(trace), reasons({ requests: [{ asked: 'a b c 1', shipped: { told: 'cache: a b d 2', settings: 'a b d 2' } }] }), reasons({ requests: [] }), warm(trace),
    warm({ practice: { requests: [{ temperature: 'none' }, { temperature: '0' }, { temperature: '0.01' }, { temperature: '2' }] } }), [0, 1, 8].map(rowY), FIELDS, NAMES, X_NOTE, ROWS, KEY, ROOM],
    ['', 'a', 'a and b', 'a, b and c', LINES.map((line) => line.why), ['tenant', 'model', 'limit'], [], ['another tenant', 'another model', 'another system prompt', 'another limit'], ['another system prompt', 'another limit'], [], 3, 2, [92, 116, 284],
      ['tenant', 'model', 'system', 'params', 'prompt'], ['tenant', 'model', 'system', 'limit'], 28, { head: 72, top: 92, pitch: 24, prompt: 56, asked: 160, shipped: 330, why: 540, rule: 760, box: 6, boxLeft: 12, boxUp: 7 }, { label: 304, text: 320 },
      { requests: [2, 9], practice: [1, 8], id: 99, word: 5, prompt: 13, limit: 9999, heat: 2, digits: 4 }]);

  // Inputs that the picture refuses, each with the name of its error.
  const changed = (changes) => ({ requests: data.requests.map((request, place) => (place === 1 ? { ...request, ...changes } : request)) });
  const FIELDS_ = 'the fields tenant, model, system, params, prompt';
  const ROOM_ = '2 to 9 requests and 1 to 8 of the practice variation, each with an id from 1 to 99, once, a tenant, a model and a system prompt of 5 small letters or digits at most, a prompt of 13 small letters, blanks and question marks at most, a limit from 1 to 9999 and, '
    + 'if it is named, a temperature from 0 to 2 with 4 signs at most';
  for (const [given, name, message] of [[{ fields: ['tenant', 'model', 'system', 'prompt'] }, 'ValueError', FIELDS_], [{ fields: ['model', 'tenant', 'system', 'params', 'prompt'] }, 'ValueError', FIELDS_], [{ fields: [] }, 'ValueError', FIELDS_],
    [{ requests: data.requests.slice(0, 1) }, 'ValueError', ROOM_], [{ requests: [...data.requests, asked(10, 'acme', 'm1', 's1', 200, 'x', 0)] }, 'ValueError', ROOM_], [{ requests: [] }, 'ValueError', ROOM_], [{ requests: 'none' }, 'ValueError', ROOM_],
    [{ practice: [] }, 'ValueError', ROOM_], [{ practice: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((id) => asked(id, 'acme', 'm1', 's1', 200, 'x', 0)) }, 'ValueError', ROOM_], [{ practice: [asked(1, 'acme', 'm1', 's1', 200, 'X', 0)] }, 'ValueError', ROOM_],
    [changed({ id: 1 }), 'ValueError', ROOM_], [changed({ id: 0 }), 'ValueError', ROOM_], [changed({ id: 100 }), 'ValueError', ROOM_], [changed({ id: 2.5 }), 'ValueError', ROOM_], [changed({ id: '2' }), 'ValueError', ROOM_], [changed({ tenant: 'acmeco' }), 'ValueError', ROOM_],
    [changed({ tenant: 'Acme' }), 'ValueError', ROOM_], [changed({ tenant: '' }), 'ValueError', ROOM_], [changed({ tenant: null }), 'ValueError', ROOM_], [changed({ tenant: 'a b' }), 'ValueError', ROOM_], [changed({ model: 'model6' }), 'ValueError', ROOM_],
    [changed({ model: 7 }), 'ValueError', ROOM_], [changed({ system: 's-1' }), 'ValueError', ROOM_], [changed({ system: undefined }), 'ValueError', ROOM_], [changed({ prompt: 'a prompt of xx' }), 'ValueError', ROOM_], [changed({ prompt: 'Refund?' }), 'ValueError', ROOM_],
    [changed({ prompt: '' }), 'ValueError', ROOM_], [changed({ prompt: 'refund 2?' }), 'ValueError', ROOM_], [changed({ prompt: null }), 'ValueError', ROOM_], [changed({ params: null }), 'ValueError', ROOM_], [changed({ params: [200] }), 'ValueError', ROOM_],
    [changed({ params: {} }), 'ValueError', ROOM_], [changed({ params: { max_tokens: 0 } }), 'ValueError', ROOM_], [changed({ params: { max_tokens: 10000 } }), 'ValueError', ROOM_], [changed({ params: { max_tokens: 1.5 } }), 'ValueError', ROOM_],
    [changed({ params: { max_tokens: '200' } }), 'ValueError', ROOM_], [changed({ params: { max_tokens: 200, top_p: 1 } }), 'ValueError', ROOM_], [changed({ params: { max_tokens: 200, temperature: -0.1 } }), 'ValueError', ROOM_],
    [changed({ params: { max_tokens: 200, temperature: 2.1 } }), 'ValueError', ROOM_], [changed({ params: { max_tokens: 200, temperature: '0' } }), 'ValueError', ROOM_], [changed({ params: { max_tokens: 200, temperature: 0.125 } }), 'ValueError', ROOM_],
    [changed({ params: { max_tokens: 200, temperature: null } }), 'ValueError', ROOM_], [{ requests: [null, null] }, 'ValueError', ROOM_], [{ requests: ['a', 'b'] }, 'ValueError', ROOM_], [{ fields: [], requests: [] }, 'ValueError', FIELDS_]]) {
    assert.throws(() => buildTrace({ ...data, ...given }), named(name, message), JSON.stringify(given).slice(0, 160));
  }

  // Other inputs, on which the answers fall another way, and what stands at the edge of the room.
  const clean = other({ requests: [asked(4, 'acme', 'm1', 's1', 200, 'refund time?', 0), asked(5, 'acme', 'm1', 's1', 200, 'refund time?', 0)], practice: [asked(1, 'acme', 'm1', 's1', 200, 'x')] });
  const one = other({ requests: [asked(1, 'acme', 'm1', 's1', 200, 'refund time?', 0), asked(2, 'bolt', 'm1', 's1', 50, 'refund time?', 0), asked(3, 'crest', 'm1', 's1', 200, 'invoice copy?', 0)], practice: [asked(1, 'acme', 'm1', 's1', 200, 'x', 0.5), asked(2, 'acme', 'm1', 's1', 200, 'x', 0.5)] });
  const end = (given_) => drawn(999, given_.of);
  const lines = (given_) => [30, 342, 364, 386, 404, 422].map((y) => textsAt(end(given_), y)[0][0]);
  assert.deepEqual([clean.traced.counts, clean.traced.practice, lines(clean), clean.line.beats.map((beat) => beat.caption), table(end(clean)), boxes(end(clean)), [0.4, 0.5, 1.7, 1.9].map((seconds) => clean.of(seconds).rows),
    [0.4, 0.5, 1.7, 1.9].map((seconds) => clean.of(clean.line.beats[1].start + seconds).shipped), [0.4, 0.5, 1.7, 1.9].map((seconds) => clean.of(clean.line.beats[4].start + seconds).ruled), [clean.of(999).rows, clean.of(999).shipped, clean.of(999).ruled]],
    [{ shipped: [1, 0, 1], rule: [1, 0, 1] }, { requests: [{ id: 1, temperature: 'none', shipped: [false, 1], answer: [false, 1] }], shipped: [0, 1], answer: [0, 1] },
      ['an answer made for other settings: for 0 of 2 requests as shipped, and for 0 of 2 with the rule', 'practice: 0 of 1 requests ask for answers that vary, with a temperature above 0',
        'practice: as shipped 0 of 1 come from the cache; with the answer 0, and 1 are calls of the model', 'as shipped: 1 of 2 from the cache, 0 of them made for other settings, 1 calls of the model',
        'with the rule: 1 of 2 from the cache, 0 of them made for other settings, 1 calls of the model', PRACTICE_LINE],
      ['2 requests to the gateway. Each has a prompt and asks for a tenant, a model, a version of the system prompt and a limit of the answer: request 4 asks for acme m1 s1 200.',
        'As shipped the key of the cache is the prompt alone. 1 of 2 requests are answered from the cache, and each gets what was kept for the first request with its prompt.', 'None of those answers was made for other settings than the request asks for.',
        'The rule: the key is made of every field that changes the answer. The fields are written as one text with their names in sorted order, so that the same request gives the same text, and the text is hashed. Request 4 gives a text of 112 characters.',
        'With the rule 1 of 2 requests are answered from the cache, and 0 of them with an answer made for other settings. The other 1 are calls of the model.',
        'As shipped: 1 from the cache, 0 of them made for other settings, 1 calls of the model. With the rule: 1 from the cache, 0 of them made for other settings, 1 calls. The rule costs calls, and every answer is the right one.',
        'Practice variation: 0 of 1 requests ask for answers that vary, with a temperature above 0. As shipped 0 requests come from the cache; with the answer 0, since an answer that is meant to vary is not kept.'],
      [['id', 28, 72, DIM, 1], ['prompt', 56, 72, DIM, 1], ['asks for', 160, 72, DIM, 1], ['as shipped', 330, 72, DIM, 1], ['with the rule', 760, 72, DIM, 1], ['4', 28, 92, INK, 1], ['refund time?', 56, 92, DIM, 1], ['acme m1 s1 200', 160, 92, INK, 1], ['call', 330, 92, DIM, 1],
        ['call', 760, 92, DIM, 1], ['5', 28, 116, INK, 1], ['refund time?', 56, 116, DIM, 1], ['acme m1 s1 200', 160, 116, INK, 1], ['cache', 330, 116, INK, 1], ['cache', 760, 116, GREEN, 1], ['made for another', 540, 72, RED, 1],
        ['the rule writes request 4 as this text, with the names in sorted order, and hashes it:', 28, 304, DIM, 1], [KEY_TEXT, 28, 320, GREEN, 1]],
      [[748, 109, 6, 6, GREEN, 1]], [0, 1, 1, 2], [0, 1, 1, 2], [0, 1, 1, 2], [2, 2, 2]],
    'two requests that ask the same: the second comes from the cache both ways, rightly; no answer is red, and only the heading of the settings stands in its column');
  assert.deepEqual([one.traced.counts, one.traced.requests.map((row) => [row.shipped.told, row.rule.told]), one.traced.practice.shipped, one.traced.practice.answer, lines(one)[0], lines(one)[1], lines(one)[2], one.line.beats[2].caption,
    table(end(one)).filter((entry) => entry[1] === 540), boxes(end(one)), textsAt(end(one), 320)[0][0], one.of(0).text === byAll(one.given.requests[0]), byAll(one.given.requests[1]) === KEY_TEXT],
    [{ shipped: [1, 1, 2], rule: [0, 0, 3] }, [['call', 'call'], ['cache: acme m1 s1 200', 'call'], ['call', 'call']], [1, 1], [0, 2], 'an answer made for other settings: for 1 of 3 requests as shipped, and for 0 of 3 with the rule',
      'practice: 2 of 2 requests ask for answers that vary, with a temperature above 0', 'practice: as shipped 1 of 2 come from the cache; with the answer 0, and 2 are calls of the model',
      '1 of those answers was made for other settings: for another tenant and another limit. Nothing fails, and such an answer looks like any other.', [['made for another', 540, 72, RED, 1], ['tenant, limit', 540, 116, RED, 1]], [[318, 109, 6, 6, RED, 1]], KEY_TEXT, true, false],
    'one answer made for another tenant and another limit at once: both settings are named, and with the rule no request comes from the cache');
  // Words with the first and the last digit and the last letter are taken.
  const digits = other({ requests: [asked(1, 'a9', 'z0', 's1', 5, 'x', 0), asked(2, 'a9', 'z0', 's1', 5, 'x', 0)], practice: [asked(1, 'a9', 'z0', 's1', 5, 'x')] });
  assert.deepEqual([digits.traced.counts, digits.traced.requests[1].asked], [{ shipped: [1, 0, 1], rule: [1, 0, 1] }, 'a9 z0 s1 5']);
  // What stands at the edge of the room: nine requests with words of five letters, prompts of thirteen, the largest limit and id, and eight requests of the practice variation.
  const wide = other({ requests: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((place) => asked(90 + place, place % 2 ? 'aaaaa' : 'bbbbb', place % 3 ? 'mmmmm' : 'nnnnn', 'sssss', place === 4 ? 1 : 9999, 'a prompt of ?', 1.25)),
    practice: [1, 2, 3, 4, 5, 6, 7, 8].map((place) => asked(place, 'aaaaa', 'mmmmm', 'sssss', 9999, 'a prompt of ?', place % 2 ? 1.25 : 0)) });
  const lastWide = end(wide);
  assert.deepEqual([wide.traced.counts, wide.traced.practice.shipped, wide.traced.practice.answer, Math.max(...lastWide.written.map(rightOf)) <= W, Math.round(Math.max(...lastWide.written.filter((entry) => entry.y !== 451).map(rightOf))), textsAt(lastWide, 320)[0][0].length,
    Math.round(28 + 124 * 6.3 * 1.1), table(lastWide).filter((entry) => entry[2] === 164).map((entry) => entry[0]), table(lastWide).filter((entry) => entry[1] === 540).map((entry) => entry[0]), Math.round(160 + 22 * 6.3 * 1.1) < 330 - 12,
    Math.round(330 + 29 * 6.3 * 1.1) < 540, Math.round(540 + 28 * 6.3 * 1.1) < 760 - 12, Math.round(56 + 13 * 6.3 * 1.1) < 160, Math.round(760 + 13 * 6.3 * 1.1) < W, lines(wide)[2]],
    [{ shipped: [8, 6, 1], rule: [4, 0, 5] }, [6, 2], [3, 5], true, 887, 124, 887, ['94', 'a prompt of ?', 'bbbbb mmmmm sssss 1', 'cache: aaaaa mmmmm sssss 9999', 'call', 'tenant, limit'],
      ['made for another', 'tenant', 'model', 'tenant, limit', 'tenant, model', 'tenant', 'model'], true, true, true, true, true, 'practice: as shipped 6 of 8 come from the cache; with the answer 3, and 5 are calls of the model'],
    'ids of two digits, words of five letters, prompts of thirteen and a limit of four digits: every text stays inside the picture, the widest being the text of the key with 124 characters, which ends at 887');
  for (const given_ of [clean, one, wide]) {
    for (let t = 0; t <= 30; t += 0.5) {
      const picture = drawn(t, given_.of);
      assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0) && picture.rects.every((rect) => rect.x >= 0 && rect.x + rect.w <= W && rect.y >= 60 && rect.y + rect.h <= H), `inside the picture at ${t}`);
      assert.deepEqual(meeting(picture), [], `no two texts meet at ${t}`);
    }
  }
});

test('the timeline is a reading pace: seven beats of three to five seconds, thirty seconds in all', () => {
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['requests', 'shipped', 'wrong', 'key', 'rule', 'both', 'practice']);
  assert.deepEqual([timeline.beats.map((beat) => beat.duration), Math.round(timeline.duration * 10)], [[4.2, 4.2, 4.4, 4.4, 4.4, 4.2, 4.2], 300], 'thirty seconds: four beats of 4.2 seconds and three of 4.4');
  assert.deepEqual([timeline.markers, timeline.duration], [timeline.beats.map((beat) => beat.start), timeline.beats.reduce((total, beat) => total + beat.duration, 0)], 'a marker at the start of every beat, the first at zero, and no time after the last beat');
  assert.equal(timeline.markers[0], 0);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['9 requests to the gateway. Each has a prompt and asks for a tenant, a model, a version of the system prompt and a limit of the answer: request 1 asks for acme m1 s1 200.',
    'As shipped the key of the cache is the prompt alone. 7 of 9 requests are answered from the cache, and each gets what was kept for the first request with its prompt.',
    '6 of those answers were made for other settings: for another tenant, another model, another system prompt and another limit. Nothing fails, and such an answer looks like any other.',
    'The rule: the key is made of every field that changes the answer. The fields are written as one text with their names in sorted order, so that the same request gives the same text, and the text is hashed. Request 1 gives a text of 112 characters.',
    'With the rule 3 of 9 requests are answered from the cache, and 0 of them with an answer made for other settings. The other 6 are calls of the model.',
    'As shipped: 7 from the cache, 6 of them made for other settings, 2 calls of the model. With the rule: 3 from the cache, 0 of them made for other settings, 6 calls. The rule costs calls, and every answer is the right one.',
    'Practice variation: 3 of 7 requests ask for answers that vary, with a temperature above 0. As shipped 4 requests come from the cache; with the answer 2, since an answer that is meant to vary is not kept.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  assert.deepEqual([timeline.beats.map((beat) => beat.caption.length > 60), KEY_TEXT.length], [Array(7).fill(true), 112]);
  assert.equal(output, `${'id'.padStart(2)}  ${'prompt'.padEnd(15)}${'asked for'.padEnd(17)}${'as shipped'.padEnd(24)}with the rule\n${trace.requests.map((row) => `${String(row.id).padStart(2)}  ${row.prompt.padEnd(15)}${row.asked.padEnd(17)}${row.shipped.told.padEnd(24)}${
    row.rule.told}\n`).join('')}\n${[['as shipped', trace.counts.shipped], ['with the rule', trace.counts.rule]].map(([label, [hits, wrong, calls]]) => `${label}: ${hits} of ${trace.requests.length} from the cache, ${wrong} of them made for other settings, and ${
    calls} calls of the model\n`).join('')}OK\n`);
  for (const printed of [' 1  refund time?   acme m1 s1 200   call                    call\n', ' 3  refund time?   bolt m1 s1 200   cache: acme m1 s1 200   call\n', ' 8  refund time?   bolt m1 s1 200   cache: acme m1 s1 200   cache\n',
    'as shipped: 7 of 9 from the cache, 6 of them made for other settings, and 2 calls of the model\nwith the rule: 3 of 9 from the cache, 0 of them made for other settings, and 6 calls of the model\nOK\n']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, `${'id'.padStart(2)}  ${'temperature'.padEnd(13)}answered by\n${trace.practice.requests.map((row) => `${String(row.id).padStart(2)}  ${row.temperature.padEnd(13)}${row.answer[0] ? 'the cache, call' : 'call'} ${row.answer[1]}\n`).join('')}${
    trace.practice.answer[0]} from the cache, ${trace.practice.answer[1]} calls of the model\nOK\n`);
  assert.deepEqual(practiceOutput.split('\n').slice(3, 9), [' 3  0.8          call 2', ' 4  0.8          call 3', ' 5  0.8          call 4', ' 6  none         call 5', ' 7  none         the cache, call 5', '2 from the cache, 5 calls of the model']);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the requests come one after the other, then how each is answered as shipped, and in which setting six of the answers were made for something else', () => {
  const early = drawn(0.1);
  assert.deepEqual([early.written.map((entry) => [entry.text, entry.x, entry.y, entry.color]).slice(0, 2), table(early), boxes(early), early.written.filter((entry) => entry.y > 80 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], [['id', 28, 72, DIM, 1], ['prompt', 56, 72, DIM, 1], ['asks for', 160, 72, DIM, 1]], [], 0], 'at first the heading is there, and the three headings of the requests');
  const some = drawn(at('requests', 1.1));
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 2.8, 2.9].map((seconds) => scene(at('requests', seconds)).rows), table(some), boxes(some), table(some).slice(3)],
    [[0, 1, 1, 2, 2, 3, 8, 9], wantedTable({ rows: 3 }), [], [['1', 28, 92, INK, 1], ['refund time?', 56, 92, DIM, 1], ['acme m1 s1 200', 160, 92, INK, 1], ['2', 28, 116, INK, 1], ['refund time?', 56, 116, DIM, 1], ['acme m1 s1 200', 160, 116, INK, 1], ['3', 28, 140, INK, 1],
      ['refund time?', 56, 140, DIM, 1], ['bolt m1 s1 200', 160, 140, INK, 1]]], 'after 0.65 seconds three requests are there, each with its id, its prompt and what it asks for');
  const all = drawn(endOf('requests'));
  assert.deepEqual([table(all), boxes(all), table(all).filter((entry) => entry[1] === 160).map((entry) => [entry[0], entry[2]])],
    [wantedTable({ rows: 9 }), [], [['asks for', 72], ['acme m1 s1 200', 92], ['acme m1 s1 200', 116], ['bolt m1 s1 200', 140], ['acme m2 s1 200', 164], ['acme m1 s2 200', 188], ['acme m1 s1 50', 212], ['bolt m1 s1 200', 236], ['bolt m1 s1 200', 260], ['acme m1 s2 200', 284]]]);
  const served = drawn(at('shipped', 1.1));
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 2.8, 2.9].map((seconds) => scene(at('shipped', seconds)).shipped), table(served), boxes(served), table(served).filter((entry) => entry[1] === 330)],
    [[0, 1, 1, 2, 2, 3, 8, 9], wantedTable({ rows: 9, shipped: 3 }), wantedBoxes({ rows: 9, shipped: 3 }), [['as shipped', 330, 72, DIM, 1], ['call', 330, 92, DIM, 1], ['cache', 330, 116, INK, 1], ['cache: acme m1 s1 200', 330, 140, RED, 1]]],
    'the first request is a call, the second gets its answer from the cache, rightly, and the third gets the answer that was made for acme, in red, with a red box before it');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([table(shipped), boxes(shipped), boxes(shipped)], [wantedTable({ rows: 9, shipped: 9 }), wantedBoxes({ rows: 9, shipped: 9 }), [[318, 133, 6, 6, RED, 1], [318, 157, 6, 6, RED, 1], [318, 181, 6, 6, RED, 1], [318, 205, 6, 6, RED, 1], [318, 253, 6, 6, RED, 1], [318, 277, 6, 6, RED, 1]]],
    'six red boxes: before the answers of the third to the sixth request and of the eighth and the ninth');
  const told_ = drawn(endOf('wrong'));
  const state = { rows: 9, shipped: 9 };
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('wrong', seconds)).why * 100)), [1.55, 1.85, 2.15].map((seconds) => Math.round(scene(at('wrong', seconds)).oldResult * 100)), table(drawn(at('wrong', 0.65))).slice(-7), table(told_), boxes(told_),
    results(told_).map((entry) => [entry.text, entry.x, entry.y, entry.color]), Math.round(results(drawn(at('wrong', 1.85)))[0].alpha * 100), results(drawn(at('wrong', 1.5))).length],
    [[0, 50, 100], [0, 50, 100], [['made for another', 540, 72, RED, 0.5], ['tenant', 540, 140, RED, 0.5], ['model', 540, 164, RED, 0.5], ['system', 540, 188, RED, 0.5], ['limit', 540, 212, RED, 0.5], ['tenant', 540, 260, RED, 0.5], ['system', 540, 284, RED, 0.5]],
      wantedTable({ ...state, why: 1 }), wantedBoxes(state), [[OLD_LINE, 28, 386, RED]], 50, 0],
    'beside each of the six answers stands the setting in which it was made for something else: the tenant, the model, the system prompt and the limit once each, and the tenant and the system prompt again');
  assert.deepEqual([160 + 14 * 6.3 * 1.1 < 330, 330 + 21 * 6.3 * 1.1 < 540, 540 + 16 * 6.3 * 1.1 < 760, 760 + 13 * 6.3 * 1.1 < W, 56 + 13 * 6.3 * 1.1 < 160, 28 + 2 * 6.3 * 1.1 < 56, 330 - 12, 760 - 12, 284 + 3 < 304 - 8, 320 + 3 < 342 - 8, 72 + 3 < 92 - 8, 50 + 3 < 72 - 8],
    [true, true, true, true, true, true, 318, 748, true, true, true, true], 'every column ends before the next begins, and the two lines of the key stand between the last request and the practice variation');
});

test('the rule writes every field that changes the answer into the key, and three requests come from the cache, each with an answer of its own settings', () => {
  const before = { rows: 9, shipped: 9, why: 1 };
  const keyed = drawn(endOf('key'));
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('key', seconds)).keyLine * 100)), table(drawn(at('key', 0.65))).slice(-2), table(keyed), boxes(keyed), scene(0).text, scene(999).text],
    [[0, 50, 100], [[KEY_LABEL, 28, 304, DIM, 0.5], [KEY_TEXT, 28, 320, GREEN, 0.5]], wantedTable({ ...before, keyLine: 1 }), wantedBoxes(before), KEY_TEXT, KEY_TEXT],
    'under the requests stands the text that the rule makes of the first request: its five fields with their names in sorted order, the params with theirs, and no blank outside a text');
  const again = drawn(at('rule', 1.1));
  const keyedState = { ...before, keyLine: 1 };
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 2.8, 2.9].map((seconds) => scene(at('rule', seconds)).ruled), table(again), boxes(again), table(again).filter((entry) => entry[1] === 760), boxes(again).filter((box) => box[4] === GREEN)],
    [[0, 1, 1, 2, 2, 3, 8, 9], wantedTable({ ...keyedState, ruled: 3 }), wantedBoxes({ ...before, ruled: 3 }), [['with the rule', 760, 72, DIM, 1], ['call', 760, 92, DIM, 1], ['cache', 760, 116, GREEN, 1], ['call', 760, 140, DIM, 1]], [[748, 109, 6, 6, GREEN, 1]]],
    'with the rule the second request still comes from the cache, in green with a green box, and the third, which asks for another tenant, is a call of the model');
  const ruled = drawn(endOf('rule'));
  const done = { ...keyedState, ruled: 9 };
  assert.deepEqual([table(ruled), boxes(ruled), boxes(ruled).filter((box) => box[4] === GREEN).map((box) => box[1] + 7), table(ruled).filter((entry) => entry[1] === 760).map((entry) => entry[0])],
    [wantedTable(done), wantedBoxes({ ...before, ruled: 9 }), [116, 260, 284], ['with the rule', 'call', 'cache', 'call', 'call', 'call', 'call', 'call', 'cache', 'cache']],
    'three green boxes: before the second, the eighth and the ninth request, which ask what an earlier request asked in every field');
  const both = drawn(endOf('both'));
  assert.deepEqual([results(drawn(at('both', 0.3))).length, Math.round(results(drawn(at('both', 0.65)))[1].alpha * 100), results(both).map((entry) => [entry.text, entry.x, entry.y, entry.color]), both.written.filter((entry) => entry.color === AMBER).length, table(both), boxes(both)],
    [1, 50, [[OLD_LINE, 28, 386, RED], [NEW_LINE, 28, 404, GREEN]], 0, wantedTable(done), wantedBoxes({ ...before, ruled: 9 })], 'then the result of the rule comes in green under the one as shipped');
});

test('the practice variation has two lines in amber, with the requests that ask for answers that vary and how many come from the cache each way, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4))).length, drawn(at('practice', 0.35)).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65)).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85)))[2].alpha * 100), [0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('practice', seconds)).practiceLine * 100)),
    [2.55, 2.85, 3.15].map((seconds) => Math.round(scene(at('practice', seconds)).practiceResult * 100))],
    [[[PRACTICE, 28, 342], [PRACTICE_CACHE, 28, 364]], 0, [PRACTICE_LINE, AMBER], 2, 0, [50, 50], 50, [0, 50, 100], [0, 50, 100]], 'three of the seven requests ask for answers that vary; as shipped four requests come from the cache, and with the answer two');
});

test('the steps come in order: the requests, the cache as shipped, the answers made for other settings, the key of the rule, the cache with the rule, the two results, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where_ = `at ${t.toFixed(2)}`;
    assert.ok([now.rows, now.shipped, now.ruled].every((value) => Number.isInteger(value) && value >= 0 && value <= 9), where_);
    assert.ok([now.why, now.oldResult, now.keyLine, now.newResult, now.practiceLine, now.practiceResult].every((value) => value >= 0 && value <= 1), where_);
    if (now.shipped > 0) assert.equal(now.rows, 9, where_);
    if (now.why > 0) assert.equal(now.shipped, 9, where_);
    if (now.oldResult > 0) assert.equal(now.why, 1, where_);
    if (now.keyLine > 0) assert.equal(now.oldResult, 1, where_);
    if (now.ruled > 0) assert.equal(now.keyLine, 1, where_);
    if (now.newResult > 0) assert.equal(now.ruled, 9, where_);
    if (now.practiceLine > 0) assert.equal(now.newResult, 1, where_);
    if (now.practiceResult > 0) assert.equal(now.practiceLine, 1, where_);
  }
  // Each part comes at its moment and not before: a little before it is not there, and a little after it is.
  for (const [kind, from_, field] of [['requests', 0.45, 'rows'], ['shipped', 0.45, 'shipped'], ['wrong', 0.4, 'why'], ['wrong', 1.6, 'oldResult'], ['key', 0.4, 'keyLine'], ['rule', 0.45, 'ruled'], ['both', 0.4, 'newResult'], ['practice', 0.4, 'practiceLine'],
    ['practice', 2.6, 'practiceResult']]) {
    assert.deepEqual([Number(scene(at(kind, from_ - 0.04))[field]) > 0, Number(scene(at(kind, from_ + 0.05))[field]) > 0], [false, true], field);
  }
  assert.deepEqual([[3.1, 3.2].map((seconds) => scene(at('requests', seconds)).rows), [3.1, 3.2].map((seconds) => scene(at('shipped', seconds)).shipped), [3.1, 3.2].map((seconds) => scene(at('rule', seconds)).ruled)], [[9, 9], [9, 9], [9, 9]],
    'the nine requests, and each way of answering them, take 2.7 seconds to come');
  // At every moment the picture agrees with itself: the requests, their answers, the boxes, the settings, the text of the key, and each line of text.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where_ = `at ${t.toFixed(1)}`;
    assert.deepEqual([table(picture), boxes(picture)], [wantedTable(now), wantedBoxes(now)], where_);
    assert.deepEqual([picture.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.y, four(entry.alpha)]), results(picture).map((entry) => [entry.y, four(entry.alpha)])],
      [now.practiceLine > 0 ? [[342, four(now.practiceLine)], [364, four(now.practiceLine)]] : [], [...(now.oldResult > 0 ? [[386, four(now.oldResult)]] : []), ...(now.newResult > 0 ? [[404, four(now.newResult)]] : []), ...(now.practiceResult > 0 ? [[422, four(now.practiceResult)]] : [])]], where_);
    assert.ok(picture.written.every((entry) => rightOf(entry) <= W && entry.x >= 0 && entry.align === 'left'), where_);
    assert.deepEqual(meeting(picture), [], where_);
    assert.ok(picture.written.filter((entry) => entry.y === 451 || entry.x !== 540 && entry.y < 300).every((entry) => entry.alpha === 1) && picture.rects.every((rect) => rect.alpha === 1), `what does not fade in is drawn in full, ${where_}`);
  }
});

test('the final scene holds the requests with both ways of answering them, the settings of the six answers, the text of the key, the practice variation, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.deepEqual([end.finished, scene(timeline.duration - 0.01).finished, end.t, scene(-5).t, scene(999).t, end.beat, end.beatIndex, scene(0).beat, scene(0).beatIndex, end.caption === timeline.beats[6].caption, end.trace === trace],
    [true, false, timeline.duration, 0, timeline.duration, 'practice', 6, 'requests', 0, true, true]);
  assert.deepEqual([kinds.map((kind) => scene(beatOf(kind).start).beat), kinds.map((kind) => scene(beatOf(kind).start).caption === beatOf(kind).caption), W, H, STEP_MS], [kinds, Array(7).fill(true), 900, 486, 50], 'a beat is on from its first moment, with its own caption');
  const fields = (now) => [now.rows, now.shipped, now.why, now.oldResult, now.keyLine, now.ruled, now.newResult, now.practiceLine, now.practiceResult];
  assert.deepEqual(fields(end), [9, 9, 1, 1, 1, 9, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(Number(value) >= Number(before[index]) - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written: said } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  said.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const saidAll = said.map((entry) => entry.text);
  for (const text of [TITLE, SECOND, 'id', 'prompt', 'asks for', 'as shipped', 'with the rule', 'made for another', ...LINES.map((line) => String(line.id)), ...LINES.map((line) => line.prompt), ...LINES.map((line) => line.asked), ...LINES.map((line) => line.old),
    ...LINES.map((line) => line.fresh), 'tenant', 'model', 'system', 'limit', KEY_LABEL, KEY_TEXT, PRACTICE, PRACTICE_CACHE, OLD_LINE, NEW_LINE, PRACTICE_LINE, 'as shipped: the prompt is the key', 'the rule: every field that changes the answer', 'practice']) assert.ok(saidAll.includes(text), text);
  assert.deepEqual(said.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  // Every text of the last frame: the heading and the line under it; five headings and a sixth for the settings; five texts for each of nine requests; six settings; the two lines of the key; two lines of the practice variation, three results, and three labels of
  // the key of the picture. Every box: six red boxes, three green ones, and the three of the key.
  assert.deepEqual([last.written.length, 2 + 6 + 45 + 6 + 2 + 2 + 3 + 3, last.rects.length, 6 + 3 + 3], [69, 69, 12, 12]);
  const full = { rows: 9, shipped: 9, why: 1, keyLine: 1, ruled: 9 };
  assert.deepEqual([table(last), boxes(last), textsAt(last, 342), textsAt(last, 364)], [wantedTable(full), wantedBoxes(full), [[PRACTICE, 28, AMBER]], [[PRACTICE_CACHE, 28, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 440).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[30, 446, 18, 2, RED], [330, 446, 18, 2, GREEN], [778, 446, 18, 2, AMBER]], [['as shipped: the prompt is the key', 55, DIM], ['the rule: every field that changes the answer', 355, DIM], ['practice', 803, DIM]]], 'the key of the picture');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), last.rects.every((rect) => rect.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 355 + 45 * 6.3 * 1.1 < 778, 55 + 33 * 6.3 * 1.1 < 330,
    last.written.every((entry) => entry.align === 'left')], [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  assert.deepEqual([last.clears, last.written.every((entry) => entry.font === `${entry.y === 30 ? 13 : 10.5}px ui-monospace, Menlo, Consolas, monospace` && entry.base === 'alphabetic'), drawn(11.2).clears],
    [[[0, 0, BG, 1, 0]], true, [[0, 0, BG, 1, 0]]], 'the canvas is cleared once, before anything is drawn; the heading is larger than every other text');
  const faint = recorder();
  faint.ctx.globalAlpha = 0.3;
  drawScene(faint.ctx, scene(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
