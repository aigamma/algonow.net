// The lesson animation must replay the real routing: its trace is compared
// with the fixture the Python suite derives from solution.py, practice_answer.py,
// and starter.py, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { buildTrace, buildTimeline, sceneAt, drawScene, sha256Hex, numberOf, byRemainder, byHighest, moved, route, routeShipped, rowY, colX,
  X_NAME, PANEL_X, COL, ROW_TOP, ROW, DOT, WAS, X_SECOND, W, H } from '../scenarios/route-by-the-highest-hash-so-few-prompts-move/visuals/highestHashModel.js';

const at = (relative) => new URL(`../scenarios/route-by-the-highest-hash-so-few-prompts-move/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('prompts.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const PROMPTS = data.prompts;
const REPLICAS = data.replicas;
const MORE = [...REPLICAS, data.added];
const INK = '#e9edf6', DIM = '#9aa5bd', BAND = '#1b2233', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const near = (one, other) => Math.abs(one - other) < 1e-6;
const BY_REMAINDER = ['node4', 'node1', 'node3', 'node2', 'node4', 'node4', 'node3', 'node2', 'node4', 'node3', 'node3', 'node2'];
const BY_REMAINDER_MORE = ['node1', 'node5', 'node3', 'node4', 'node4', 'node4', 'node2', 'node3', 'node5', 'node1', 'node2', 'node5'];
const BY_HIGHEST = ['node1', 'node3', 'node3', 'node4', 'node2', 'node1', 'node4', 'node2', 'node1', 'node3', 'node2', 'node4'];
const BY_HIGHEST_MORE = ['node1', 'node3', 'node3', 'node4', 'node2', 'node1', 'node5', 'node2', 'node1', 'node5', 'node2', 'node4'];
// The hash another way: the SHA-256 of the platform, read as a number.
const numberAnotherWay = (text) => BigInt(`0x${createHash('sha256').update(text, 'utf8').digest('hex')}`);
// The two ways to route another way: the remainder by repeated taking away of a multiple, and the highest hash by
// sorting the replicas.
const byRemainderAnotherWay = (prompt, replicas) => { const count = BigInt(replicas.length); const number = numberAnotherWay(prompt); return replicas[Number(number - (number / count) * count)]; };
const byHighestAnotherWay = (prompt, replicas) => [...replicas].sort((one, other) => (numberAnotherWay(`${one}:${prompt}`) < numberAnotherWay(`${other}:${prompt}`) ? 1 : -1))[0];
// Seeded names for the comparison.
function namesOf(seed, count) {
  let state = seed;
  const next = (below) => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % below; };
  return Array.from({ length: count }, (unused, index) => `prompt-${next(100000)}-${index}`);
}
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
// The parts of one picture: for each row the column and the color of its square, and the column of the small square
// that says where a prompt was. A column is a number from 0, and it can lie between two columns while a square slides.
const inRows = (rect) => rect.y >= ROW_TOP - 12 && rect.y <= rowY(11);
const rowOf = (rect, size) => Math.round((rect.y + size / 2 + 4 - ROW_TOP) / ROW);
const columnOf = (rect, panel, size) => (rect.x + size / 2 - PANEL_X[panel]) / COL;
const inPanel = (rect, panel, size) => { const column = columnOf(rect, panel, size); return column > -0.2 && column < 4.2; };
const squaresOf = (picture, panel) => picture.rects.filter((rect) => rect.w === DOT && rect.h === DOT && inRows(rect) && inPanel(rect, panel, DOT)).sort((one, other) => one.y - other.y).map((rect) => [rowOf(rect, DOT), columnOf(rect, panel, DOT), rect.color]);
const wasOf = (picture, panel) => picture.rects.filter((rect) => rect.w === WAS && rect.h === WAS && inRows(rect) && inPanel(rect, panel, WAS)).sort((one, other) => one.y - other.y).map((rect) => [rowOf(rect, WAS), columnOf(rect, panel, WAS), rect.color]);
const bandsOf = (picture, panel) => picture.rects.filter((rect) => rect.color === BAND && rect.w === 26 && inPanel({ x: rect.x + 9, y: rect.y }, panel, DOT)).map((rect) => Math.round((rect.x + 13 - PANEL_X[panel]) / COL));
const placeOf = (replica) => MORE.indexOf(replica);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([sha256Hex('abc'), sha256Hex(''), sha256Hex('a'.repeat(200)) === createHash('sha256').update('a'.repeat(200)).digest('hex')],
    ['ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', true], 'the hash is SHA-256, also for a text of more than one block');
  assert.deepEqual([PROMPTS.map((prompt) => byRemainder(prompt, REPLICAS)), PROMPTS.map((prompt) => byRemainder(prompt, MORE)), PROMPTS.map((prompt) => byHighest(prompt, REPLICAS)), PROMPTS.map((prompt) => byHighest(prompt, MORE))],
    [BY_REMAINDER, BY_REMAINDER_MORE, BY_HIGHEST, BY_HIGHEST_MORE]);
  const names = [...PROMPTS, ...namesOf(1, 150)];
  for (const prompt of names) {
    assert.equal(numberOf(prompt), numberAnotherWay(prompt));
    for (const replicas of [REPLICAS, MORE, ['a', 'b'], ['only']]) {
      assert.equal(byRemainder(prompt, replicas), byRemainderAnotherWay(prompt, replicas));
      assert.equal(byHighest(prompt, replicas), byHighestAnotherWay(prompt, replicas));
    }
    assert.equal(byHighest(prompt, [...REPLICAS].reverse()), byHighest(prompt, REPLICAS), 'the order of the list does not matter');
    for (const down of [['node3'], ['node1', 'node4'], []]) {
      const up = REPLICAS.filter((replica) => !down.includes(replica));
      assert.equal(route(prompt, REPLICAS, down), byHighestAnotherWay(prompt, up));
      assert.equal(routeShipped(prompt, REPLICAS, down), down.includes(byHighest(prompt, REPLICAS)) ? up[0] : byHighest(prompt, REPLICAS));
    }
  }
  const gone = moved(names, REPLICAS, MORE, byHighest);
  assert.ok(gone.length > 15 && gone.length < 50 && gone.every((prompt) => byHighest(prompt, MORE) === 'node5') && moved(names, REPLICAS, MORE, byRemainder).length > 110, 'of 162 names about one in five moves by highest hash, every one to the new replica, and most move by remainder');
  assert.deepEqual([moved(PROMPTS, REPLICAS, MORE, byHighest), moved(PROMPTS, MORE, REPLICAS, byHighest), moved(PROMPTS, REPLICAS, MORE, byRemainder).length, route('billing-bot', REPLICAS, ['node2', 'node3']), routeShipped('code-review', REPLICAS, ['node3'])],
    [['meeting-notes', 'code-review'], ['meeting-notes', 'code-review'], 9, 'node1', 'node1']);
  assert.deepEqual([PROMPTS.length, REPLICAS, data.added, data.down], [12, ['node1', 'node2', 'node3', 'node4'], 'node5', ['node3']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['before', 'added', 'remainder', 'highest', 'stay', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 prompts and 4 replicas, routed two ways', 'A fifth replica, node5, is added. It has not worked on any prompt yet', 'with 5 replicas the remainders are others: 9 of 12 prompts go to another replica',
    'a prompt moves only where node5 has the highest hash for it: 2 of 12 move, and every one of them to node5', 'The other 10 keep their replica', '9 of 12 prompts move by remainder, and 2 by the highest hash',
    'node3 is down. Its 3 prompts go to their next choice, and the fullest replica has 4 prompts, and not 6']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 prompts, 4 replicas, and then node5 is added', 'support-bot    node4 -> node1     node1 -> node1', 'code-review    node3 -> node1     node3 -> node5', 'as shipped, by remainder: 9 of 12 prompts move',
    'by highest hash: 2 of 12 prompts move, every one of them to node5']) assert.ok(output.includes(printed), printed);
  for (const printed of ['12 prompts, 4 replicas, and node3 is down', 'code-review    node3    node4', 'billing-bot    node3    node2', 'node1 has 4 prompts', 'node4 has 4 prompts']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('before the fifth replica is added, every prompt has a square in the column of its replica, in both pictures', () => {
  const start = drawn(endOf('before'));
  [BY_REMAINDER, BY_HIGHEST].forEach((replicas, panel) => {
    assert.deepEqual(squaresOf(start, panel), replicas.map((replica, index) => [index, placeOf(replica), INK]), `picture ${panel}`);
    assert.deepEqual([wasOf(start, panel).length, bandsOf(start, panel)], [0, [0, 1, 2, 3]], 'four columns, and no prompt has moved');
  });
  PROMPTS.forEach((prompt, index) => {
    assert.ok(start.written.some((entry) => entry.text === prompt && entry.x === X_NAME && near(entry.y, rowY(index)) && entry.color === INK), `${prompt} beside the first picture`);
    assert.ok(start.written.some((entry) => entry.text === prompt && entry.x === X_SECOND && near(entry.y, rowY(index)) && entry.align === 'right'), `${prompt} beside the second picture`);
  });
  for (const panel of [0, 1]) REPLICAS.forEach((replica, column) => assert.ok(start.written.some((entry) => entry.text === replica && near(entry.x, colX(panel, column)) && entry.align === 'center' && entry.color === DIM)));
  assert.ok(!start.written.some((entry) => entry.text === 'node5'), 'the fifth replica is not there yet');
  const added = drawn(endOf('added'));
  assert.deepEqual([bandsOf(added, 0), bandsOf(added, 1), added.written.filter((entry) => entry.text === 'node5').map((entry) => [entry.x, entry.color]), squaresOf(added, 1).every(([, , color]) => color === INK)], [[0, 1, 2, 3, 4], [0, 1, 2, 3, 4], [[colX(0, 4), INK], [colX(1, 4), INK]], true]);
  assert.ok(colX(0, 4) + 13 < X_SECOND - 70 && colX(1, 4) + 13 < W - 20 && colX(0, 1) - colX(0, 0) === COL && rowY(1) - rowY(0) === ROW && rowY(0) === ROW_TOP && rowY(11) + 8 < 340 && X_SECOND < PANEL_X[1] - 13, 'the two pictures and the names between them do not touch');
});

test('by remainder nine squares slide to another column and turn red, and a small square says where each one was', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(squaresOf(end, 0), BY_REMAINDER_MORE.map((replica, index) => [index, placeOf(replica), replica === BY_REMAINDER[index] ? INK : RED]));
  assert.deepEqual(wasOf(end, 0), BY_REMAINDER.flatMap((replica, index) => (replica === BY_REMAINDER_MORE[index] ? [] : [[index, placeOf(replica), DIM]])));
  assert.deepEqual([squaresOf(end, 0).filter(([, , color]) => color === RED).length, squaresOf(end, 0).filter(([, column]) => column === 4).map(([row]) => PROMPTS[row]), wasOf(end, 0).length], [9, ['faq-bot', 'pager-notes', 'alt-text'], 9],
    'three of the nine go to the new replica, and six to a replica that was there all along');
  assert.ok(end.written.some((entry) => entry.text === '9 of 12 prompts move' && near(entry.x, PANEL_X[0] - 16) && entry.color === RED));
  // Halfway, a square that moves stands between its two columns.
  const moment = beatOf('remainder').start + 0.6 + 1.2;
  const sliding = squaresOf(drawn(moment), 0);
  assert.ok(near(scene(moment).slide[0], 0.5));
  sliding.forEach(([row, column, color]) => {
    const [from, to] = [placeOf(BY_REMAINDER[row]), placeOf(BY_REMAINDER_MORE[row])];
    assert.ok(near(column, (from + to) / 2) && color === (from === to ? INK : RED), `${PROMPTS[row]} is halfway from column ${from} to column ${to}`);
  });
});

test('by highest hash two squares slide, and both to the column of the new replica', () => {
  const end = drawn(timeline.duration);
  assert.deepEqual(squaresOf(end, 1), BY_HIGHEST_MORE.map((replica, index) => [index, placeOf(replica), replica === BY_HIGHEST[index] ? INK : RED]));
  assert.deepEqual([wasOf(end, 1), squaresOf(end, 1).filter(([, , color]) => color === RED).map(([row, column]) => [PROMPTS[row], column])], [[[6, 3, DIM], [9, 2, DIM]], [['meeting-notes', 4], ['code-review', 4]]]);
  assert.deepEqual(squaresOf(end, 1).filter(([, , color]) => color === INK).map(([row, column]) => column), BY_HIGHEST.filter((replica, index) => replica === BY_HIGHEST_MORE[index]).map(placeOf), 'the other ten stand where they stood');
  assert.ok(end.written.some((entry) => entry.text === '2 of 12 prompts move, all to node5' && near(entry.x, PANEL_X[1] - 16) && entry.color === GREEN));
  assert.ok(end.written.some((entry) => entry.text === 'the other 10 keep their replica' && near(entry.x, PANEL_X[1] - 16) && entry.color === DIM));
  // The second picture does not move while the first one does.
  assert.deepEqual(squaresOf(drawn(endOf('remainder')), 1), BY_HIGHEST.map((replica, index) => [index, placeOf(replica), INK]));
});

test('the steps come in order: the prompts, the fifth replica, the moves by remainder, and then the moves by highest hash', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.added > 0) assert.ok(near(now.rows, 12), where);
    if (now.slide[0] > 0) assert.equal(now.added, 1, where);
    if (now.counts[0] > 0) assert.equal(now.slide[0], 1, where);
    if (now.slide[1] > 0) assert.equal(now.counts[0], 1, where);
    if (now.counts[1] > 0) assert.equal(now.slide[1], 1, where);
    if (now.stay > 0) assert.equal(now.counts[1], 1, where);
    if (now.shippedLine > 0) assert.equal(now.stay, 1, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  const coming = drawn(beatOf('before').start + 0.4 + 1.3);
  assert.deepEqual([squaresOf(coming, 0).map(([row]) => row), squaresOf(coming, 1).map(([row]) => row)], [[0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5]], 'the prompts come in one by one, in both pictures');
  const counted = drawn(endOf('remainder'));
  assert.deepEqual([counted.written.some((entry) => entry.text === '9 of 12 prompts move'), counted.written.some((entry) => entry.text.startsWith('2 of 12')), counted.written.filter((entry) => entry.y > 376 && entry.y < 430).length], [true, false, 0]);
  const stayed = drawn(endOf('highest'));
  assert.deepEqual([stayed.written.some((entry) => entry.text.startsWith('2 of 12')), stayed.written.some((entry) => entry.text.startsWith('the other'))], [true, false]);
});

test('the final scene holds both pictures and the three lines, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.rows, end.added, end.slide, end.counts, end.stay, end.shippedLine, end.ruleLine, end.practiceLine], [12, 1, [1, 1], [1, 1], 1, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.rows, now.added, ...now.slide, ...now.counts, now.stay, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['twelve prompts on four replicas, and then a fifth replica: which prompts go elsewhere', 'a row is a prompt and a column is a replica; a square stands in the column of the replica that the prompt goes to',
    'by remainder, as shipped', 'by highest hash', 'as shipped, by remainder: 9 of 12 prompts go to a replica that has not worked on them', 'by highest hash: 2 of 12 prompts move, every one of them to node5',
    'practice: with node3 down, its prompts go to their next choice; the fullest replica has 4 prompts, and not 6', 'the replica of a prompt', 'a prompt that has moved to another replica', 'where it was']) assert.ok(texts.includes(text), text);
  assert.deepEqual([texts.filter((text) => text === 'node1').length, texts.filter((text) => text === 'node5').length, texts.filter((text) => text === 'triage').length], [2, 2, 2], 'two pictures, each with its columns and its names');
  assert.deepEqual(written.filter((entry) => entry.text === 'by remainder, as shipped' || entry.text === 'by highest hash').map((entry) => [entry.color, entry.x]), [[RED, PANEL_X[0] - 16], [GREEN, PANEL_X[1] - 16]]);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x]), [[RED, X_NAME], [GREEN, X_NAME], [AMBER, X_NAME]]);
  assert.deepEqual(JSON.stringify(drawn(timeline.duration).written), JSON.stringify(drawn(timeline.duration + 60).written), 'the still picture is the frame the animation rests on');
});
