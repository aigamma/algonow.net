// The lesson animation must replay the real choices: its trace is compared
// with the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import { near as within, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, parts, laterParts, newest, newestAsText, newestInForce, W, H, PANEL_Y, CELL_H, STORE_X, STORE_STEP, SHIPPED_X, NEWEST_X, FORCE_X, ROW_Y, ROW_STEP, CHIP_W, CHIP_H, DROP, PANELS } from '../scenarios/newest-version-of-each-document/visuals/newestVersionModel.js';

const read = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const data = read('../scenarios/newest-version-of-each-document/python/fixtures/documents.json');
const expected = read('../scenarios/newest-version-of-each-document/python/fixtures/expected-trace.json');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const versions = (best) => Object.fromEntries([...best].map(([doc, entry]) => [doc, entry.version]));
// The order of versions found another way: every part padded with zeros, and the texts compared.
const padded = (version) => version.split('.').map((piece) => piece.padStart(12, '0')).join('.');
const NEWEST = { refunds: '1.10', shipping: '2.1', privacy: '10', warranty: '1.2.1', 'gift-cards': '1.0' };
const SHIPPED = { refunds: '1.9', shipping: '2.1', privacy: '9', warranty: '1.2.1', 'gift-cards': '1.0' };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([parts('1.10'), parts('10'), parts('1.2.1'), parts('007')], [[1, 10], [10], [1, 2, 1], [7]]);
  for (const bad of ['1.x', '', 'v2', '1..2', '1.2.', ' 1.2', '1.-2', '+1.2']) assert.throws(() => parts(bad), /is not whole numbers with dots between them/, bad);
  const all = ['1.10', '1.9', '1.8', '2.0', '1.2.1', '1.2', '9', '10', '2', '1.0', '1'];
  for (const first of all) {
    for (const second of all) assert.equal(laterParts(parts(first), parts(second)), padded(first) > padded(second), `${first} against ${second}`);
  }
  assert.ok('1.9' > '1.10' && !laterParts(parts('1.9'), parts('1.10')), 'text says one thing and the numbers another');
  assert.deepEqual(versions(newest(data.docs)), NEWEST);
  assert.deepEqual(versions(newestAsText(data.docs)), SHIPPED);
  assert.deepEqual(versions(newest([...data.docs].reverse())), NEWEST, 'the order of the store does not matter');
  const first = { doc: 'terms', version: '2.0', text: 'first' };
  assert.equal(newest([first, { doc: 'terms', version: '2.0', text: 'second' }]).get('terms'), first, 'of two entries with the same version the first is kept');
  assert.throws(() => newest([{ doc: 'terms', version: 'v2', text: '' }]), /version 'v2'/, 'a bad version stops the job even when it is the only one');
  const dates = new Map(data.from.map((entry) => [`${entry.doc} ${entry.version}`, entry.date]));
  assert.deepEqual(versions(newestInForce(data.docs, dates, data.today)), { refunds: '1.9', shipping: '2.1', privacy: '10', warranty: '1.2' });
  assert.deepEqual(versions(newestInForce(data.docs, dates, '2099-12-31')), NEWEST);
  assert.equal(newestInForce(data.docs, dates, '2024-01-01').size, 0);
  assert.equal(data.docs.length, 10, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'text', 'numbers', 'shipped', 'newest', 'answers', 'practice']);
});

