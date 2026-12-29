// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its port of the functions is held against what Python gives for
// other inputs, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, written, byPrompt, byAll, madeFor, serve, told, counted, cacheable, servePractice, joined, differing, reasons, warm, rowY, FIELDS, NAMES, X_NOTE, ROWS, KEY, ROOM, W, H, STEP_MS,
  DROP, CLOSE_IN, keptFrom, wordAt, fieldsOf, badOf, linesOf, PRACTICE_KEPT, widthOf, CHAR } from '../scenarios/key-the-cache-by-everything-that-changes-the-answer/visuals/cacheKeyModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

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
// The scene without its motion: every part that is there stands in its place, as the still picture draws it.
const still = (seconds) => ({ ...scene(seconds), motion: undefined });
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
      const picture = drawn(t, (seconds) => ({ ...given_.of(seconds), motion: undefined }));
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
  const early = drawn(0.1, still);
  assert.deepEqual([early.written.map((entry) => [entry.text, entry.x, entry.y, entry.color]).slice(0, 2), table(early), boxes(early), early.written.filter((entry) => entry.y > 80 && entry.y < 430).length],
    [[[TITLE, 28, 30, INK], [SECOND, 28, 50, DIM]], [['id', 28, 72, DIM, 1], ['prompt', 56, 72, DIM, 1], ['asks for', 160, 72, DIM, 1]], [], 0], 'at first the heading is there, and the three headings of the requests');
  const some = drawn(at('requests', 1.1), still);
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 2.8, 2.9].map((seconds) => scene(at('requests', seconds)).rows), table(some), boxes(some), table(some).slice(3)],
    [[0, 1, 1, 2, 2, 3, 8, 9], wantedTable({ rows: 3 }), [], [['1', 28, 92, INK, 1], ['refund time?', 56, 92, DIM, 1], ['acme m1 s1 200', 160, 92, INK, 1], ['2', 28, 116, INK, 1], ['refund time?', 56, 116, DIM, 1], ['acme m1 s1 200', 160, 116, INK, 1], ['3', 28, 140, INK, 1],
      ['refund time?', 56, 140, DIM, 1], ['bolt m1 s1 200', 160, 140, INK, 1]]], 'after 0.65 seconds three requests are there, each with its id, its prompt and what it asks for');
  const all = drawn(endOf('requests'));
  assert.deepEqual([table(all), boxes(all), table(all).filter((entry) => entry[1] === 160).map((entry) => [entry[0], entry[2]])],
    [wantedTable({ rows: 9 }), [], [['asks for', 72], ['acme m1 s1 200', 92], ['acme m1 s1 200', 116], ['bolt m1 s1 200', 140], ['acme m2 s1 200', 164], ['acme m1 s2 200', 188], ['acme m1 s1 50', 212], ['bolt m1 s1 200', 236], ['bolt m1 s1 200', 260], ['acme m1 s2 200', 284]]]);
  const served = drawn(at('shipped', 1.1), still);
  assert.deepEqual([[0.4, 0.5, 0.7, 0.8, 1.0, 1.1, 2.8, 2.9].map((seconds) => scene(at('shipped', seconds)).shipped), table(served), boxes(served), table(served).filter((entry) => entry[1] === 330)],
    [[0, 1, 1, 2, 2, 3, 8, 9], wantedTable({ rows: 9, shipped: 3 }), wantedBoxes({ rows: 9, shipped: 3 }), [['as shipped', 330, 72, DIM, 1], ['call', 330, 92, DIM, 1], ['cache', 330, 116, INK, 1], ['cache: acme m1 s1 200', 330, 140, RED, 1]]],
    'the first request is a call, the second gets its answer from the cache, rightly, and the third gets the answer that was made for acme, in red, with a red box before it');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([table(shipped), boxes(shipped), boxes(shipped)], [wantedTable({ rows: 9, shipped: 9 }), wantedBoxes({ rows: 9, shipped: 9 }), [[318, 133, 6, 6, RED, 1], [318, 157, 6, 6, RED, 1], [318, 181, 6, 6, RED, 1], [318, 205, 6, 6, RED, 1], [318, 253, 6, 6, RED, 1], [318, 277, 6, 6, RED, 1]]],
    'six red boxes: before the answers of the third to the sixth request and of the eighth and the ninth');
  const told_ = drawn(endOf('wrong'));
  const state = { rows: 9, shipped: 9 };
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('wrong', seconds)).why * 100)), [1.55, 1.85, 2.15].map((seconds) => Math.round(scene(at('wrong', seconds)).oldResult * 100)), table(drawn(at('wrong', 0.65), still)).slice(-7), table(told_), boxes(told_),
    results(told_).map((entry) => [entry.text, entry.x, entry.y, entry.color]), Math.round(results(drawn(at('wrong', 1.85), still))[0].alpha * 100), results(drawn(at('wrong', 1.5), still)).length],
    [[0, 50, 100], [0, 50, 100], [['made for another', 540, 72, RED, 0.5], ['tenant', 540, 140, RED, 0.5], ['model', 540, 164, RED, 0.5], ['system', 540, 188, RED, 0.5], ['limit', 540, 212, RED, 0.5], ['tenant', 540, 260, RED, 0.5], ['system', 540, 284, RED, 0.5]],
      wantedTable({ ...state, why: 1 }), wantedBoxes(state), [[OLD_LINE, 28, 386, RED]], 50, 0],
    'beside each of the six answers stands the setting in which it was made for something else: the tenant, the model, the system prompt and the limit once each, and the tenant and the system prompt again');
  assert.deepEqual([160 + 14 * 6.3 * 1.1 < 330, 330 + 21 * 6.3 * 1.1 < 540, 540 + 16 * 6.3 * 1.1 < 760, 760 + 13 * 6.3 * 1.1 < W, 56 + 13 * 6.3 * 1.1 < 160, 28 + 2 * 6.3 * 1.1 < 56, 330 - 12, 760 - 12, 284 + 3 < 304 - 8, 320 + 3 < 342 - 8, 72 + 3 < 92 - 8, 50 + 3 < 72 - 8],
    [true, true, true, true, true, true, 318, 748, true, true, true, true], 'every column ends before the next begins, and the two lines of the key stand between the last request and the practice variation');
});

