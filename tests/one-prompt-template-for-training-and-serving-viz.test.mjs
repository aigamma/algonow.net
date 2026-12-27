// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, render, strip, promptByTheRule, promptAsShipped, firstDifference, repr, check, practiceCheck, several, named, endsWithSpace, X_NOTE, CELLS, LIST, TEXT, W, H }
  from '../scenarios/one-prompt-template-for-training-and-serving/visuals/oneTemplateModel.js';

const from = (relative) => new URL(`../scenarios/one-prompt-template-for-training-and-serving/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('chats.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const END = expected.end, TEXT_ONE = expected.texts[0], SHIPPED_ONE = expected.versions.shipped.prompts[0], RULE_ONE = expected.versions.rule.prompts[0], PLACE = expected.versions.shipped.places[0];
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes, but for the one box that clears the canvas.
function recorder() {
  const calls = new Set();
  const written = [], rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && !(args[2] === W && args[3] === H)) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. The cell of character number n begins at 150 + 11 n, in three rows: the
// training text at 96, the prompt that shipped at 140, and the prompt of the rule at 184. A letter stands in the
// middle of its cell; a space is a dot of 2 by 2, and a line break is a hook of two bars.
const ROW = { text: 96, shipped: 140, rule: 184 };
const xOf = (index) => 150 + index * 11;
// The characters of a row as they are drawn, each with its color: read back from the letters, the dots, and the hooks.
function rowOf(picture, y) {
  const cells = [];
  for (const entry of picture.written) if (entry.y === y && entry.align === 'center') cells.push([(entry.x - 5 - 150) / 11, entry.text, entry.color]);
  for (const rect of picture.rects) {
    if (rect.w === 2 && rect.h === 2 && rect.y === y - 4) cells.push([(rect.x - 4 - 150) / 11, ' ', rect.color]);
    if (rect.w === 2 && rect.h === 7 && rect.y === y - 9) {
      const foot = picture.rects.find((other) => other.w === 7 && other.h === 2 && other.y === y - 4 && other.x === rect.x - 5 && other.color === rect.color);
      assert.ok(foot, 'a hook has two bars of one color');
      cells.push([(rect.x - 7 - 150) / 11, '\n', rect.color]);
    }
  }
  return cells.sort((one, other) => one[0] - other[0]);
}
const wantedRow = (text, count, colorOf) => Array.from(text.slice(0, count), (letter, index) => [index, letter, colorOf(index)]);
const bars = (picture, y) => picture.rects.filter((rect) => rect.y === y).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]);
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y && entry.align !== 'center').map((entry) => [entry.text, entry.x, entry.color]);
const listOf = (picture) => picture.written.filter((entry) => entry.y >= 232 && entry.y <= 300).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const { shipped, rule } = trace.versions;
  assert.deepEqual([trace.texts[0], shipped.prompts[0], rule.prompts[0], shipped.places, shipped.passed, rule.places, rule.passed, shipped.notes[0], trace.practice.shipped.places, trace.practice.shipped.passed, trace.practice.answer.passed, trace.practice.shipped.notes],
    ['user: where is my refund\nassistant: refunds take five days <end>\n', 'user: where is my refund\n\nassistant: ', 'user: where is my refund\nassistant:', [25, 33, 27, 25], 0, [null, null, null, null], 4,
      "chat 1: at character 25 training has 'a', serving '\\n'", [null, 32, 69, null], 2, 4, ["chat 2: at character 32 training has '\\n', serving ' '", "chat 3: at character 69 training has 'w', serving ' '"]]);
  // The parts of the port, on seeded texts: the first difference against the length of the common beginning, strip
  // against trim (the letters here are a and b, a space, and a line break), and a text of the rule against its
  // prompt and its answer.
  const next = seeded(1351);
  const some = (most) => Array.from({ length: Math.floor(next() * most) }, () => 'ab \n'[Math.floor(next() * 4)]).join('');
  for (let round = 0; round < 400; round += 1) {
    const one = some(12), two = one.slice(0, Math.floor(next() * (one.length + 1))) + some(4);
    let shared = 0;
    while (shared < one.length && shared < two.length && one[shared] === two[shared]) shared += 1;
    assert.equal(firstDifference(one, two), one === two ? null : shared, `first difference, round ${round}`);
    assert.equal(firstDifference(one, two), firstDifference(two, one));
    assert.equal(strip(one), one.trim(), `strip, round ${round}`);
    const chat = [['user', some(8)], ['assistant', some(6)], ['user', some(8)], ['assistant', some(6)]];
    assert.equal(render(chat, false, END), `${promptByTheRule(chat.slice(0, -1), END)} ${chat[3][1]} ${END}\n`, `render, round ${round}`);
    assert.deepEqual(check([chat], promptByTheRule, END), { places: [null], passed: 1, notes: [] });
    assert.equal(render(chat, false, END, true), render(chat.map(([role, words]) => [role, words.trim()]), false, END), `render with cleaning, round ${round}`);
    assert.equal(practiceCheck([chat], END, true).passed, 1, `the practice answer passes every chat, round ${round}`);
  }
  assert.deepEqual([render([], false, END), render([], true, END), render([['user', 'hi']], false, END), render([['assistant', 'yes']], false, END), render([['user', ' hi \n']], true, END), render([['user', ' hi \n']], true, END, true), promptAsShipped([]),
    promptAsShipped([['user', 'hi'], ['assistant', 'yes']]), firstDifference('abc', 'abd'), firstDifference('abc', 'abc'), firstDifference('abc', 'ab'), firstDifference('', ''), firstDifference('', 'a'), strip(' a b \n'), strip(' \n '), strip(''),
    repr('a'), repr('\n'), repr(' '), repr(''), repr('a\\b'), several(1, 'chat', 'chats'), several(0, 'chat', 'chats'), named('\n'), named(' '), named(''), named('a'), endsWithSpace('a: '), endsWithSpace('a:'), endsWithSpace('')],
    ['', 'assistant:', 'user: hi\n', 'assistant: yes <end>\n', 'user:  hi \n\nassistant:', 'user: hi\nassistant:', 'assistant: ', 'user: hi\n\nassistant: yes\n\nassistant: ', 2, null, 2, null, 0, 'a b', '', '',
      "'a'", "'\\n'", "' '", "''", "'a\\\\b'", '1 chat', '0 chats', 'a line break', 'a space', 'nothing more', "'a'", true, false, false]);
  // Other inputs, on which the words fall another way.
  const one = other({ chats: data.chats.slice(1, 2) }), alone = other({ chats: [[['assistant', 'hello']]] }), none = other({ chats: [] }), clean = other({ practice: { chats: data.chats } });
  const end = (some_) => drawn(999, some_.of);
  assert.deepEqual([one.words.includes('Here is the first of 1 chat, character by character: 69 characters'), one.words.includes('The two are the same for 33 characters. At character 33 the training text has \'a\', and serving has a line break: an empty line.'),
    one.words.includes('As shipped, the check passes for 0 of 1 chat.'), one.words.includes('Its prompt for this chat is the first 43 characters of the training text.'), results(end(one)).map((entry) => entry.text), listOf(end(one)),
    onLine(end(one), 159), bars(end(one), 129).map((bar) => bar[0])],
    [true, true, true, true, ['as shipped: the check passes for 0 of 1 chat', 'with the rule: the check passes for 1 of 1 chat', 'practice: the check passes for 2 of 4 chats as the file shipped, and for 4 with the answer'],
      [['chat 1: differs at character 33', 28, 232, RED], ['chat 1: the prompt, and then the answer', 470, 232, GREEN]], [['first difference: character 33', xOf(33), RED]], [xOf(33), xOf(44)]],
    'with another chat every number in the captions and in the picture is that of the chat');
  assert.deepEqual([alone.traced.versions.shipped.places, alone.words.includes('The two are the same for 11 characters. At character 11 the training text has \'h\', and serving has a space.'), alone.words.includes('an empty line'),
    alone.words.includes('The prompt that shipped ends with a space. In many tokenizers a word carries the space before it'), alone.words.includes('Its prompt for this chat is the first 10 characters of the training text.'), bars(end(alone), 129).map((bar) => bar[0]),
    bars(drawn(alone.line.beats[1].start + 4.5, alone.of), 129)],
    [[11], true, false, true, true, [xOf(10)], []], 'a chat that is one answer and nothing before it: the only difference is the space at the end of the prompt, no empty line is named, and no cell is red before that space is shown');
  assert.deepEqual([none.words.includes('No chat is given here.'), none.words.includes('the first of'), none.words.includes('For this chat'), none.words.includes('A check like this one stops at the first difference of a chat.'),
    results(end(none)).map((entry) => entry.text).slice(0, 2), rowOf(end(none), ROW.text), end(none).written.filter((entry) => entry.x === 28 && entry.y < 200 && entry.y > 60),
    clean.words.includes('As the practice file shipped, the check passes for 4 of 4 chats; with render cleaning every message itself, for 4.')],
    [true, false, false, true, ['as shipped: the check passes for 0 of 0 chats', 'with the rule: the check passes for 0 of 0 chats'], [], [], true], 'with no chat nothing is said of a first chat and no row is drawn');
  for (const some_ of [one, alone, none, clean]) {
    assert.ok(!/undefined|null|NaN/.test(some_.words), some_.words);
    for (let t = 0; t <= some_.line.duration; t += 0.7) assert.ok(drawn(t, some_.of).written.every((entry) => !/undefined|null|NaN/.test(entry.text)));
  }
  assert.deepEqual([data.end, data.chats.length, data.chats[0], data.practice.chats[1][0]], ['<end>', 4, [['user', 'where is my refund'], ['assistant', 'refunds take five days']], ['user', 'how do I reset my password \n']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'count', 'rule', 'rest', 'next', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["Orbit's training script wrote every chat as one text. Here is the first of 4 chats, character by character: 65 characters, with a line break after each message and the end token after an answer.",
    "The two are the same for 25 characters. At character 25 the training text has 'a', and serving has a line break: an empty line.", 'As shipped, the check passes for 0 of 4 chats.', 'names the first difference of each chat, and stops there.',
    'Its prompt for this chat is the first 35 characters of the training text.', 'a space, the answer, and the end token. With the rule, the check passes for 4 of 4 chats.',
    'The empty line was only the first difference. Take it out, and the next one shows: the prompt that shipped ends with a space.', 'As the practice file shipped, the check passes for 2 of 4 chats; with render cleaning every message itself, for 4.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ["  training:   'user: where is my refund\\nassistant: refunds take five days <end>\\n'", "  as shipped: 'user: where is my refund\\n\\nassistant: '", "  the rule:   'user: where is my refund\\nassistant:'",
    "as shipped: the check passes for 0 of 4 chats\n  chat 1: at character 25 training has 'a', serving '\\n'\n  chat 2: at character 33 training has 'a', serving '\\n'\n  chat 3: at character 27 training has 'a', serving '\\n'\n  chat 4: at character 25 training has 'a', serving '\\n'",
    'with the rule: the check passes for 4 of 4 chats\nOK']) assert.ok(output.includes(printed), printed);
  assert.deepEqual([output.includes(repr(TEXT_ONE)), output.includes(repr(SHIPPED_ONE)), output.includes(repr(RULE_ONE)), TEXT_ONE.length, RULE_ONE.length, SHIPPED_ONE.length], [true, true, true, 65, 35, 37], 'repr of the port writes a text as Python printed it');
  assert.equal(practiceOutput, "the check passes for 4 of 4 chats\nthe prompt for chat 2 is 'user: how do I reset my password\\nassistant:'\nOK\n");
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the prompt that shipped is the same as the training text for 25 characters, and its next cell is red', () => {
  const some = beatOf('start').start + 0.3 + 1.25;
  assert.deepEqual([scene(some).cells, rowOf(drawn(some), ROW.text), onLine(drawn(some), ROW.text), rowOf(drawn(some), ROW.shipped), rowOf(drawn(0.2), ROW.text)], [32, wantedRow(TEXT_ONE, 32, () => INK), [['training', 28, INK]], [], []], 'the training text comes cell by cell');
  const start = drawn(endOf('start'));
  const breaks = Array.from(TEXT_ONE, (letter, index) => (letter === '\n' ? index : -1)).filter((index) => index >= 0), spaces = Array.from(TEXT_ONE, (letter, index) => (letter === ' ' ? index : -1)).filter((index) => index >= 0);
  assert.deepEqual([rowOf(start, ROW.text), breaks, spaces.length, bars(start, 92), bars(start, 87)],
    [wantedRow(TEXT_ONE, 65, () => INK), [24, 64], 9, Array.from(TEXT_ONE, (letter, index) => (letter === ' ' ? [xOf(index) + 4, 92, 2, 2, INK] : (letter === '\n' ? [xOf(index) + 2, 92, 7, 2, INK] : null))).filter(Boolean), breaks.map((index) => [xOf(index) + 7, 87, 2, 7, INK])],
    '65 cells: two line breaks, drawn as hooks, and nine spaces, drawn as dots');
  const walking = beatOf('shipped').start + 0.4 + 1.15;
  assert.deepEqual([scene(walking).shipped, rowOf(drawn(walking), ROW.shipped), bars(drawn(walking), 145), bars(drawn(walking), 129), onLine(drawn(walking), 159)],
    [{ cells: 12, same: 12, found: 0 }, wantedRow(SHIPPED_ONE, 12, () => INK), [[150, 145, 12 * 11 - 1, 2, GREEN]], [], []], 'the prompt is compared with the text cell by cell, and a green line runs under what was the same');
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual([scene(endOf('shipped')).shipped, rowOf(shipped, ROW.shipped), bars(shipped, 145), bars(shipped, 129), onLine(shipped, 159), onLine(shipped, ROW.shipped), TEXT_ONE.slice(0, PLACE) === SHIPPED_ONE.slice(0, PLACE), [TEXT_ONE[PLACE], SHIPPED_ONE[PLACE]]],
    [{ cells: 37, same: 25, found: 1 }, wantedRow(SHIPPED_ONE, 37, (index) => (index < 25 ? INK : (index === 25 ? BG : DIM))), [[150, 145, 25 * 11 - 1, 2, GREEN]], [[xOf(25), 129, 10, 15, RED]], [['first difference: character 25', xOf(25), RED]],
      [['as shipped', 28, INK]], true, ['a', '\n']],
    'the same for 25 cells; cell 25 is red, with the second line break dark on it; the rest of the prompt stands dim, because nothing after the first difference is compared');
  assert.deepEqual([CELLS, xOf(64) + 10 < W, 28 + 10 * 6.3 * 1.1 < 150, 6.3 * 1.1 < 11, ROW.text + 5 + 2 < ROW.shipped - 11, ROW.shipped + 19 < ROW.rule - 11, xOf(25) + 30 * 6.3 * 1.1 < W], [{ left: 150, pitch: 11, text: 96, shipped: 140, rule: 184 }, true, true, true, true, true, true]);
});

test('no chat passes as shipped; the prompt of the rule is the first 35 characters of the text, and the answer follows', () => {
  const two = beatOf('count').start + 0.4 + 0.7;
  assert.deepEqual([scene(two).notes, listOf(drawn(two)), results(drawn(two)).length], [2, [['chat 1: differs at character 25', 28, 232, RED], ['chat 2: differs at character 33', 28, 249, RED]], 0]);
  const count = drawn(endOf('count'));
  assert.deepEqual([listOf(count), results(count).map((entry) => [entry.text, entry.color]), rowOf(count, ROW.rule), results(drawn(beatOf('count').start + 2.4)).length],
    [expected.versions.shipped.places.map((place, index) => [`chat ${index + 1}: differs at character ${place}`, 28, 232 + index * 17, RED]), [['as shipped: the check passes for 0 of 4 chats', RED]], [], 0], 'a line for each chat, with the place that the check named');
  const some = beatOf('rule').start + 0.4 + 1.25;
  assert.deepEqual([scene(some).rule, rowOf(drawn(some), ROW.rule), bars(drawn(some), 189), onLine(drawn(some), ROW.rule)], [{ cells: 17 }, wantedRow(RULE_ONE, 17, () => INK), [[150, 189, 17 * 11 - 1, 2, GREEN]], [['the rule', 28, INK]]]);
  const rule = drawn(endOf('rule'));
  assert.deepEqual([rowOf(rule, ROW.rule), bars(rule, 189), TEXT_ONE.startsWith(RULE_ONE), bars(rule, 101), onLine(rule, 80)], [wantedRow(RULE_ONE, 35, () => INK), [[150, 189, 35 * 11 - 1, 2, GREEN]], true, [], []],
    'the prompt of the rule is the beginning of the text, cell for cell, and ends right after the colon');
  const rest = drawn(endOf('rest'));
  assert.deepEqual([bars(rest, 101), onLine(rest, 80), TEXT_ONE.slice(RULE_ONE.length), listOf(rest).slice(4), results(rest).map((entry) => [entry.text, entry.color])[1], listOf(drawn(beatOf('rest').start + 2.4)).length],
    [[[xOf(35), 101, 30 * 11 - 1, 2, GREEN]], [['the answer and the end token', xOf(35), GREEN]], ' refunds take five days <end>\n', [1, 2, 3, 4].map((number, index) => [`chat ${number}: the prompt, and then the answer`, 470, 232 + index * 17, GREEN]),
      ['with the rule: the check passes for 4 of 4 chats', GREEN], 4], 'a green line under the 30 characters that follow the prompt: a space, the answer, the end token, and a line break');
  assert.deepEqual([LIST, 28 + 31 * 6.3 * 1.1 < 470, 470 + 39 * 6.3 * 1.1 < W, 232 + 3 * 17 + 20 < 364], [{ top: 232, row: 17, shipped: 28, rule: 470 }, true, true, true]);
});

test('the space at the end of the prompt that shipped is the next difference, and the practice variation follows', () => {
  assert.deepEqual([bars(drawn(endOf('rest')), 129), rowOf(drawn(endOf('rest')), ROW.shipped)[36]], [[[xOf(25), 129, 10, 15, RED]], [36, ' ', DIM]]);
  const next = drawn(endOf('next'));
  assert.deepEqual([bars(next, 129), rowOf(next, ROW.shipped)[36], rowOf(next, ROW.shipped)[25], SHIPPED_ONE.endsWith(' '), RULE_ONE.endsWith(':'), onLine(next, 364), onLine(drawn(endOf('practice')), 364),
    results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.4)).length, TEXT],
    [[[xOf(25), 129, 10, 15, RED], [xOf(36), 129, 10, 15, RED]], [36, ' ', BG], [25, '\n', BG], true, true, [], [['practice: a message that comes with a space or a line break at an end; render cleans it itself', 28, AMBER]],
      ['practice: the check passes for 2 of 4 chats as the file shipped, and for 4 with the answer', AMBER], 2, { call: 364 }], 'the last cell of the prompt that shipped, a space, turns red as well');
});

test('the steps come in order: the text, the prompt that shipped, the chats, the prompt of the rule, the answer, the next difference, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    assert.ok([now.cells, now.shipped.cells, now.shipped.same, now.notes, now.rule.cells].every((count) => Number.isInteger(count) && count >= 0) && now.cells <= 65 && now.shipped.cells <= 37 && now.shipped.same <= 25 && now.notes <= 4 && now.rule.cells <= 35, where);
    if (now.shipped.cells > 0) assert.equal(now.cells, 65, where);
    if (now.shipped.found > 0) assert.deepEqual([now.shipped.same, now.shipped.cells], [25, 37], where);
    else assert.equal(now.shipped.cells, now.shipped.same, where);
    if (now.notes > 0) assert.equal(now.shipped.found, 1, where);
    if (now.shippedLine > 0) assert.equal(now.notes, 4, where);
    if (now.rule.cells > 0) assert.equal(now.shippedLine, 1, where);
    if (now.rest > 0) assert.equal(now.rule.cells, 35, where);
    if (now.ruleLine > 0) assert.equal(now.rest, 1, where);
    if (now.next > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practice > 0) assert.equal(now.next, 1, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
  }
  // At every moment the picture agrees with itself: each row shows the characters of its text as far as the scene
  // has come, in the colors of the step, and each line of text stands with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.deepEqual(rowOf(picture, ROW.text), wantedRow(TEXT_ONE, now.cells, () => INK), where);
    assert.deepEqual(rowOf(picture, ROW.shipped), wantedRow(SHIPPED_ONE, now.shipped.cells, (index) => (index < now.shipped.same ? INK : (index === 25 || (now.next > 0 && index === 36) ? BG : DIM))), where);
    assert.deepEqual(rowOf(picture, ROW.rule), wantedRow(RULE_ONE, now.rule.cells, () => INK), where);
    assert.deepEqual([bars(picture, 129).length, bars(picture, 145).length, bars(picture, 189).length, bars(picture, 101).length, listOf(picture).length, onLine(picture, 364).length, results(picture).length],
      [(now.shipped.found > 0 ? 1 : 0) + (now.next > 0 ? 1 : 0), now.shipped.same > 0 ? 1 : 0, now.rule.cells > 0 ? 1 : 0, now.rest > 0 ? 1 : 0, now.notes + (now.ruleLine > 0 ? 4 : 0), now.practice > 0 ? 1 : 0,
        (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where);
  }
});

test('the final scene holds the three rows, the eight lines, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.cells, now.shipped.cells, now.shipped.same, now.shipped.found, now.notes, now.shippedLine, now.rule.cells, now.rest, now.ruleLine, now.next, now.practice, now.practiceLine];
  assert.deepEqual(fields(end), [65, 37, 25, 1, 4, 1, 35, 1, 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = fields(now);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needs of ['fillRect', 'fillText']) assert.ok(calls.has(needs), needs);
  const said = written.map((entry) => entry.text);
  for (const text of ['one chat, written for training and built again for serving: is it the same text?', 'a cell for each character: a dot is a space, and a hook is a line break', 'as shipped: the check passes for 0 of 4 chats', 'with the rule: the check passes for 4 of 4 chats',
    'practice: the check passes for 2 of 4 chats as the file shipped, and for 4 with the answer', 'a space', 'a line break', 'the same as the training text', 'a difference', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[32, 446, 2, 2, DIM], [120, 441, 2, 7, DIM], [115, 446, 7, 2, DIM], [236, 444, 18, 2, GREEN], [484, 441, 10, 11, RED], [778, 444, 18, 6, AMBER]],
      [['a space', 44, DIM], ['a line break', 130, DIM], ['the same as the training text', 261, DIM], ['a difference', 501, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 501 + 12 * 6.3 * 1.1 < 778, 261 + 29 * 6.3 * 1.1 < 484, 130 + 12 * 6.3 * 1.1 < 236, 44 + 7 * 6.3 * 1.1 < 115],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});