test('captions state the measured results, in the versions and sentences the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['10 versions of 5 documents are in the store',
    'The first 2 are the same, and then 9 is compared with 1. The character 9 comes later, so as text 1.9 is the later version',
    'Then 9 is compared with 10, and as numbers 1.10 is the later version',
    'As shipped, 2 of 5 documents are in the index with an old version: refunds and privacy',
    'every document gets its newest version: 1.10, 2.1, 10, 1.2.1, and 1.0',
    'From the old version: Refunds within 30 days. From the newest: Refunds within 14 days.',
    'On 2026-12-25, 3 documents have a version that is not in force yet: refunds, warranty, and gift-cards']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  const output = fs.readFileSync(new URL('../scenarios/newest-version-of-each-document/python/fixtures/expected-output.txt', import.meta.url), 'utf8');
  for (const printed of ['refunds     1.9         1.10   <- an old version is in the index', 'privacy     9           10   <- an old version is in the index',
    'as shipped, 2 of 5 documents are in the index with an old version', 'as text, "1.9" > "1.10" is True; as numbers, (1, 9) > (1, 10) is False',
    'refunds, as shipped: Refunds within 30 days.', 'refunds, newest:     Refunds within 14 days.']) assert.ok(output.includes(printed), printed);
  const practice = fs.readFileSync(new URL('../scenarios/newest-version-of-each-document/python/fixtures/expected-practice-output.txt', import.meta.url), 'utf8');
  for (const printed of ['refunds     1.10    1.9', 'gift-cards  1.0     none: it starts on 2027-02-01', 'refunds, in force: Refunds within 30 days.']) assert.ok(practice.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('a comparison goes pair by pair and concludes after the pair that differs', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const at = scene(t);
    for (const panel of [at.text, at.numbers]) {
      panel.pairs.forEach((pair, index) => {
        assert.ok(pair.sign <= pair.shown, `a pair is shown before it is judged at ${t.toFixed(2)}`);
        if (index > 0 && pair.shown > 0) assert.equal(panel.pairs[index - 1].sign, 1, `one pair after the other at ${t.toFixed(2)}`);
      });
      if (panel.concluded > 0) assert.ok(panel.pairs.every((pair) => pair.sign === 1), `the conclusion waits for the last pair at ${t.toFixed(2)}`);
    }
    if (at.numbers.pairs[0].shown > 0) assert.equal(at.text.concluded, 1, 'the text is compared before the numbers');
    if (at.documents.some((entry) => entry.shippedShown > 0)) assert.equal(at.numbers.concluded, 1);
    if (at.documents.some((entry) => entry.newestShown > 0)) assert.ok(at.documents.every((entry) => entry.shippedShown === 1) && at.old.alpha === 1);
    if (at.answers.shippedShown > 0) assert.ok(at.documents.every((entry) => entry.newestShown === 1));
    if (at.answers.newestShown > 0) assert.equal(at.answers.shippedShown, 1);
    if (at.documents.some((entry) => entry.inForceShown > 0)) assert.equal(at.answers.newestShown, 1);
  }
  const end = scene(timeline.duration);
  assert.deepEqual(end.text.pairs.map((pair) => [pair.first, pair.second, pair.same]), [['1', '1', true], ['.', '.', true], ['9', '1', false]]);
  assert.deepEqual(end.numbers.pairs.map((pair) => [pair.first, pair.second, pair.same]), [[1, 1, true], [9, 10, false]]);
  assert.deepEqual([end.text.rest, end.numbers.rest], [[[], ['0']], [[], []]], 'the 0 of 1.10 is never looked at as text, and as numbers nothing is left over');
  for (const panel of [end.text, end.numbers]) assert.equal(panel.pairs.filter((pair) => !pair.same).length, 1, 'exactly one pair decides');
});

test('the choices drawn for every document are the choices of the functions', () => {
  const end = scene(timeline.duration);
  assert.deepEqual(end.documents.map((entry) => [entry.doc, entry.shipped, entry.newest, entry.inForce, entry.old]), [
    ['refunds', '1.9', '1.10', '1.9', true], ['shipping', '2.1', '2.1', '2.1', false], ['privacy', '9', '10', '10', true],
    ['warranty', '1.2.1', '1.2.1', '1.2', false], ['gift-cards', '1.0', '1.0', null, false]]);
  for (const entry of end.documents) {
    const stored = end.entries.filter((version) => version.doc === entry.doc).map((version) => version.version);
    assert.ok(stored.includes(entry.shipped) && stored.includes(entry.newest), 'a choice is one of the versions in the store');
    assert.ok(stored.every((version) => !laterParts(parts(version), parts(entry.newest))), `nothing in the store is later than ${entry.newest}`);
    assert.equal(entry.old, entry.shipped !== entry.newest);
    assert.equal([...stored].sort().at(-1), entry.shipped, 'what shipped is the last version in the order of text');
  }
  assert.deepEqual(end.entries.map((entry) => entry.parts), [[1, 8], [1, 9], [1, 10], [2, 0], [2, 1], [9], [10], [1, 2], [1, 2, 1], [1, 0]]);
});