test('the rule writes every field that changes the answer into the key, and three requests come from the cache, each with an answer of its own settings', () => {
  const before = { rows: 9, shipped: 9, why: 1 };
  const keyed = drawn(endOf('key'));
  assert.deepEqual([[0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('key', seconds)).keyLine * 100)), table(drawn(at('key', 0.65), still)).slice(-2), table(keyed), boxes(keyed), scene(0).text, scene(999).text],
    [[0, 50, 100], [[KEY_LABEL, 28, 304, DIM, 0.5], [KEY_TEXT, 28, 320, GREEN, 0.5]], wantedTable({ ...before, keyLine: 1 }), wantedBoxes(before), KEY_TEXT, KEY_TEXT],
    'under the requests stands the text that the rule makes of the first request: its five fields with their names in sorted order, the params with theirs, and no blank outside a text');
  const again = drawn(at('rule', 1.1), still);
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
  assert.deepEqual([results(drawn(at('both', 0.3), still)).length, Math.round(results(drawn(at('both', 0.65), still))[1].alpha * 100), results(both).map((entry) => [entry.text, entry.x, entry.y, entry.color]), both.written.filter((entry) => entry.color === AMBER).length, table(both), boxes(both)],
    [1, 50, [[OLD_LINE, 28, 386, RED], [NEW_LINE, 28, 404, GREEN]], 0, wantedTable(done), wantedBoxes({ ...before, ruled: 9 })], 'then the result of the rule comes in green under the one as shipped');
});