test('the final scene holds the store, both comparisons, the three columns, and the two answers', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.ok(end.entries.every((entry) => entry.shown === 1) && end.entries.length === 10);
  assert.ok(end.documents.every((entry) => entry.named === 1 && entry.shippedShown === 1 && entry.newestShown === 1 && entry.inForceShown === 1));
  assert.deepEqual([end.text.concluded, end.numbers.concluded], [1, 1]);
  assert.deepEqual(end.old, { names: ['refunds', 'privacy'], total: 5, alpha: 1 });
  assert.deepEqual(end.answers, { shipped: 'Refunds within 30 days.', newest: 'Refunds within 14 days.', shippedShown: 1, newestShown: 1 });
  assert.deepEqual(end.practice, { today: '2026-12-25', alpha: 1 });
  assert.deepEqual([end.compared.first, end.compared.second, end.compared.firstIsLaterAsText, end.compared.firstIsLaterAsNumbers], ['1.9', '1.10', true, false]);
});

test('every sampled moment is consistent: values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const at = scene(t);
    assert.ok(at.caption.length > 20, `caption at ${t}`);
    assert.deepEqual([at.entries.length, at.documents.length], [10, 5]);
    const values = [...at.entries.map((entry) => entry.shown), ...[at.text, at.numbers].flatMap((panel) => [...panel.pairs.flatMap((pair) => [pair.shown, pair.sign]), panel.concluded]),
      ...at.documents.flatMap((entry) => [entry.named, entry.shippedShown, entry.newestShown, entry.inForceShown]), at.old.alpha, at.answers.shippedShown, at.answers.newestShown, at.practice.alpha];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  assert.ok(scene(0).entries.every((entry) => entry.shown === 0));
});

test('drawScene writes both conclusions and every choice, and runs against a bare 2D context at sampled moments', () => {
  const calls = new Set();
  const written = [];
  const ctx = new Proxy({}, {
    get: (target, key) => (key === 'canvas' ? { width: W, height: H } : (...args) => { calls.add(String(key)); if (key === 'fillText') written.push(String(args[0])); return undefined; }),
    set: () => true,
  });
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  for (const text of ['so 1.9 is later', 'so 1.10 is later', 'same', 'later', 'earlier', 'none yet', 'Refunds within 30 days.', 'Refunds within 14 days.', 'in force on 2026-12-25',
    'as shipped, 2 of 5 documents are in the index with an old version']) assert.ok(written.includes(text), text);
  assert.equal(written.filter((text) => text === 'same').length, 3, 'two pairs of characters and one pair of numbers are the same');
  assert.equal(written.filter((text) => text === '1.10').length, 4, '1.10 is written beside both comparisons, in the store, and as the newest');
  // Before the comparison of the numbers has begun, its conclusion is not on the picture.
  written.length = 0;
  drawScene(ctx, scene(beatOf('text').start + beatOf('text').duration - 0.01));
  assert.ok(written.includes('so 1.9 is later') && !written.includes('so 1.10 is later'));
});

// ---------------------------------------------------------------- the motion
// The versions drop into their places in the store; in each comparison a bracket walks from pair to pair and stays
// on the pair that decides; and the version each rule picks is copied out of the store and travels along its row
// into its column.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const END = scene(timeline.duration);
const INK = '#e9edf6', DIM = '#9aa5bd', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', TINT = '#b78cff';
const slotOf = (doc, version) => STORE_X + END.entries.filter((entry) => entry.doc === doc).findIndex((entry) => entry.version === version) * STORE_STEP;

test('the versions drop into their places in the store', () => {
  let dropping = 0;
  for (const t of momentsOf(timeline, 'intro')) {
    for (const entry of drawnAt(t).strokes.filter((item) => item.color === DIM && item.w === CHIP_W - 1)) {
      const row = END.documents.findIndex((doc, index) => entry.y - 0.5 <= ROW_Y + index * ROW_STEP + 1e-9 && entry.y - 0.5 >= ROW_Y + index * ROW_STEP - DROP - 1e-9);
      assert.ok(row >= 0, `a version is on its way into a row, never past it (${t})`);
      if (entry.y - 0.5 < ROW_Y + row * ROW_STEP - 0.5) dropping += 1;
    }
  }
  assert.ok(dropping > 5, 'the versions are seen dropping in');
});

test('in each comparison a bracket walks from pair to pair and stays on the pair that decides', () => {
  for (const [kind, panel, decides] of [['text', PANELS.text, 2], ['numbers', PANELS.numbers, 1]]) {
    const pitch = panel.cell + 6;
    const brackets = (t) => drawnAt(t).strokes.filter((entry) => entry.color === INK && entry.h === 2 * CELL_H + 13 && entry.x > panel.x - 10 && entry.x < panel.x + 4 * pitch);
    let between = 0;
    for (const t of momentsOf(timeline, kind)) {
      for (const entry of brackets(t)) {
        const place = (entry.x + 3.5 - panel.x) / pitch;
        assert.ok(place >= -1e-9 && place <= decides + 1e-9, `${kind}: the bracket keeps to the pairs that are looked at (${t})`);
        if (Math.abs(place - Math.round(place)) > 0.05) between += 1;
      }
    }
    assert.ok(between > 2, `${kind}: the bracket is seen walking`);
    assert.deepEqual(brackets(timeline.duration).map((entry) => micro(entry.x)), [micro(panel.x + decides * pitch - 3.5)], `${kind}: it stays on the pair that decides`);
  }
  assert.deepEqual([END.text.pairs.findIndex((pair) => !pair.same), END.numbers.pairs.findIndex((pair) => !pair.same)], [2, 1]);
});

test('the version each rule picks is copied out of the store and travels along its row into its column', () => {
  for (const [kind, key, column, colors] of [['shipped', 'shipped', SHIPPED_X, [AMBER, RED]], ['newest', 'newest', NEWEST_X, [GREEN]], ['practice', 'inForce', FORCE_X, [TINT]]]) {
    let flying = 0;
    for (const t of momentsOf(timeline, kind)) {
      const drawn = drawnAt(t);
      const chips = [...drawn.rects.filter((rect) => colors.includes(rect.color) && rect.w === CHIP_W && rect.h === CHIP_H).map((rect) => [rect.x, rect.y]),
        ...drawn.strokes.filter((entry) => colors.includes(entry.color) && entry.w === CHIP_W - 1 && entry.h === CHIP_H - 1).map((entry) => [entry.x - 0.5, entry.y - 0.5])];
      for (const [x, y] of chips) {
        if (y > 400) continue;                                  // the key
        const row = Math.round((y - ROW_Y) / ROW_STEP);
        const entry = END.documents[row];
        assert.ok(entry && within(y, ROW_Y + row * ROW_STEP), `${kind}: a chip keeps to its row (${t})`);
        const from = slotOf(entry.doc, entry[key]);
        assert.ok(x >= from - 1e-9 && x <= column + 1e-9, `${kind}: ${entry.doc} travels from its version in the store to the column (${t})`);
        if (x < column - 1) flying += 1;
      }
    }
    assert.ok(flying > 5, `${kind}: the picked versions are seen travelling`);
  }
  const end = drawnAt(timeline.duration);
  const at = (x) => end.rects.filter((rect) => rect.x === x && rect.w === CHIP_W && rect.h === CHIP_H).length + end.strokes.filter((entry) => entry.x === x + 0.5 && entry.w === CHIP_W - 1).length;
  assert.deepEqual([at(SHIPPED_X), at(NEWEST_X), at(FORCE_X)], [5, 5, 4], 'every document has its version in the two columns, and four have one in force');
});