test('the practice variation has two lines in amber, with the requests that ask for answers that vary and how many come from the cache each way, and a result', () => {
  const practice = drawn(endOf('practice'));
  const amber = practice.written.filter((entry) => entry.color === AMBER && entry.y < 380).map((entry) => [entry.text, entry.x, entry.y]);
  assert.deepEqual([amber, practice.rects.filter((rect) => rect.color === AMBER && rect.y < 440).length, results(practice).map((entry) => [entry.text, entry.color])[2], results(drawn(at('practice', 2.4), still)).length, drawn(at('practice', 0.35), still).written.filter((entry) => entry.color === AMBER).length,
    drawn(at('practice', 0.65), still).written.filter((entry) => entry.color === AMBER).map((entry) => Math.round(entry.alpha * 100)), Math.round(results(drawn(at('practice', 2.85), still))[2].alpha * 100), [0.35, 0.65, 0.95].map((seconds) => Math.round(scene(at('practice', seconds)).practiceLine * 100)),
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
    const picture = drawn(t, still);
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, still(t));
  said.length = 0;
  drawScene(ctx, scene(timeline.duration));
  assert.deepEqual([...calls].sort(), ['fillRect', 'fillText']);
  const moving = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.1) drawScene(moving.ctx, scene(t));
  assert.deepEqual([...moving.calls].sort(), ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke'], 'in motion the rings are drawn too, each measured where the canvas can measure');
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
  drawScene(faint.ctx, still(5));
  assert.deepEqual([faint.clears, faint.written.length > 5 && faint.written.every((entry) => entry.alpha === 1)], [[[0, 0, BG, 1, 0]], true], 'a context that comes in faint is set right before the canvas is cleared');
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const momentsOf = (beat, of = scene) => {
  const out = [];
  for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push([t, drawnAt(t, of)]);
  out.push([beat.start + beat.duration - 1e-6, drawnAt(beat.start + beat.duration - 1e-6, of)]);
  return out;
};
const oneWay = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const howMany = (values) => new Set(values.map((value) => value.toFixed(2))).size;
// An eased run, sampled every 0.02 s: the steps from one frame to the next rise to one peak and then fall, with no
// jump at either end, and the first and the last step are small beside the largest: it starts slowly and settles
// slowly, which a run at an even pace does not.
const smooth = (values, what) => {
  const steps = values.slice(1).map((value, k) => value - values[k]);
  const peak = steps.indexOf(Math.max(...steps));
  steps.forEach((step, k) => k === 0 || assert.ok(k <= peak ? step >= steps[k - 1] - 1e-9 : step <= steps[k - 1] + 1e-9, `${what} runs smoothly, with no jump`));
  const moving = steps.filter((step) => step > 1e-9);
  assert.ok(moving.length >= 5 && moving[0] < steps[peak] / 2 && moving.at(-1) < steps[peak] / 2, `${what} starts slowly and settles slowly`);
};
// One part through the moments of a step: when it is drawn, and where.
const track = (moments, pick) => moments.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming
// in, fading in as it comes; gives when it was first drawn.
const settlesOn = (items, rest, what, below = false, soon = 0.45) => {
  const values = items.map(([, item]) => item.y);
  assert.ok(values.length > 0, `${what} is drawn`);
  oneWay(below ? values.map((y) => -y) : values, what);
  assert.ok(howMany(values) >= 5 && within(values[0], rest + (below ? DROP : -DROP), 1) && within(values.at(-1), rest), `${what} comes ${DROP} px into place`);
  smooth(below ? values.map((y) => -y) : values, what);
  assert.ok(items.find(([, item]) => within(item.y, rest))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds of coming in`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.2 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  return items[0][0];
};
// A text anywhere from DROP px above its place (or, with `below`, under it).
const textOf = (text, x, y, below = false) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && (below ? item.y >= y && item.y <= y + DROP : item.y <= y && item.y >= y - DROP));
// A text that glides along a straight way from one place to another as it fades in, with an eased run, and is in
// place within `soon` seconds of coming; gives when it was first drawn.
const glides = (items, start, end, what, soon = 0.65) => {
  assert.ok(items.length > 0, `${what} is drawn`);
  const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
  const shares = items.map(([, item]) => Math.hypot(item.x - start[0], item.y - start[1]) / length);
  items.forEach(([t, item], k) => assert.ok(within(item.x, start[0] + (end[0] - start[0]) * shares[k], 1e-6) && within(item.y, start[1] + (end[1] - start[1]) * shares[k], 1e-6), `${what} keeps to a straight way, at ${t.toFixed(2)}`));
  oneWay(shares, what);
  assert.ok(howMany(shares) >= 5 && shares[0] >= 0 && shares[0] < 0.05 && within(shares.at(-1), 1), `${what} comes the whole way, from where it was`);
  smooth(shares, what);
  assert.ok(items.find(([, item]) => within(item.x, end[0]) && within(item.y, end[1]))[0] - items[0][0] <= soon, `${what} is in place within ${soon} seconds`);
  const alphas = items.map(([, item]) => item.alpha);
  oneWay(alphas, `${what}, fading in`);
  assert.ok(alphas[0] < 0.1 && alphas.at(-1) === 1, `${what} fades in as it comes`);
  return items[0][0];
};
// The answer of a request in the column at `x`, wherever it stands on its way: the text drawn after what the request
// asks for, which stands in its row.
const answerOf = (place, x) => (picture) => {
  const anchor = picture.texts.findIndex((item) => item.x === 160 && item.alpha === 1 && item.y === Y(place));
  return anchor < 0 ? undefined : picture.texts.slice(anchor + 1, anchor + 3).find((item) => item.x === x && item.alpha > 0);
};
// The box before an answer: 6 px wide, 12 px to the left of the answer and 7 px above its foot, as strong as it.
const boxBy = (picture, item, color) => picture.rects.find((rect) => within(rect.x, item.x - 12) && within(rect.y, item.y - 7) && rect.w === 6 && rect.h === 6 && rect.color === color && within(rect.alpha, item.alpha));
// An answer whose box comes with it, at every moment that it is drawn.
const boxedAll = (moments, place, x, color, what) => moments.forEach(([t, picture]) => {
  const item = answerOf(place, x)(picture);
  if (item) assert.ok(boxBy(picture, item, color), `the box comes with ${what}, at ${t.toFixed(2)}`);
});
// When an answer that was first drawn lands in its row.
const landsAfter = (items, place) => items.find(([, item]) => within(item.y, Y(place)))[0] - items[0][0];
// A ring that closes in on a box from CLOSE_IN px out, in its colour, with an eased run, and fades once it has closed:
// 0.3 seconds to close, 0.05 closed, and 0.4 to fade; gives when it was first drawn.
const closesOn = (moments, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = moments.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  smooth(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(within(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0], 0.29, 0.03), `the ring on ${what} closes in 0.3 seconds`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  assert.ok(within(items.at(-1)[0] - items[0][0], 0.73, 0.03), `the ring on ${what} is gone 0.75 seconds after it came`);
  return items[0][0];
};
// The rings drawn in a step, each once, by colour and centre.
const ringsOf = (moments) => {
  const seen = [];
  for (const [, picture] of moments) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// Worked out here, where the canvas cannot measure and a sign of a 10.5 px text is 6.3 px wide: the box of a part of
// a text, 2 px out, from its top (9 px over its foot) to a little under its foot.
const partBox = (x, y, before, text) => [x + [...before].length * 6.3 - 2, y - 9 - 2, [...text].length * 6.3 + 4, 11 + 4];
// Where each answer from the cache comes from, worked out here by hand: as shipped every request with the prompt
// "refund time?" gets the answer kept for the first; with the rule the second gets the answer of the first, the eighth
// that of the third (both bolt m1 s1 200), and the ninth that of the fifth (both acme m1 s2 200).
const SHIPPED_FROM = [0, 0, 0, 0, 0, 0, 6, 0, 0], RULE_FROM = [0, 0, 2, 3, 4, 5, 6, 2, 4];

test('in motion the requests come one after another, each dropping into its row with its id, its prompt and what it asks for, one every 0.3 seconds; white rings close on the prompt of the first request and then on each setting that it asks for', () => {
  const moments = momentsOf(beatOf('requests'));
  const came = LINES.map((line, place) => {
    const own = settlesOn(track(moments, textOf(String(line.id), 28, Y(place))), Y(place), `the id of request ${line.id}`);
    assert.ok(within(settlesOn(track(moments, textOf(line.prompt, 56, Y(place))), Y(place), `the prompt of request ${line.id}`), own)
      && within(settlesOn(track(moments, textOf(line.asked, 160, Y(place))), Y(place), `what request ${line.id} asks for`), own), `request ${line.id} comes whole`);
    return own;
  });
  assert.ok(came.every((t, place) => within(t, at('requests', 0.45 + 0.3 * place), 0.03)), 'a request every 0.3 seconds from 0.45');
  const prompt = closesOn(moments, INK, partBox(56, 92, '', 'refund time?'), 'the prompt of the first request');
  const settings = [['', 'acme'], ['acme ', 'm1'], ['acme m1 ', 's1'], ['acme m1 s1 ', '200']].map(([before, word]) => closesOn(moments, INK, partBox(160, 92, before, word), `the setting ${word} of the first request`));
  assert.ok(within(prompt, at('requests', 1.0), 0.03) && settings.every((t, k) => within(t, at('requests', 1.4 + 0.4 * k), 0.03)), 'the prompt at 1.0, then the tenant, the model, the system prompt and the limit at 1.4, 1.8, 2.2 and 2.6');
  assert.equal(ringsOf(moments).length, 1 + 4, 'five rings in this step');
});

test('in motion the head as shipped drops into place; an answer that is a call drops into its row, and an answer from the cache glides down to its row from the row of the first request with its prompt, one every 0.3 seconds, in red with its red box when it was made for other settings; a white ring closes on the prompt of each request that is answered from the cache as its answer comes', () => {
  const moments = momentsOf(beatOf('shipped'));
  const head = settlesOn(track(moments, textOf('as shipped', 330, 72)), 72, 'the head as shipped');
  const landing = [];
  const came = LINES.map((line, place) => {
    const items = track(moments, answerOf(place, 330));
    assert.ok(items.every(([, item]) => item.text === line.old && item.color === (line.why ? RED : (line.old === 'cache' ? INK : DIM))), `the answer of request ${line.id}, in its colour all the way`);
    if (line.why) boxedAll(moments, place, 330, RED, `the answer of request ${line.id}`);
    if (line.old === 'call') return settlesOn(items, Y(place), `the answer of request ${line.id}`);
    landing.push(landsAfter(items, place));
    return glides(items, [330, Y(SHIPPED_FROM[place])], [330, Y(place)], `the answer of request ${line.id}`);
  });
  assert.ok(within(head, at('shipped', 0.45), 0.03) && came.every((t, place) => within(t, at('shipped', 0.45 + 0.3 * place), 0.03)), 'the head with the first answer at 0.45, and an answer every 0.3 seconds');
  assert.ok(landing.length === 7 && landing.every((seconds) => within(seconds, 0.59, 0.03)), 'each answer from the cache lands 0.6 seconds after it comes, a glide longer than a drop');
  const cached = LINES.map((line, place) => [line, place]).filter(([line]) => line.old !== 'call');
  const rung = cached.map(([line, place]) => closesOn(moments, INK, partBox(56, Y(place), '', line.prompt), `the prompt of request ${line.id}`));
  assert.ok(rung.every((t, k) => within(t, at('shipped', 0.45 + 0.3 * cached[k][1]), 0.03)), 'the prompt of each request from the cache, as its answer comes');
  assert.equal(ringsOf(moments).length, 7, 'seven rings in this step');
});

test('in motion the head of the settings drops into place, and the setting of each of the six answers drops in beside it, one after another; a white ring closes on the setting that differs in what each request asks for, and a red ring on the same setting in what its answer was made for, one request after another; the result as shipped rises in, and a red ring closes on how many answers were made for other settings', () => {
  const moments = momentsOf(beatOf('wrong'));
  const head = settlesOn(track(moments, textOf('made for another', 540, 72)), 72, 'the head of the settings');
  const bad = LINES.map((line, place) => [line, place]).filter(([line]) => line.why);
  const came = bad.map(([line, place]) => settlesOn(track(moments, textOf(line.why, 540, Y(place))), Y(place), `the setting of request ${line.id}`));
  assert.ok(within(head, at('wrong', 0.4), 0.03) && came.every((t, k) => within(t, at('wrong', 0.4 + 0.18 * k), 0.03)), 'the head at 0.4, and a setting every 0.18 seconds from 0.4');
  // Each request whose answer was made for other settings: its place, the setting that differs as it asks for it, and
  // as its answer was made for it, each with what comes before it in its text.
  const DIFFER = [[2, '', 'bolt', 'cache: ', 'acme'], [3, 'acme ', 'm2', 'cache: acme ', 'm1'], [4, 'acme m1 ', 's2', 'cache: acme m1 ', 's1'], [5, 'acme m1 s1 ', '50', 'cache: acme m1 s1 ', '200'],
    [7, '', 'bolt', 'cache: ', 'acme'], [8, 'acme m1 ', 's2', 'cache: acme m1 ', 's1']];
  const pairs = DIFFER.map(([place, before, word, made, kept]) => [closesOn(moments, INK, partBox(160, Y(place), before, word), `${word}, which request ${place + 1} asks for`),
    closesOn(moments, RED, partBox(330, Y(place), made, kept), `${kept}, which the answer of request ${place + 1} was made for`)]);
  const line = settlesOn(track(moments, textOf(OLD_LINE, 28, 386, true)), 386, 'the result as shipped', true, 0.55);
  const count = closesOn(moments, RED, partBox(28, 386, 'as shipped: 7 of 9 from the cache, ', '6 of them made for other settings'), 'how many answers were made for other settings');
  assert.ok(pairs.every(([wanted, kept], k) => within(wanted, at('wrong', 1.2 + 0.2 * k), 0.03) && within(kept, wanted)) && within(line, at('wrong', 1.6), 0.03) && within(count, at('wrong', 3.2), 0.03),
    'a request every 0.2 seconds from 1.2, each with both of its rings at once; the line at 1.6, and its count at 3.2');
  assert.deepEqual(DIFFER.map(([place, before, word, made, kept]) => [`${before}${word}` === LINES[place].asked.slice(0, `${before}${word}`.length), `${made}${kept}` === LINES[place].old.slice(0, `${made}${kept}`.length)]), Array(6).fill([true, true]), 'each ringed word stands where it is in its text');
  assert.equal(ringsOf(moments).length, 6 * 2 + 1, 'thirteen rings in this step');
});

test('in motion the text that the rule makes of the first request rises in with its label; green rings close on its five fields one after another, in the order in which the rule writes them, with their names sorted', () => {
  const moments = momentsOf(beatOf('key'));
  const label = settlesOn(track(moments, textOf(KEY_LABEL, 28, 304, true)), 304, 'the label of the key', true, 0.55);
  const text = settlesOn(track(moments, textOf(KEY_TEXT, 28, 320, true)), 320, 'the text of the key', true, 0.55);
  const PARTS = ['"model":"m1"', '"params":{"max_tokens":200,"temperature":0}', '"prompt":"refund time?"', '"system":"s1"', '"tenant":"acme"'];
  const rung = PARTS.map((part, k) => closesOn(moments, GREEN, partBox(28, 320, `{${PARTS.slice(0, k).map((one) => `${one},`).join('')}`, part), `the field ${part}`));
  assert.ok(within(label, at('key', 0.4), 0.03) && within(text, label) && rung.every((t, k) => within(t, at('key', 1.2 + 0.5 * k), 0.03)), 'the text at 0.4, and a field every 0.5 seconds from 1.2');
  assert.deepEqual([`{${PARTS.join(',')}}`, ringsOf(moments).length], [KEY_TEXT, 5], 'the five fields make up the text; five rings in this step');
});

test('in motion the head of the rule drops into place; an answer that is a call drops into its row, and each of the three answers from the cache glides down in green with its green box from the row of the request that asked the same in every field; a white ring closes on what that request asks for as the answer comes, and a green ring on the answer as it lands', () => {
  const moments = momentsOf(beatOf('rule'));
  const head = settlesOn(track(moments, textOf('with the rule', 760, 72)), 72, 'the head of the rule');
  const landing = [];
  const came = LINES.map((line, place) => {
    const items = track(moments, answerOf(place, 760));
    assert.ok(items.every(([, item]) => item.text === line.fresh && item.color === (line.fresh === 'cache' ? GREEN : DIM)), `the answer of request ${line.id} with the rule, in its colour all the way`);
    if (line.fresh === 'call') return settlesOn(items, Y(place), `the answer of request ${line.id} with the rule`);
    boxedAll(moments, place, 760, GREEN, `the answer of request ${line.id} with the rule`);
    landing.push(landsAfter(items, place));
    return glides(items, [760, Y(RULE_FROM[place])], [760, Y(place)], `the answer of request ${line.id} with the rule`);
  });
  assert.ok(within(head, at('rule', 0.45), 0.03) && came.every((t, place) => within(t, at('rule', 0.45 + 0.3 * place), 0.03)), 'the head with the first answer at 0.45, and an answer every 0.3 seconds');
  assert.ok(landing.length === 3 && landing.every((seconds) => within(seconds, 0.59, 0.03)), 'each answer from the cache lands 0.6 seconds after it comes');
  const rung = [1, 7, 8].map((place) => [place, closesOn(moments, INK, partBox(160, Y(RULE_FROM[place]), '', LINES[RULE_FROM[place]].asked), `what request ${RULE_FROM[place] + 1} asks for`),
    closesOn(moments, GREEN, partBox(760, Y(place), '', 'cache'), `the answer of request ${place + 1} from the cache`)]);
  assert.ok(rung.every(([place, asks, landed]) => within(asks, at('rule', 0.45 + 0.3 * place), 0.03) && within(landed, at('rule', 0.45 + 0.3 * place + 0.6), 0.03)),
    'what the request whose answer was kept asks for, as the answer comes, and the answer as it lands');
  assert.deepEqual([1, 7, 8].map((place) => [LINES[RULE_FROM[place]].asked === LINES[place].asked, LINES[RULE_FROM[place]].prompt === LINES[place].prompt, RULE_FROM[place] < place]), Array(3).fill([true, true, true]), 'each answer comes from an earlier request that asks the same, with the same prompt');
  assert.equal(ringsOf(moments).length, 3 * 2, 'six rings in this step');
});

test('in motion the result of the rule rises in under the one as shipped; a red ring closes on the answers made for other settings as shipped and a green one on those with the rule, and then white rings close on the calls of the model each way', () => {
  const moments = momentsOf(beatOf('both'));
  const line = settlesOn(track(moments, textOf(NEW_LINE, 28, 404, true)), 404, 'the result of the rule', true, 0.55);
  const wrongOld = closesOn(moments, RED, partBox(28, 386, 'as shipped: 7 of 9 from the cache, ', '6 of them made for other settings'), 'the answers made for other settings as shipped');
  const wrongNew = closesOn(moments, GREEN, partBox(28, 404, 'with the rule: 3 of 9 from the cache, ', '0 of them made for other settings'), 'the answers made for other settings with the rule');
  const callsOld = closesOn(moments, INK, partBox(28, 386, 'as shipped: 7 of 9 from the cache, 6 of them made for other settings, ', '2 calls of the model'), 'the calls of the model as shipped');
  const callsNew = closesOn(moments, INK, partBox(28, 404, 'with the rule: 3 of 9 from the cache, 0 of them made for other settings, ', '6 calls of the model'), 'the calls of the model with the rule');
  assert.ok([[line, 0.4], [wrongOld, 1.1], [wrongNew, 1.6], [callsOld, 2.2], [callsNew, 2.7]].every(([t, seconds]) => within(t, at('both', seconds), 0.03)), 'the line at 0.4, and the rings at 1.1, 1.6, 2.2 and 2.7');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('in motion the two lines of the practice variation rise in together; amber rings close on how many requests ask for answers that vary, on how many come from the cache as shipped, and on how many with the answer; the result rises in, and an amber ring closes on it', () => {
  const moments = momentsOf(beatOf('practice'));
  const first = settlesOn(track(moments, textOf(PRACTICE, 28, 342, true)), 342, 'the first line of the practice variation', true, 0.55);
  const second = settlesOn(track(moments, textOf(PRACTICE_CACHE, 28, 364, true)), 364, 'the second line of the practice variation', true, 0.55);
  const line = settlesOn(track(moments, textOf(PRACTICE_LINE, 28, 422, true)), 422, 'the result of the practice variation', true, 0.55);
  const vary = closesOn(moments, AMBER, partBox(28, 342, 'practice: ', '3 of 7 requests ask for answers that vary'), 'the requests that ask for answers that vary');
  const shipped = closesOn(moments, AMBER, partBox(28, 364, 'practice: ', 'as shipped 4 of 7 come from the cache'), 'how many come from the cache as shipped');
  const answered = closesOn(moments, AMBER, partBox(28, 364, 'practice: as shipped 4 of 7 come from the cache; ', 'with the answer 2'), 'how many come from the cache with the answer');
  const kept = closesOn(moments, AMBER, partBox(28, 422, 'practice: ', 'an answer that is meant to vary is not kept'), 'the result of the practice variation');
  assert.ok([[first, 0.4], [second, 0.4], [vary, 1.1], [shipped, 1.6], [answered, 2.1], [line, 2.6], [kept, 3.2]].every(([t, seconds]) => within(t, at('practice', seconds), 0.03)),
    'the two lines at 0.4, their rings at 1.1, 1.6 and 2.1, the result at 2.6, and its ring at 3.2');
  assert.equal(ringsOf(moments).length, 4, 'four rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  assert.deepEqual([DROP, CLOSE_IN], [8, 6], 'a part comes 8 px into its place, and a ring closes in from 6 px out');
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.rows, ...motion.shipped, ...motion.ruled, ...motion.why, ...Object.values(motion.heads), ...Object.values(motion.texts)];
    assert.ok(values.length === 9 * 3 + 6 + 3 + 5 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
  const lines = linesOf(trace);
  assert.deepEqual([lines, lines.shipped.join(''), lines.rule.join(''), `practice: ${lines.practice[0]}, with a temperature above 0`, `practice: ${lines.practice[1]}; ${lines.practice[2]}, and 5 are calls of the model`, `practice: ${PRACTICE_KEPT}`],
    [{ shipped: ['as shipped: 7 of 9 from the cache, ', '6 of them made for other settings', ', ', '2 calls of the model'], rule: ['with the rule: 3 of 9 from the cache, ', '0 of them made for other settings', ', ', '6 calls of the model'],
      practice: ['3 of 7 requests ask for answers that vary', 'as shipped 4 of 7 come from the cache', 'with the answer 2'] }, OLD_LINE, NEW_LINE, PRACTICE, PRACTICE_CACHE, PRACTICE_LINE], 'the pieces that the rings point into make up the lines that are drawn');
  const fields = fieldsOf(data.requests[0]);
  assert.deepEqual([badOf(trace), keptFrom(data.requests, byPrompt), keptFrom(data.requests, byAll), scene(0).motion.from, fields, `${fields.at(-1).join('')}}`, fields.every(([before, part]) => KEY_TEXT.startsWith(`${before}${part}`)),
    wordAt('', 'acme m1 s1 50', 3), wordAt('cache: ', FIRST, 0), wordAt('cache: ', FIRST, 2)],
    [[2, 3, 4, 5, 7, 8], SHIPPED_FROM, RULE_FROM, { shipped: SHIPPED_FROM, rule: RULE_FROM }, [['{', '"model":"m1"'], ['{"model":"m1",', '"params":{"max_tokens":200,"temperature":0}'],
      ['{"model":"m1","params":{"max_tokens":200,"temperature":0},', '"prompt":"refund time?"'], ['{"model":"m1","params":{"max_tokens":200,"temperature":0},"prompt":"refund time?",', '"system":"s1"'],
      ['{"model":"m1","params":{"max_tokens":200,"temperature":0},"prompt":"refund time?","system":"s1",', '"tenant":"acme"']], KEY_TEXT, true, ['acme m1 s1 ', '50'], ['cache: ', 'acme'], ['cache: acme m1 ', 's1']],
    'the answers made for other settings, whose answer each request gets each way, the fields of the key, and a setting in its text');
});

test('for other requests too every step ends on the picture at rest, and the motion follows the rows: two requests that ask the same, an answer made for another tenant and another limit at once, two prompts each asked twice, the edge of the room, and two requests that are both calls', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const variants = {
    clean: other({ requests: [asked(4, 'acme', 'm1', 's1', 200, 'refund time?', 0), asked(5, 'acme', 'm1', 's1', 200, 'refund time?', 0)], practice: [asked(1, 'acme', 'm1', 's1', 200, 'x')] }),
    one: other({ requests: [asked(1, 'acme', 'm1', 's1', 200, 'refund time?', 0), asked(2, 'bolt', 'm1', 's1', 50, 'refund time?', 0), asked(3, 'crest', 'm1', 's1', 200, 'invoice copy?', 0)],
      practice: [asked(1, 'acme', 'm1', 's1', 200, 'x', 0.5), asked(2, 'acme', 'm1', 's1', 200, 'x', 0.5)] }),
    two: other({ requests: [asked(1, 'acme', 'm1', 's1', 200, 'refund time?', 0), asked(2, 'acme', 'm1', 's1', 200, 'invoice copy?', 0), asked(3, 'bolt', 'm1', 's1', 200, 'refund time?', 0), asked(4, 'acme', 'm1', 's1', 200, 'invoice copy?', 0)] }),
    wide: other({ requests: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((place) => asked(90 + place, place % 2 ? 'aaaaa' : 'bbbbb', place % 3 ? 'mmmmm' : 'nnnnn', 'sssss', place === 4 ? 1 : 9999, 'a prompt of ?', 1.25)),
      practice: [1, 2, 3, 4, 5, 6, 7, 8].map((place) => asked(place, 'aaaaa', 'mmmmm', 'sssss', 9999, 'a prompt of ?', place % 2 ? 1.25 : 0)) }),
    apart: other({ requests: [asked(1, 'acme', 'm1', 's1', 200, 'refund time?', 0), asked(2, 'acme', 'm1', 's1', 200, 'invoice copy?', 0)] }),
  };
  for (const some of Object.values(variants)) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const beatIn = (some, kind) => some.line.beats.find((beat) => beat.kind === kind);
  const atIn = (some, kind, seconds) => beatIn(some, kind).start + seconds;
  const stepOf = (some, kind) => momentsOf(beatIn(some, kind), some.of);
  // The rings of a step; every ring, text and box inside the picture as it moves.
  const count = (some, kind) => {
    const moments = stepOf(some, kind);
    moments.forEach(([t, drawnThen]) => {
      drawnThen.paths.forEach((path) => assert.ok(path.box[0] >= 0 && path.box[2] <= W && path.box[1] >= 60 && path.box[3] <= H, `a ring inside the picture at ${t.toFixed(2)}`));
      drawnThen.texts.forEach((item) => assert.ok(item.x >= 0 && item.x + [...item.text].length * 6.3 * (item.y === 30 ? 13 / 10.5 : 1) <= W && item.y >= 20 && item.y <= H, `a text inside the picture at ${t.toFixed(2)}`));
      drawnThen.rects.forEach((rect) => assert.ok(rect.x >= 0 && rect.x + rect.w <= W && rect.y >= 0 && rect.y + rect.h <= H, `a box inside the picture at ${t.toFixed(2)}`));
    });
    return ringsOf(moments).length;
  };
  assert.deepEqual(Object.fromEntries(Object.entries(variants).map(([name, some]) => [name, kinds.map((kind) => count(some, kind))])), {
    clean: [1 + 4, 1, 1, 5, 2, 4, 4], one: [1 + 4, 1, 2 * 2 + 1, 5, 0, 4, 4], two: [1 + 4, 2, 2 + 1, 5, 2, 4, 4], wide: [1 + 4, 8, 2 * 6 + 2 * 2 + 1, 5, 3 + 4, 4, 4], apart: [1 + 4, 0, 1, 5, 0, 4, 4] });
  // Two requests that ask the same: with the rule the second glides down from the first, and is rung as it lands; no
  // answer is made for other settings, and the ring on the result says so.
  const { clean } = variants;
  const cleanRule = stepOf(clean, 'rule');
  assert.ok(within(glides(track(cleanRule, answerOf(1, 760)), [760, Y(0)], [760, Y(1)], 'the answer of the second request with the rule'), atIn(clean, 'rule', 0.45 + 2.7 / 2), 0.03)
    && within(closesOn(cleanRule, INK, partBox(160, Y(0), '', 'acme m1 s1 200'), 'what the first request asks for'), atIn(clean, 'rule', 0.45 + 2.7 / 2), 0.03)
    && within(closesOn(cleanRule, GREEN, partBox(760, Y(1), '', 'cache'), 'the answer of the second request with the rule, as it lands'), atIn(clean, 'rule', 0.45 + 2.7 / 2 + 0.6), 0.03)
    && within(closesOn(stepOf(clean, 'wrong'), RED, partBox(28, 386, 'as shipped: 1 of 2 from the cache, ', '0 of them made for other settings'), 'no answer made for other settings'), atIn(clean, 'wrong', 3.2), 0.03), 'two requests that ask the same');
  // One answer made for another tenant and another limit at once: both settings drop in together, and both are rung at
  // once, in what is asked and in what the answer was made for.
  const { one } = variants;
  const oneWrong = stepOf(one, 'wrong');
  assert.ok([[INK, 160, '', 'bolt'], [INK, 160, 'bolt m1 s1 ', '50'], [RED, 330, 'cache: ', 'acme'], [RED, 330, 'cache: acme m1 s1 ', '200']].every(([color, x, before, word]) => within(closesOn(oneWrong, color, partBox(x, Y(1), before, word), `${word} in the second request`), atIn(one, 'wrong', 1.2), 0.03))
    && within(settlesOn(track(oneWrong, textOf('tenant, limit', 540, Y(1))), Y(1), 'both settings of the second request'), atIn(one, 'wrong', 0.4), 0.03), 'both settings that differ, at once');
  // Two prompts, each asked twice: as shipped the third request gets the answer of the first, and the fourth that of the
  // second, which has the same prompt; with the rule only the fourth comes from the cache, from the second.
  const { two } = variants;
  const twoShipped = stepOf(two, 'shipped'), twoRule = stepOf(two, 'rule'), twoWrong = stepOf(two, 'wrong');
  boxedAll(twoShipped, 2, 330, RED, 'the answer of the third request');
  assert.ok(within(glides(track(twoShipped, answerOf(2, 330)), [330, Y(0)], [330, Y(2)], 'the answer of the third request as shipped, from the first'), atIn(two, 'shipped', 0.45 + 2.7 * 2 / 4), 0.03)
    && within(glides(track(twoShipped, answerOf(3, 330)), [330, Y(1)], [330, Y(3)], 'the answer of the fourth request as shipped, from the second'), atIn(two, 'shipped', 0.45 + 2.7 * 3 / 4), 0.03)
    && within(closesOn(twoShipped, INK, partBox(56, Y(3), '', 'invoice copy?'), 'the prompt of the fourth request'), atIn(two, 'shipped', 0.45 + 2.7 * 3 / 4), 0.03)
    && within(closesOn(twoWrong, INK, partBox(160, Y(2), '', 'bolt'), 'the tenant that the third request asks for'), atIn(two, 'wrong', 1.2), 0.03)
    && within(closesOn(twoWrong, RED, partBox(330, Y(2), 'cache: ', 'acme'), 'the tenant that its answer was made for'), atIn(two, 'wrong', 1.2), 0.03)
    && within(settlesOn(track(twoRule, answerOf(2, 760)), Y(2), 'the third request, a call with the rule'), atIn(two, 'rule', 0.45 + 2.7 * 2 / 4), 0.03)
    && within(glides(track(twoRule, answerOf(3, 760)), [760, Y(1)], [760, Y(3)], 'the answer of the fourth request with the rule, from the second'), atIn(two, 'rule', 0.45 + 2.7 * 3 / 4), 0.03)
    && within(closesOn(twoRule, INK, partBox(160, Y(1), '', 'acme m1 s1 200'), 'what the second request asks for'), atIn(two, 'rule', 0.45 + 2.7 * 3 / 4), 0.03)
    && within(closesOn(twoRule, GREEN, partBox(760, Y(3), '', 'cache'), 'the answer of the fourth request with the rule'), atIn(two, 'rule', 0.45 + 2.7 * 3 / 4 + 0.6), 0.03), 'each answer comes from the row of the answer that was kept under its key');
  // The edge of the room: the fourth request differs in its tenant and its limit, and is the third such; with the rule
  // the seventh gets the answer of the first and the ninth that of the third; the last field of the widest text is rung.
  const { wide } = variants;
  const wideWrong = stepOf(wide, 'wrong'), wideRule = stepOf(wide, 'rule');
  assert.ok([[INK, 160, '', 'bbbbb'], [INK, 160, 'bbbbb mmmmm sssss ', '1'], [RED, 330, 'cache: ', 'aaaaa'], [RED, 330, 'cache: aaaaa mmmmm sssss ', '9999']].every(([color, x, before, word]) => within(closesOn(wideWrong, color, partBox(x, Y(3), before, word), `${word} in the fourth request`), atIn(wide, 'wrong', 1.2 + 0.2 * 2), 0.03))
    && within(glides(track(wideRule, answerOf(6, 760)), [760, Y(0)], [760, Y(6)], 'the answer of the seventh request with the rule, from the first'), atIn(wide, 'rule', 0.45 + 2.7 * 6 / 9), 0.03)
    && within(glides(track(wideRule, answerOf(8, 760)), [760, Y(2)], [760, Y(8)], 'the answer of the ninth request with the rule, from the third'), atIn(wide, 'rule', 0.45 + 2.7 * 8 / 9), 0.03)
    && within(closesOn(stepOf(wide, 'key'), GREEN, partBox(28, 320, '{"model":"mmmmm","params":{"max_tokens":9999,"temperature":1.25},"prompt":"a prompt of ?","system":"sssss",', '"tenant":"aaaaa"'), 'the last field of the widest text'), atIn(wide, 'key', 3.2), 0.03), 'at the edge of the room');
  // Two requests with prompts of their own: each is a call, and drops into its row each way.
  const { apart } = variants;
  assert.ok(within(settlesOn(track(stepOf(apart, 'shipped'), answerOf(1, 330)), Y(1), 'the second request, a call as shipped'), atIn(apart, 'shipped', 0.45 + 2.7 / 2), 0.03)
    && within(settlesOn(track(stepOf(apart, 'rule'), answerOf(1, 760)), Y(1), 'the second request, a call with the rule'), atIn(apart, 'rule', 0.45 + 2.7 / 2), 0.03), 'a request with a prompt of its own drops into its row');
});

test('a ring is measured in the size of the texts, by the canvas where it can measure, and counted in signs where it cannot', () => {
  const fonts = [];
  const measuring = { font: '13px serif', measureText(text) { fonts.push(this.font); return { width: [...text].length * 7 }; } };
  assert.deepEqual([widthOf(measuring, 'abcd'), fonts, measuring.font], [28, ['10.5px ui-monospace, Menlo, Consolas, monospace'], '10.5px ui-monospace, Menlo, Consolas, monospace']);
  assert.ok(within(widthOf({ measureText: () => undefined }, 'abcd'), 4 * CHAR) && within(widthOf({ measureText: () => undefined }, '\u{1f600}\u{1f600}'), 2 * CHAR) && CHAR === 6.3, 'counted in signs, a sign 6.3 px wide');
  // Drawn on a canvas that measures each sign 7 px wide, a ring spans the measured part.
  const stroked = [];
  let at_ = null;
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'measureText' ? (text) => ({ width: [...text].length * 7 }) : (name === 'rect' ? (x, y, w, h) => { at_ = [x, y, w, h]; } : (name === 'stroke' ? () => stroked.push(at_) : () => undefined))),
    set: () => true,
  });
  drawScene(ctx, scene(at('wrong', 3.2 + 0.32)));
  const box = stroked.find((one) => within(one[1], 386 - 11, 1e-6));
  assert.ok(box && within(box[0], 28 + 'as shipped: 7 of 9 from the cache, '.length * 7 - 2, 1e-6) && within(box[2], '6 of them made for other settings'.length * 7 + 4, 1e-6), 'the ring on the answers made for other settings spans its measured part');
});
