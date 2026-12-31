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

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further stores (alternate-inputs.json): an airline's policies, twelve versions
// of five documents on 2027-03-01, and a bank's terms, ten versions of four documents on 2027-01-15. Their traces
// (alternate-traces.json) are what the Python suite derives from the real functions. The tests below hold each to what
// the lesson's own store is held to, against what is found here apart from the model: the order of the versions with
// every part padded with zeros, the dates read as days of the calendar, and the captions, the texts and the boxes of
// the figure written from those.
import { createHash } from 'node:crypto';
import { PREFIX, LEFT, TEXT_X, NUMBERS_X, FLY } from '../scenarios/newest-version-of-each-document/visuals/newestVersionModel.js';
import { near } from './helpers/lesson-motion.mjs';

const ALTERNATES = read('../scenarios/newest-version-of-each-document/python/fixtures/alternate-inputs.json');
const ALTERNATE_TRACES = read('../scenarios/newest-version-of-each-document/python/fixtures/alternate-traces.json');
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's documents");
const FURTHER_LABELS = ["an airline's policies", "a bank's terms"];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const rising = (values, what) => values.forEach((value, step) => step === 0 || assert.ok(value >= values[step - 1] - 1e-9, `${what} only goes one way`));
const distinct = (values) => new Set(values.map((value) => value.toFixed(2))).size;
const momentsIn = (beat) => { const out = []; for (let t = beat.start; t < beat.start + beat.duration - 1e-6; t += 0.02) out.push(t); return out; };
// Every frame of a step, every 0.02 s, drawn once for each input.
const framesIn = (() => {
  const kept = new Map();
  return (replay, kind) => {
    const key = `${replay.label}\n${kind}`;
    if (!kept.has(key)) kept.set(key, momentsIn(beatIn(replay, kind)).map((t) => [t, drawnFor(replay, t)]));
    return kept.get(key);
  };
})();
const firstOf = (frames, seen) => frames.find(([, drawn]) => seen(drawn))?.[0];
// A text comes into place from `offset` px away along `axis` (above when negative), only toward it.
const settlesOn = (frames, match, what, rest, offset, axis = 'y') => {
  const at = frames.map(([, drawn]) => drawn.texts.find((each) => match(each) && each.alpha > 0)).filter(Boolean).map((item) => item[axis]);
  rising(at.map((value) => (offset < 0 ? value : -value)), what);
  assert.ok(distinct(at) >= 4 && near(at[0], rest + offset, 1) && near(at[at.length - 1], rest), `${what} comes ${Math.abs(offset)} px into place`);
};
const rowY = (row) => ROW_Y + row * ROW_STEP;
const BG = '#0d1119', CELL = '#151c2b', LINE = '#232c40';
const numbersOf = (version) => version.split('.').map(Number);

// What a store comes to, found here apart from the model: the newest version of each document is the one whose parts
// padded with zeros make the largest text, the first of two such; what shipped is the largest as plain text; the
// version in force is the newest of those whose date, read as a day of the calendar, is not after today; the
// documents that shipped with an old version are those where the two differ; and the first of them is compared,
// character by character and part by part, up to the first pair that differs.
const dayOf = (text) => Date.UTC(Number(text.slice(0, 4)), Number(text.slice(5, 7)) - 1, Number(text.slice(8, 10)));
const largest = (entries, key) => entries.reduce((best, entry) => (best === null || key(entry) > key(best) ? entry : best), null);
const untilTheyDiffer = (left, right) => {
  const out = [];
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    out.push([left[index] ?? null, right[index] ?? null]);
    if (out.at(-1)[0] !== out.at(-1)[1]) break;
  }
  return out;
};
const studyOf = (input) => {
  const names = [...new Set(input.docs.map((entry) => entry.doc))];
  const today = dayOf(input.today);
  const from = new Map(input.from.map((entry) => [`${entry.doc}\n${entry.version}`, dayOf(entry.date)]));
  const rows = names.map((doc) => {
    const mine = input.docs.filter((entry) => entry.doc === doc);
    return { doc, mine, best: largest(mine, (entry) => padded(entry.version)), shipped: largest(mine, (entry) => entry.version),
      live: largest(mine.filter((entry) => from.get(`${doc}\n${entry.version}`) <= today), (entry) => padded(entry.version)) };
  });
  const old = rows.filter((row) => row.shipped.version !== row.best.version);
  return { rows, old, subject: old[0], waiting: rows.filter((row) => row.live === null || row.live.version !== row.best.version) };
};
// The trace a store gives, written here from what it comes to.
const expectedOf = (input) => {
  const { rows, old, subject } = studyOf(input);
  const first = subject.shipped.version;
  const second = subject.best.version;
  return { entries: input.docs.map((entry) => ({ doc: entry.doc, version: entry.version, parts: numbersOf(entry.version) })),
    documents: rows.map((row) => ({ doc: row.doc, shipped: row.shipped.version, newest: row.best.version, inForce: row.live === null ? null : row.live.version })),
    old: old.map((row) => row.doc),
    compared: { first, second, characters: untilTheyDiffer([...first], [...second]), numbers: untilTheyDiffer(numbersOf(first), numbersOf(second)),
      firstIsLaterAsText: first > second, firstIsLaterAsNumbers: padded(first) > padded(second) },
    answers: { shipped: subject.shipped.text, newest: subject.best.text },
    today: input.today };
};
// What the captions claim of a store, held to what it comes to: two or more documents shipped with an old version,
// and two or more wait for their newest; the two versions of the one compared are the same in their first two
// characters, and the third of the version that shipped is the later; as numbers the newest is the later; and its two
// texts are two different answers.
const claimsHold = (input, label) => {
  const { old, subject, waiting } = studyOf(input);
  assert.ok(old.length >= 2 && waiting.length >= 2, `${label}: ${old.length} documents with an old version, and ${waiting.length} waiting`);
  const [first, second] = [subject.shipped.version, subject.best.version];
  assert.ok(first.slice(0, 2) === second.slice(0, 2) && first[2] > second[2], `${label}: ${first} and ${second} differ first at their third character, and ${first} has the later`);
  assert.ok(padded(second) > padded(first), `${label}: as numbers ${second} is the later`);
  assert.notEqual(subject.shipped.text, subject.best.text, `${label}: two different answers`);
};
// The seven captions, written here from what the store comes to.
const captionsFor = (input) => {
  const s = expectedOf(input);
  const { waiting } = studyOf(input);
  const listed = (items) => (items.length > 2 ? `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}` : items.join(' and '));
  const [x, y] = s.compared.characters[2];
  const [a, b] = s.compared.numbers.at(-1);
  return [
    `${input.docs.length} versions of ${s.documents.length} documents are in the store. The index should hold one version of each document: the newest.`,
    `What shipped compares versions as text, one character after another. The first 2 are the same, and then ${x} is compared with ${y}. The character ${x} comes later, so as text ${s.compared.first} is the later version.`,
    `The worked example splits a version at its dots and makes whole numbers of the parts. Then ${a} is compared with ${b}, and as numbers ${s.compared.second} is the later version.`,
    `As shipped, ${s.old.length} of ${s.documents.length} documents are in the index with an old version: ${listed(s.old)}.`,
    `Compared as numbers, every document gets its newest version: ${listed(s.documents.map((entry) => entry.newest))}.`,
    `For a customer that is the difference between two answers. From the old version: ${s.answers.shipped} From the newest: ${s.answers.newest}`,
    `Practice variation: a version counts only from the day it is in force. On ${input.today}, ${waiting.length} documents have a version that is not in force yet: ${listed(waiting.map((row) => row.doc))}.`,
  ];
};
// The two comparisons as the figure lays them out: for each, its place, its cells, its colour, its pairs, and every
// character or part of the two versions.
const panelsOf = (input) => {
  const { compared } = expectedOf(input);
  return [{ kind: 'text', x: TEXT_X, cell: PANELS.text.cell, color: RED, title: ['as text, character by character', AMBER], pairs: compared.characters,
    whole: [[...compared.first], [...compared.second]], conclusion: `so ${compared.first} is later` },
  { kind: 'numbers', x: NUMBERS_X, cell: PANELS.numbers.cell, color: GREEN, title: ['as numbers, part by part', GREEN], pairs: compared.numbers,
    whole: [numbersOf(compared.first), numbersOf(compared.second)], conclusion: `so ${compared.second} is later` }];
};
const pitchOf = (panel) => panel.cell + 6;
const restOf = (panel) => panel.whole.map((values) => values.slice(panel.pairs.length));
const conclusionX = (panel) => panel.x + (panel.pairs.length + Math.max(...restOf(panel).map((values) => values.length))) * pitchOf(panel) + 14;
// Every text of the finished picture, written here from what the store comes to: what it says, where it stands, its
// colour, and how solid it is (what a comparison never looked at is drawn at half).
const finishedTextsFor = (input) => {
  const s = expectedOf(input);
  const out = [['a version is numbers with dots between them, and not a text', LEFT, 30, INK, 1]];
  for (const panel of panelsOf(input)) {
    const pitch = pitchOf(panel);
    out.push([panel.title[0], panel.x - 50, 62, panel.title[1], 1]);
    panel.pairs.forEach(([a, b], index) => {
      [a, b].forEach((value, row) => value !== null && out.push([String(value), panel.x + index * pitch + panel.cell / 2, PANEL_Y + row * (CELL_H + 6) + 15, INK, 1]));
      out.push([a === b ? 'same' : (a > b ? 'later' : 'earlier'), panel.x + index * pitch + panel.cell / 2, PANEL_Y + 2 * CELL_H + 22, a === b ? DIM : panel.color, 1]);
    });
    restOf(panel).forEach((values, row) => values.forEach((value, index) => out.push([String(value), panel.x + (panel.pairs.length + index) * pitch + panel.cell / 2,
      PANEL_Y + row * (CELL_H + 6) + 15, DIM, 0.5])));
    out.push([panel.conclusion, conclusionX(panel), PANEL_Y + CELL_H + 7, panel.color, 1]);
    [s.compared.first, s.compared.second].forEach((name, row) => out.push([name, panel.x - 12, PANEL_Y + row * (CELL_H + 6) + 15, INK, 1]));
  }
  out.push(['document', LEFT, 186, DIM, 1], ['versions in the store', STORE_X, 186, DIM, 1], ['as shipped', SHIPPED_X, 186, AMBER, 1], ['newest', NEWEST_X, 186, GREEN, 1],
    [`in force on ${input.today}`, FORCE_X, 186, TINT, 1]);
  s.documents.forEach((entry, row) => {
    const y = rowY(row) + 13;
    out.push([entry.doc, LEFT, y, INK, 1]);
    input.docs.filter((version) => version.doc === entry.doc).forEach((version, index) => out.push([version.version, STORE_X + index * STORE_STEP + CHIP_W / 2, y, DIM, 1]));
    out.push([entry.shipped, SHIPPED_X + CHIP_W / 2, y, BG, 1], [entry.newest, NEWEST_X + CHIP_W / 2, y, BG, 1]);
    out.push(entry.inForce === null ? ['none yet', FORCE_X, y, TINT, 1] : [entry.inForce, FORCE_X + CHIP_W / 2, y, entry.inForce === entry.newest ? TINT : BG, 1]);
  });
  out.push([`as shipped, ${s.old.length} of ${s.documents.length} documents are in the index with an old version`, LEFT, 346, AMBER, 1],
    [`${s.old[0]}, as shipped:`, LEFT, 368, RED, 1], [s.answers.shipped, 180, 368, RED, 1], [`${s.old[0]}, newest:`, LEFT, 386, GREEN, 1], [s.answers.newest, 180, 386, GREEN, 1],
    ['practice: a version counts only from the day it is in force, so the newest is not always the one to use', LEFT, 412, AMBER, 1],
    ['as shipped', LEFT + 32, 459, DIM, 1], ['an old version', 182, 459, DIM, 1], ['the newest', 332, 459, DIM, 1], ['in force, where that is not the newest', 456, 459, DIM, 1]);
  return out;
};
const byText = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byText);
  const want = [...wanted].sort(byText);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colours, how solid`);
  got.forEach(([text, x, y], index) => assert.ok(near(x, want[index][1], 1e-6) && near(y, want[index][2], 1e-6), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
// The boxes of the finished picture, in the order they are drawn: the background; for each comparison the cells of
// its pairs; for each row the versions that shipped, the newest, and the one in force where that is not the newest;
// and the key. Then the outlines: for each comparison the bracket on the pair that decides, the edge of each cell, and
// the pale cells of what was never looked at; for each row its versions in the store, and the one in force where that
// is the newest.
const sameShapes = (drawn, input, what) => {
  const s = expectedOf(input);
  const rects = [[0, 0, W, H, BG, 1]];
  const strokes = [];
  for (const panel of panelsOf(input)) {
    const pitch = pitchOf(panel);
    strokes.push([panel.x + (panel.pairs.length - 1) * pitch - 3.5, PANEL_Y - 3.5, panel.cell + 7, 2 * CELL_H + 13, INK, 1]);
    panel.pairs.forEach(([a, b], index) => [0, 1].forEach((row) => {
      rects.push([panel.x + index * pitch, PANEL_Y + row * (CELL_H + 6), panel.cell, CELL_H, CELL, 1]);
      strokes.push([panel.x + index * pitch + 0.5, PANEL_Y + row * (CELL_H + 6) + 0.5, panel.cell - 1, CELL_H - 1, a === b ? LINE : panel.color, 1]);
    }));
    restOf(panel).forEach((values, row) => values.forEach((value, index) => strokes.push([panel.x + (panel.pairs.length + index) * pitch + 0.5, PANEL_Y + row * (CELL_H + 6) + 0.5,
      panel.cell - 1, CELL_H - 1, DIM, 0.5])));
  }
  s.documents.forEach((entry, row) => {
    const y = rowY(row);
    input.docs.filter((version) => version.doc === entry.doc).forEach((version, index) => strokes.push([STORE_X + index * STORE_STEP + 0.5, y + 0.5, CHIP_W - 1, CHIP_H - 1, DIM, 1]));
    rects.push([SHIPPED_X, y, CHIP_W, CHIP_H, s.old.includes(entry.doc) ? RED : AMBER, 1], [NEWEST_X, y, CHIP_W, CHIP_H, GREEN, 1]);
    if (entry.inForce !== null && entry.inForce !== entry.newest) rects.push([FORCE_X, y, CHIP_W, CHIP_H, TINT, 1]);
    if (entry.inForce !== null && entry.inForce === entry.newest) strokes.push([FORCE_X + 0.5, y + 0.5, CHIP_W - 1, CHIP_H - 1, TINT, 1]);
  });
  rects.push([LEFT, 448, 24, 14, AMBER, 1], [150, 448, 24, 14, RED, 1], [300, 448, 24, 14, GREEN, 1], [424, 448, 24, 14, TINT, 1]);
  for (const [kind, got, want] of [['boxes', drawn.rects, rects], ['outlines', drawn.strokes, strokes]]) {
    assert.deepEqual(got.map((item) => [item.color, item.alpha]), want.map((item) => [item[4], item[5]]), `${what}: the ${kind}, in order, their colours, how solid`);
    got.forEach((item, index) => assert.ok(['x', 'y', 'w', 'h'].every((key, place) => near(item[key], want[index][place], 1e-6)), `${what}: ${kind} ${index} stands at ${want[index].slice(0, 4).join(', ')}`));
  }
  assert.equal(drawn.paths.length, 0, `${what}: no path is drawn`);
};
const sizeOf = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const textBox = (item) => {
  const across = item.text.length * 0.6 * sizeOf(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, x: item.x, y: item.y, left, right: left + across, top: item.y - 0.78 * sizeOf(item.font), bottom: item.y + 0.22 * sizeOf(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the end of each step every text that is shown keeps on the canvas, and no two touch; each name of a document
// ends at least 10 px before the store; each label of an answer ends at least 10 px before its answer; and what a
// comparison concludes ends at least 10 px before the names of the next.
const keepsApart = (replay, what) => {
  for (const beat of replay.timeline.beats) {
    const drawn = drawnFor(replay, beat.start + beat.duration - 1e-6);
    const still = drawn.texts.filter((item) => item.alpha > 0).map(textBox);
    for (const box of still) assert.ok(onCanvas(box), `${what}, end of ${beat.kind}: "${box.text}" on the canvas`);
    still.forEach((one, index) => still.slice(index + 1).forEach((other) => assert.ok(clear(one, other), `${what}, end of ${beat.kind}: "${one.text}" and "${other.text}" do not touch`)));
    for (const box of still.filter((each) => each.x === LEFT && each.y > ROW_Y && each.y < 346)) assert.ok(box.right <= STORE_X - 10 + 1e-9, `${what}: the name ${box.text} ends 10 px before the store`);
    for (const box of still.filter((each) => each.x === LEFT && (each.y === 368 || each.y === 386))) assert.ok(box.right <= 180 - 10 + 1e-9, `${what}: "${box.text}" ends 10 px before its answer`);
    const said = still.find((each) => each.text.startsWith('so ') && each.x < NUMBERS_X);
    const names = still.filter((each) => each.x === NUMBERS_X - 12);
    if (said && names.length) assert.ok(said.right <= Math.min(...names.map((each) => each.left)) - 10 + 1e-9, `${what}: what the text concludes ends 10 px before the numbers`);
  }
};
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, key) => (key === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, key) ? state[key] : (...args) => { calls.push(`${String(key)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, key, value) => { state[key] = value; calls.push(`${String(key)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};

const PUBLISHED = [
  "10 versions of 5 documents are in the store. The index should hold one version of each document: the newest.",
  "What shipped compares versions as text, one character after another. The first 2 are the same, and then 9 is compared with 1. The character 9 comes later, so as text 1.9 is the later version.",
  "The worked example splits a version at its dots and makes whole numbers of the parts. Then 9 is compared with 10, and as numbers 1.10 is the later version.",
  "As shipped, 2 of 5 documents are in the index with an old version: refunds and privacy.",
  "Compared as numbers, every document gets its newest version: 1.10, 2.1, 10, 1.2.1, and 1.0.",
  "For a customer that is the difference between two answers. From the old version: Refunds within 30 days. From the newest: Refunds within 14 days.",
  "Practice variation: a version counts only from the day it is in force. On 2026-12-25, 3 documents have a version that is not in force yet: refunds, warranty, and gift-cards.",
];
const PUBLISHED_TEXTS = [
  ["a version is numbers with dots between them, and not a text",28,30,"#e9edf6"],
  ["as text, character by character",60,62,"#f0b94b"],
  ["1",123,89,"#e9edf6"],
  ["1",123,117,"#e9edf6"],
  ["same",123,140,"#9aa5bd"],
  [".",155,89,"#e9edf6"],
  [".",155,117,"#e9edf6"],
  ["same",155,140,"#9aa5bd"],
  ["9",187,89,"#e9edf6"],
  ["1",187,117,"#e9edf6"],
  ["later",187,140,"#e2606c"],
  ["0",219,117,"#9aa5bd"],
  ["so 1.9 is later",252,103,"#e2606c"],
  ["1.9",98,89,"#e9edf6"],
  ["1.10",98,117,"#e9edf6"],
  ["as numbers, part by part",470,62,"#62d98a"],
  ["1",540,89,"#e9edf6"],
  ["1",540,117,"#e9edf6"],
  ["same",540,140,"#9aa5bd"],
  ["9",586,89,"#e9edf6"],
  ["10",586,117,"#e9edf6"],
  ["earlier",586,140,"#62d98a"],
  ["so 1.10 is later",626,103,"#62d98a"],
  ["1.9",508,89,"#e9edf6"],
  ["1.10",508,117,"#e9edf6"],
  ["document",28,186,"#9aa5bd"],
  ["versions in the store",140,186,"#9aa5bd"],
  ["as shipped",430,186,"#f0b94b"],
  ["newest",540,186,"#62d98a"],
  ["in force on 2026-12-25",650,186,"#b78cff"],
  ["refunds",28,211,"#e9edf6"],
  ["1.8",168,211,"#9aa5bd"],
  ["1.9",230,211,"#9aa5bd"],
  ["1.10",292,211,"#9aa5bd"],
  ["1.9",458,211,"#0d1119"],
  ["1.10",568,211,"#0d1119"],
  ["1.9",678,211,"#0d1119"],
  ["shipping",28,237,"#e9edf6"],
  ["2.0",168,237,"#9aa5bd"],
  ["2.1",230,237,"#9aa5bd"],
  ["2.1",458,237,"#0d1119"],
  ["2.1",568,237,"#0d1119"],
  ["2.1",678,237,"#b78cff"],
  ["privacy",28,263,"#e9edf6"],
  ["9",168,263,"#9aa5bd"],
  ["10",230,263,"#9aa5bd"],
  ["9",458,263,"#0d1119"],
  ["10",568,263,"#0d1119"],
  ["10",678,263,"#b78cff"],
  ["warranty",28,289,"#e9edf6"],
  ["1.2",168,289,"#9aa5bd"],
  ["1.2.1",230,289,"#9aa5bd"],
  ["1.2.1",458,289,"#0d1119"],
  ["1.2.1",568,289,"#0d1119"],
  ["1.2",678,289,"#0d1119"],
  ["gift-cards",28,315,"#e9edf6"],
  ["1.0",168,315,"#9aa5bd"],
  ["1.0",458,315,"#0d1119"],
  ["1.0",568,315,"#0d1119"],
  ["none yet",650,315,"#b78cff"],
  ["as shipped, 2 of 5 documents are in the index with an old version",28,346,"#f0b94b"],
  ["refunds, as shipped:",28,368,"#e2606c"],
  ["Refunds within 30 days.",180,368,"#e2606c"],
  ["refunds, newest:",28,386,"#62d98a"],
  ["Refunds within 14 days.",180,386,"#62d98a"],
  ["practice: a version counts only from the day it is in force, so the newest is not always the one to use",28,412,"#f0b94b"],
  ["as shipped",60,459,"#9aa5bd"],
  ["an old version",182,459,"#9aa5bd"],
  ["the newest",332,459,"#9aa5bd"],
  ["in force, where that is not the newest",456,459,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '246bd7dd8e15224791b035439fd62eaff923c5eb170863d9632a0fca472dd004';
const FURTHER_CAPTIONS = [
  [
    "12 versions of 5 documents are in the store. The index should hold one version of each document: the newest.",
    "What shipped compares versions as text, one character after another. The first 2 are the same, and then 7 is compared with 1. The character 7 comes later, so as text 4.7 is the later version.",
    "The worked example splits a version at its dots and makes whole numbers of the parts. Then 7 is compared with 12, and as numbers 4.12 is the later version.",
    "As shipped, 3 of 5 documents are in the index with an old version: baggage, changes, and pets.",
    "Compared as numbers, every document gets its newest version: 4.12, 3.10, 12, 2.0, and 4.1.1.",
    "For a customer that is the difference between two answers. From the old version: One bag of 23 kg is included. From the newest: Hand luggage only, and a bag of 20 kg costs 30 euros.",
    "Practice variation: a version counts only from the day it is in force. On 2027-03-01, 2 documents have a version that is not in force yet: baggage and meals.",
  ],
  [
    "10 versions of 4 documents are in the store. The index should hold one version of each document: the newest.",
    "What shipped compares versions as text, one character after another. The first 2 are the same, and then 8 is compared with 1. The character 8 comes later, so as text 5.8.1 is the later version.",
    "The worked example splits a version at its dots and makes whole numbers of the parts. Then 8 is compared with 12, and as numbers 5.12 is the later version.",
    "As shipped, 2 of 4 documents are in the index with an old version: fees and savings.",
    "Compared as numbers, every document gets its newest version: 5.12, 11, 1.1, and 7.2.",
    "For a customer that is the difference between two answers. From the old version: A transfer abroad costs 5 euros, and none within the EU. From the newest: A transfer abroad costs 3 euros.",
    "Practice variation: a version counts only from the day it is in force. On 2027-01-15, 2 documents have a version that is not in force yet: fees and loans.",
  ],
];
test('the further inputs replay what the Python solution traces, and every choice is what their versions and dates come to', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the Python suite's`);
    assert.deepEqual(replay.trace, expectedOf(replay.data), `${replay.label}: the trace is what its versions and dates come to, found here another way`);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another store than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ data: input, trace: built }) => [input.today, built.old.join(' '), built.compared.first, built.compared.second, built.compared.characters[2].join(''),
    built.compared.numbers.at(-1).join(' '), studyOf(input).waiting.map((row) => row.doc).join(' '), built.answers.shipped, built.answers.newest];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The airline: as text 4.7 of baggage is taken for later than 4.12, and baggage, changes and pets shipped with an old
  // version; on 2027-03-01 the baggage in force is 4.10, the seats' 4.1.1 comes into force that day, and meals has
  // none yet. The bank: as text 5.8.1 of fees is taken for later than 5.12, and fees and savings shipped with an old
  // version; on 2027-01-15 fees 5.8.1 and loans 1.0 are in force.
  assert.deepEqual(further().map(({ data: input, trace: built }) => [input.today, built.old, built.compared.first, built.compared.second,
    built.documents.map((entry) => [entry.doc, entry.shipped, entry.newest, entry.inForce]), studyOf(input).waiting.map((row) => row.doc)]), [
    ['2027-03-01', ['baggage', 'changes', 'pets'], '4.7', '4.12',
      [['baggage', '4.7', '4.12', '4.10'], ['changes', '3.8', '3.10', '3.10'], ['pets', '9', '12', '12'], ['meals', '2.0', '2.0', null], ['seats', '4.1.1', '4.1.1', '4.1.1']], ['baggage', 'meals']],
    ['2027-01-15', ['fees', 'savings'], '5.8.1', '5.12',
      [['fees', '5.8.1', '5.12', '5.8.1'], ['savings', '3', '11', '11'], ['loans', '1.1', '1.1', '1.0'], ['cards', '7.2', '7.2', '7.2']], ['fees', 'loans']],
  ]);
  // Each reads as a store does: one date for each version, and the versions of a document come into force in the order
  // of their numbers.
  for (const { data: input, label } of [lessonReplay, ...further()]) {
    assert.deepEqual(input.from.map((entry) => [entry.doc, entry.version]), input.docs.map((entry) => [entry.doc, entry.version]), `${label}: one date for each version, in its order`);
    for (const doc of new Set(input.docs.map((entry) => entry.doc))) {
      const dated = input.from.filter((entry) => entry.doc === doc).sort((a, b) => (padded(a.version) < padded(b.version) ? -1 : 1)).map((entry) => entry.date);
      assert.deepEqual(dated, [...dated].sort(), `${label}: the versions of ${doc} come into force in the order of their numbers`);
    }
  }
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], replay.label);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions are those its store gives`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]));
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers]);
  });
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), captionsFor(data), "the lesson's own captions are those its store gives");
});

test('each further input: the versions drop into their places in the store one after another, and each document is named as its row begins', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const { rows } = studyOf(input);
    const frames = framesIn(replay, 'intro');
    const firsts = input.docs.map((entry) => {
      const row = rows.findIndex((each) => each.doc === entry.doc);
      const x = STORE_X + rows[row].mine.indexOf(entry) * STORE_STEP + CHIP_W / 2;
      const match = (item) => item.text === entry.version && item.color === DIM && near(item.x, x) && item.y >= rowY(row) + 13 - DROP - 1e-9 && item.y <= rowY(row) + 13 + 1e-9;
      settlesOn(frames, match, `${label}: ${entry.doc} ${entry.version}`, rowY(row) + 13, -DROP);
      return firstOf(frames, (drawn) => drawn.texts.some((item) => match(item) && item.alpha > 0));
    });
    rising(firsts, `${label}: the versions come in the order of the store`);
    assert.equal(new Set(firsts.map((t) => t.toFixed(2))).size, firsts.length, `${label}: one after another`);
    const named = rows.map((row, index) => firstOf(frames, (drawn) => drawn.texts.some((item) => item.text === row.doc && item.x === LEFT && near(item.y, rowY(index) + 13) && item.alpha > 0)));
    rising(named, `${label}: the documents are named row by row`);
    assert.equal(new Set(named.map((t) => t.toFixed(2))).size, named.length, `${label}: one after another`);
    rows.forEach((row, index) => assert.ok(named[index] < firsts[input.docs.indexOf(row.mine[0])], `${label}: ${row.doc} is named before its first version drops in`));
    const last = drawnFor(replay, beatIn(replay, 'intro').start + beatIn(replay, 'intro').duration - 1e-6);
    assert.equal(last.strokes.filter((item) => item.color === DIM && item.w === CHIP_W - 1 && item.alpha === 1).length, input.docs.length, `${label}: every version is in place before the step ends`);
  }
});

test('each further input: in each comparison the pairs come one after another, a bracket walks to each as it comes, and what follows the pair that decides is drawn pale', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    for (const panel of panelsOf(input)) {
      const pitch = pitchOf(panel);
      const what = `${label}, ${panel.kind}`;
      const frames = framesIn(replay, panel.kind);
      const brackets = (drawn) => drawn.strokes.filter((item) => item.color === INK && item.h === 2 * CELL_H + 13 && item.x > panel.x - 10 && item.x < panel.x + 6 * pitch && item.alpha > 0);
      const places = frames.map(([, drawn]) => brackets(drawn)).filter((list) => list.length === 1).map(([item]) => (item.x + 3.5 - panel.x) / pitch);
      rising(places, `${what}: the bracket`);
      assert.ok(distinct(places) >= 8, `${what}: the bracket is seen walking`);
      assert.ok(places.every((place) => place >= -1e-9 && place <= panel.pairs.length - 1 + 1e-9), `${what}: it keeps to the pairs that are looked at`);
      panel.pairs.forEach(([a, b], index) => {
        const cellAt = (drawn) => drawn.rects.find((item) => item.color === CELL && near(item.x, panel.x + index * pitch) && near(item.y, PANEL_Y) && item.alpha > 0);
        const shown = firstOf(frames, (drawn) => cellAt(drawn) !== undefined);
        const sign = a === b ? 'same' : (a > b ? 'later' : 'earlier');
        const signed = firstOf(frames, (drawn) => drawn.texts.some((item) => item.text === sign && near(item.x, panel.x + index * pitch + panel.cell / 2) && item.alpha > 0));
        assert.ok(shown !== undefined && signed > shown, `${what}: pair ${index + 1} is shown, then judged ${sign}`);
        const at = brackets(frames.find(([t]) => t === signed)[1]);
        assert.ok(at.length === 1 && near(at[0].x, panel.x + index * pitch - 3.5, 1e-6), `${what}: the bracket is on pair ${index + 1} as it is judged`);
        if (index > 0) {
          const before = firstOf(frames, (drawn) => drawn.texts.some((item) => near(item.x, panel.x + (index - 1) * pitch + panel.cell / 2) && item.y === PANEL_Y + 2 * CELL_H + 22 && item.alpha === 1));
          assert.ok(before <= shown, `${what}: pair ${index + 1} comes once pair ${index} is judged`);
        }
      });
      const concluded = firstOf(frames, (drawn) => drawn.texts.some((item) => item.text === panel.conclusion && item.alpha > 0));
      const lastSign = firstOf(frames, (drawn) => drawn.texts.some((item) => near(item.x, panel.x + (panel.pairs.length - 1) * pitch + panel.cell / 2) && item.y === PANEL_Y + 2 * CELL_H + 22 && item.alpha === 1));
      assert.ok(concluded > lastSign, `${what}: it concludes once the last pair is judged`);
      const pale = frames.map(([, drawn]) => drawn.strokes.filter((item) => item.color === DIM && item.w === panel.cell - 1 && item.alpha > 0));
      const count = restOf(panel).flat().length;
      assert.equal(Math.max(...pale.map((list) => list.length)), count, `${what}: ${count} cells were never looked at`);
      for (const list of pale) for (const item of list) assert.ok(item.alpha <= 0.5 + 1e-9, `${what}: drawn pale`);
      if (count) assert.equal(firstOf(frames, (drawn) => drawn.strokes.some((item) => item.color === DIM && item.w === panel.cell - 1 && item.alpha > 0)), concluded, `${what}: with the conclusion`);
      const end = brackets(drawnFor(replay, beatIn(replay, panel.kind).start + beatIn(replay, panel.kind).duration - 1e-6));
      assert.ok(end.length === 1 && near(end[0].x, panel.x + (panel.pairs.length - 1) * pitch - 3.5, 1e-6), `${what}: the bracket stays on the pair that decides`);
    }
  }
});

test('each further input: the version each rule picks is copied out of the store and travels along its row into its column, row after row', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const s = expectedOf(input);
    const { rows } = studyOf(input);
    for (const [kind, key, column, header] of [['shipped', 'shipped', SHIPPED_X, 'as shipped'], ['newest', 'newest', NEWEST_X, 'newest'], ['practice', 'inForce', FORCE_X, `in force on ${input.today}`]]) {
      const frames = framesIn(replay, kind);
      const landed = [];
      const firsts = s.documents.map((entry, row) => {
        const what = `${label}, ${kind}: ${entry.doc}`;
        const y = rowY(row);
        if (entry[key] === null) {
          const seen = firstOf(frames, (drawn) => drawn.texts.some((item) => item.text === 'none yet' && near(item.y, y + 13) && item.alpha > 0));
          assert.ok(seen !== undefined, `${what} has none yet`);
          landed.push(seen);
          return seen;
        }
        const color = kind === 'shipped' ? (s.old.includes(entry.doc) ? RED : AMBER) : (kind === 'newest' ? GREEN : TINT);
        const filled = kind !== 'practice' || entry.inForce !== entry.newest;
        const chipOf = (drawn) => (filled ? drawn.rects.find((item) => item.color === color && item.w === CHIP_W && item.h === CHIP_H && near(item.y, y) && item.alpha > 0)
          : drawn.strokes.find((item) => item.color === color && item.w === CHIP_W - 1 && near(item.y, y + 0.5) && item.alpha > 0));
        const xs = frames.map(([t, drawn]) => [t, chipOf(drawn)]).filter(([, chip]) => chip).map(([t, chip]) => [t, filled ? chip.x : chip.x - 0.5]);
        const from = STORE_X + rows[row].mine.findIndex((version) => version.version === entry[key]) * STORE_STEP;
        rising(xs.map(([, x]) => x), what);
        assert.ok(distinct(xs.map(([, x]) => x)) >= 5 && near(xs[0][1], from, 2) && near(xs.at(-1)[1], column, 1e-6), `${what}: ${entry[key]} travels from ${from} to ${column}`);
        assert.ok(xs.every(([, x]) => x >= from - 1e-9 && x <= column + 1e-9), `${what}: along its row, never past`);
        landed.push(xs.find(([, x]) => near(x, column, 1e-6))[0]);
        return xs[0][0];
      });
      rising(firsts, `${label}, ${kind}: row after row`);
      assert.equal(new Set(firsts.map((t) => t.toFixed(2))).size, firsts.length, `${label}, ${kind}: one after another`);
      assert.equal(firstOf(frames, (drawn) => drawn.texts.some((item) => item.text === header && item.y === 186 && item.alpha > 0)), firsts[0], `${label}, ${kind}: the header comes with the first row`);
      const line = { shipped: (item) => item.text.startsWith('as shipped, ') && item.y === 346, practice: (item) => item.text.startsWith('practice: ') && item.y === 412 }[kind];
      if (line) assert.ok(firstOf(frames, (drawn) => drawn.texts.some((item) => line(item) && item.alpha > 0)) > Math.max(...landed), `${label}, ${kind}: its line comes once every row has its version`);
    }
  }
});

test('each further input: the two answers of the document compared at the top come in under its name, the old one first', () => {
  for (const replay of further()) {
    const { label, trace: built } = replay;
    const frames = framesIn(replay, 'answers');
    const subject = built.old[0];
    const comes = (text, x, y, color) => {
      const alphas = frames.map(([, drawn]) => drawn.texts.find((item) => item.text === text && near(item.x, x) && item.y === y && item.color === color)?.alpha ?? 0);
      rising(alphas, `${label}: "${text}"`);
      assert.ok(distinct(alphas) >= 5 && alphas.at(-1) === 1, `${label}: "${text}" is seen coming in`);
      return frames[alphas.findIndex((alpha) => alpha > 0)][0];
    };
    const old = [comes(`${subject}, as shipped:`, LEFT, 368, RED), comes(built.answers.shipped, 180, 368, RED)];
    const fresh = [comes(`${subject}, newest:`, LEFT, 386, GREEN), comes(built.answers.newest, 180, 386, GREEN)];
    assert.ok(old[0] === old[1] && fresh[0] === fresh[1], `${label}: each answer with its label`);
    const solid = frames.find(([, drawn]) => drawn.texts.some((item) => item.text === built.answers.shipped && item.alpha === 1))[0];
    assert.ok(fresh[0] > solid, `${label}: the newest comes once the old answer is in`);
    assert.deepEqual([subject, built.compared.first, built.compared.second], [built.documents[0].doc, built.documents[0].shipped, built.documents[0].newest],
      `${label}: the document compared at the top is the first in the store, and the first with an old version`);
  }
});

test('each further input: nothing is taken back, each step finishes what it starts, and the comparisons come before the choices', () => {
  for (const replay of further()) {
    const { label, data: input, timeline: laid } = replay;
    let before = null;
    const valuesOf = (at) => [...at.entries.map((entry) => entry.shown), ...[at.text, at.numbers].flatMap((panel) => [...panel.pairs.flatMap((pair) => [pair.shown, pair.sign]), panel.concluded]),
      ...at.documents.flatMap((entry) => [entry.named, entry.shippedShown, entry.newestShown, entry.inForceShown, entry.fly.shipped, entry.fly.newest, entry.fly.inForce]),
      at.old.alpha, at.answers.shippedShown, at.answers.newestShown, at.practice.alpha];
    for (let t = 0; t <= laid.duration; t += 0.05) {
      const at = replay.at(t);
      assert.deepEqual([at.entries.length, at.documents.length], [input.docs.length, studyOf(input).rows.length], label);
      for (const panel of [at.text, at.numbers]) {
        panel.pairs.forEach((pair, index) => {
          assert.ok(pair.sign <= pair.shown, `${label}: a pair is shown before it is judged at ${t.toFixed(2)}`);
          if (index > 0 && pair.shown > 0) assert.equal(panel.pairs[index - 1].sign, 1, `${label}: one pair after the other at ${t.toFixed(2)}`);
        });
        if (panel.concluded > 0) assert.ok(panel.pairs.every((pair) => pair.sign === 1), `${label}: the conclusion waits for the last pair at ${t.toFixed(2)}`);
      }
      if (at.numbers.pairs[0].shown > 0) assert.equal(at.text.concluded, 1, `${label}: the text is compared before the numbers`);
      if (at.documents.some((entry) => entry.shippedShown > 0)) assert.ok(at.numbers.concluded === 1 && at.entries.every((entry) => entry.shown === 1), label);
      if (at.old.alpha > 0) assert.ok(at.documents.every((entry) => entry.fly.shipped === 1), `${label}: the line of what shipped waits for every row at ${t.toFixed(2)}`);
      if (at.documents.some((entry) => entry.newestShown > 0)) assert.ok(at.documents.every((entry) => entry.shippedShown === 1) && at.old.alpha === 1, label);
      if (at.answers.shippedShown > 0) assert.ok(at.documents.every((entry) => entry.fly.newest === 1), label);
      if (at.answers.newestShown > 0) assert.equal(at.answers.shippedShown, 1, label);
      if (at.documents.some((entry) => entry.inForceShown > 0)) assert.equal(at.answers.newestShown, 1, label);
      if (at.practice.alpha > 0) assert.ok(at.documents.every((entry) => entry.fly.inForce === 1), `${label}: the practice line waits for every row at ${t.toFixed(2)}`);
      const values = valuesOf(at);
      for (const value of values) assert.ok(value >= 0 && value <= 1, label);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${label}: nothing is taken back at ${t.toFixed(2)}`));
      before = values;
    }
    for (const beat of laid.beats) {
      const values = valuesOf(replay.at(beat.start + beat.duration - 1e-6));
      assert.ok(values.every((value) => value === 0 || value === 1), `${label}: everything is in place at the end of ${beat.kind}`);
    }
  }
});

test('each further input ends on the picture its store gives, text by text and box by box, every text on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(replay.data), replay.label);
    sameShapes(end, replay.data, replay.label);
    keepsApart(replay, replay.label);
    assert.equal(replay.at(replay.timeline.duration).finished, true, replay.label);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// input, the airline's or the bank's with changes, a path and a value each (GONE takes the name away), or a whole
// input. Each is drawn (key null), or refused at the first
// limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "the lesson's documents", "base": "lesson", "changes": [], "key": null},
  {"name": "the airline's documents", "base": "airline", "changes": [], "key": null},
  {"name": "the bank's documents", "base": "bank", "changes": [], "key": null},
  {"name": "no input at all", "base": null, "changes": [], "input": null, "key": "fields"},
  {"name": "a list in place of the input", "base": null, "changes": [], "input": [], "key": "fields"},
  {"name": "an input without its dates", "base": "airline", "changes": [[["from"], "@gone@"]], "key": "fields"},
  {"name": "an input with a note besides", "base": "airline", "changes": [[["note"], "exported from the store"]], "key": "fields"},
  {"name": "an input with its dates named dates", "base": "airline", "changes": [[["dates"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]], [["from"], "@gone@"]], "key": "fields"},
  {"name": "a store written as a text", "base": "airline", "changes": [[["docs"], "baggage 4.12"]], "key": "store"},
  {"name": "a store of 18 versions", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}, {"doc": "changes", "version": "1.7", "text": "A change costs 70 euros."}, {"doc": "changes", "version": "1.8", "text": "A change costs 60 euros."}, {"doc": "pets", "version": "11", "text": "Pets up to 6 kg travel in the cabin."}, {"doc": "meals", "version": "2.1", "text": "A meal is served on flights over 2 hours."}, {"doc": "meals", "version": "2.2", "text": "A meal is served on every flight."}, {"doc": "meals", "version": "2.3", "text": "A hot meal is served on every flight."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}, {"doc": "changes", "version": "1.7", "date": "2023-01-01"}, {"doc": "changes", "version": "1.8", "date": "2024-01-01"}, {"doc": "pets", "version": "11", "date": "2026-06-01"}, {"doc": "meals", "version": "2.1", "date": "2027-06-01"}, {"doc": "meals", "version": "2.2", "date": "2027-07-01"}, {"doc": "meals", "version": "2.3", "date": "2027-08-01"}]]], "key": null},
  {"name": "a store of 19 versions", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}, {"doc": "changes", "version": "1.7", "text": "A change costs 70 euros."}, {"doc": "changes", "version": "1.8", "text": "A change costs 60 euros."}, {"doc": "pets", "version": "11", "text": "Pets up to 6 kg travel in the cabin."}, {"doc": "meals", "version": "2.1", "text": "A meal is served on flights over 2 hours."}, {"doc": "meals", "version": "2.2", "text": "A meal is served on every flight."}, {"doc": "meals", "version": "2.3", "text": "A hot meal is served on every flight."}, {"doc": "seats", "version": "4.0", "text": "A seat is given at the gate."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}, {"doc": "changes", "version": "1.7", "date": "2023-01-01"}, {"doc": "changes", "version": "1.8", "date": "2024-01-01"}, {"doc": "pets", "version": "11", "date": "2026-06-01"}, {"doc": "meals", "version": "2.1", "date": "2027-06-01"}, {"doc": "meals", "version": "2.2", "date": "2027-07-01"}, {"doc": "meals", "version": "2.3", "date": "2027-08-01"}, {"doc": "seats", "version": "4.0", "date": "2025-01-01"}]]], "key": "store"},
  {"name": "an empty store", "base": "airline", "changes": [[["docs"], []], [["from"], []]], "key": "old"},
  {"name": "a version without its text", "base": "airline", "changes": [[["docs", 0, "text"], "@gone@"]], "key": "entry"},
  {"name": "a version with a note besides", "base": "airline", "changes": [[["docs", 0, "note"], "draft"]], "key": "entry"},
  {"name": "a version that is null", "base": "airline", "changes": [[["docs", 0], null]], "key": "entry"},
  {"name": "a version written as a list", "base": "airline", "changes": [[["docs", 0], ["baggage", "4.6", "One bag."]]], "key": "entry"},
  {"name": "a document named with a capital", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "Meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "Meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with a space", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "hot meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "hot meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with a digit", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals2", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals2", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with a hyphen at its end", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals-", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals-", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with a hyphen at its start", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "-meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "-meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with an underscore", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "hot_meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "hot_meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with a letter beyond ASCII", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "repas-à-bord", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "repas-à-bord", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with 16 letters", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals-and-drinks", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals-and-drinks", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": null},
  {"name": "a document named with 17 letters", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "in-flight-dinners", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "in-flight-dinners", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with one letter", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "m", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "m", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": null},
  {"name": "a document named with nothing", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with a number", "base": "airline", "changes": [[["docs", 9, "doc"], 7]], "key": "name"},
  {"name": "a document named with a new line after it", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals\n", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals\n", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "a document named with a list", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": ["meals"], "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": ["meals"], "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "name"},
  {"name": "six documents", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}, {"doc": "lounges", "version": "1.0", "text": "A lounge is open to business class."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}, {"doc": "lounges", "version": "1.0", "date": "2026-01-01"}]]], "key": "documents"},
  {"name": "the bank's documents with a fifth", "base": "bank", "changes": [[["docs"], [{"doc": "fees", "version": "5.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "5.8.1", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "fees", "version": "5.12", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}, {"doc": "mortgages", "version": "3.1", "text": "A mortgage runs up to 30 years."}]], [["from"], [{"doc": "fees", "version": "5.8", "date": "2024-03-01"}, {"doc": "fees", "version": "5.8.1", "date": "2025-07-01"}, {"doc": "fees", "version": "5.12", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}, {"doc": "mortgages", "version": "3.1", "date": "2026-01-01"}]]], "key": null},
  {"name": "a version with a 0 in front", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "02.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "02.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version of 0", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": null},
  {"name": "a version of two parts of 0", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "0.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "0.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": null},
  {"name": "a version with a part written 00", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.00", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.00", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version with two dots together", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2..0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2..0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version that ends with a dot", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0.", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0.", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version that starts with a dot", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": ".2", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": ".2", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version with a letter", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0a", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0a", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version with a v in front", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "v2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "v2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version with a space after it", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0 ", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0 ", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version with digits of another script", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "２.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "２.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "an empty version", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version written as a number", "base": "airline", "changes": [[["docs", 9, "version"], 2.5]], "key": "version"},
  {"name": "a version written as true", "base": "airline", "changes": [[["docs", 9, "version"], true]], "key": "version"},
  {"name": "a version with a new line after it", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0\n", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0\n", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version of 6 characters", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.10", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.10", "date": "2027-03-01"}]]], "key": null},
  {"name": "a version of 7 characters", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.100", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.100", "date": "2027-03-01"}]]], "key": "version"},
  {"name": "a version shared by two documents", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "4.1", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "4.1", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": null},
  {"name": "a version in the store twice", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}, {"doc": "pets", "version": "9", "text": "Pets up to 9 kg travel in the cabin."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}, {"doc": "pets", "version": "9", "date": "2025-03-01"}]]], "key": "twice"},
  {"name": "a document with 5 versions", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}, {"doc": "baggage", "version": "4.14", "text": "Hand luggage only."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}, {"doc": "baggage", "version": "4.14", "date": "2027-06-01"}]]], "key": "versions"},
  {"name": "a document with its versions in another order", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": null},
  {"name": "a document whose versions are apart in the store", "base": "airline", "changes": [[["docs"], [{"doc": "baggage", "version": "4.6", "text": "One bag of 23 kg is included, paid at the desk."}, {"doc": "baggage", "version": "4.7", "text": "One bag of 23 kg is included."}, {"doc": "changes", "version": "3.8", "text": "A change costs 50 euros."}, {"doc": "changes", "version": "3.10", "text": "A change is free up to a day before the flight."}, {"doc": "baggage", "version": "4.10", "text": "One bag of 20 kg is included."}, {"doc": "baggage", "version": "4.12", "text": "Hand luggage only, and a bag of 20 kg costs 30 euros."}, {"doc": "pets", "version": "8", "text": "Pets travel in the hold."}, {"doc": "pets", "version": "9", "text": "Pets up to 8 kg travel in the cabin."}, {"doc": "pets", "version": "12", "text": "Pets up to 8 kg travel in the cabin, in a soft bag."}, {"doc": "meals", "version": "2.0", "text": "A meal is served on flights over 3 hours."}, {"doc": "seats", "version": "4.1", "text": "A seat can be chosen at check-in."}, {"doc": "seats", "version": "4.1.1", "text": "A seat can be chosen at check-in, or for 10 euros before."}]], [["from"], [{"doc": "baggage", "version": "4.6", "date": "2024-01-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": null},
  {"name": "a text without a period at its end", "base": "airline", "changes": [[["docs", 9, "text"], "A meal is served on flights over 3 hours"]], "key": "text"},
  {"name": "a text with a space in front", "base": "airline", "changes": [[["docs", 9, "text"], " A meal is served on flights over 3 hours."]], "key": "text"},
  {"name": "a text with a new line inside", "base": "airline", "changes": [[["docs", 9, "text"], "A meal is served\non flights over 3 hours."]], "key": "text"},
  {"name": "a text with a letter beyond ASCII", "base": "airline", "changes": [[["docs", 9, "text"], "A meal is served à bord."]], "key": "text"},
  {"name": "a text written as a number", "base": "airline", "changes": [[["docs", 9, "text"], 3]], "key": "text"},
  {"name": "an empty text", "base": "airline", "changes": [[["docs", 9, "text"], ""]], "key": "text"},
  {"name": "a text that is only a period", "base": "airline", "changes": [[["docs", 9, "text"], "."]], "key": "text"},
  {"name": "the answers of the document compared of 80 characters each", "base": "airline", "changes": [[["docs", 1, "text"], "One bag of 23 kg is included in every fare, and each further bag costs 40 euros."], [["docs", 3, "text"], "Only hand luggage is included in the light fares; a bag of 20 kg costs 30 euros."]], "key": null},
  {"name": "a text of 81 characters", "base": "airline", "changes": [[["docs", 9, "text"], "A meal is served on flights over 3 hours, and a snack on all the shorter flights."]], "key": "text"},
  {"name": "a text written as a list", "base": "airline", "changes": [[["docs", 9, "text"], ["A meal is served on flights over 3 hours."]]], "key": "text"},
  {"name": "a text with a new line after its period", "base": "airline", "changes": [[["docs", 9, "text"], "A meal is served on flights over 3 hours.\n"]], "key": "text"},
  {"name": "today written with a month of one digit", "base": "airline", "changes": [[["today"], "2027-3-01"]], "key": "today"},
  {"name": "today in 1999", "base": "airline", "changes": [[["today"], "1999-12-31"]], "key": "today"},
  {"name": "today in 2100", "base": "airline", "changes": [[["today"], "2100-01-01"]], "key": "today"},
  {"name": "today on the 29th of February of 2027", "base": "airline", "changes": [[["today"], "2027-02-29"]], "key": "today"},
  {"name": "today on the 31st of April", "base": "airline", "changes": [[["today"], "2027-04-31"]], "key": "today"},
  {"name": "today in a 13th month", "base": "airline", "changes": [[["today"], "2027-13-01"]], "key": "today"},
  {"name": "today written as a number", "base": "airline", "changes": [[["today"], 20270301]], "key": "today"},
  {"name": "today with a time", "base": "airline", "changes": [[["today"], "2027-03-01T09:00"]], "key": "today"},
  {"name": "today with a new line after it", "base": "airline", "changes": [[["today"], "2027-03-01\n"]], "key": "today"},
  {"name": "today written as true", "base": "airline", "changes": [[["today"], true]], "key": "today"},
  {"name": "today written as a list", "base": "airline", "changes": [[["today"], ["2027-03-01"]]], "key": "today"},
  {"name": "today written with a weekday in front", "base": "airline", "changes": [[["today"], "Mon 2027-03-01"]], "key": "today"},
  {"name": "the bank on the last day of 2099", "base": "bank", "changes": [[["today"], "2099-12-31"]], "key": "waiting"},
  {"name": "the bank on a leap day", "base": "bank", "changes": [[["today"], "2024-02-29"]], "key": null},
  {"name": "the bank on the first day of 2000", "base": "bank", "changes": [[["today"], "2000-01-01"]], "key": null},
  {"name": "a version without a date", "base": "airline", "changes": [[["from"], [{"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}]]], "key": "dates"},
  {"name": "a date for a version that is not in the store", "base": "airline", "changes": [[["from", 0, "version"], "4.5"]], "key": "dates"},
  {"name": "two dates for one version", "base": "airline", "changes": [[["from", 1], {"doc": "baggage", "version": "4.6", "date": "2024-01-01"}]], "key": "dates"},
  {"name": "a date with a month of one digit", "base": "airline", "changes": [[["from", 9, "date"], "2027-5-01"]], "key": "dates"},
  {"name": "a date in 1999", "base": "airline", "changes": [[["from", 9, "date"], "1999-05-01"]], "key": "dates"},
  {"name": "a date on the last day of 2099", "base": "airline", "changes": [[["from", 9, "date"], "2099-12-31"]], "key": null},
  {"name": "a date with a note besides", "base": "airline", "changes": [[["from", 0, "note"], "approved"]], "key": "dates"},
  {"name": "a date that is null", "base": "airline", "changes": [[["from", 0], null]], "key": "dates"},
  {"name": "dates written as a text", "base": "airline", "changes": [[["from"], "2027-03-01"]], "key": "dates"},
  {"name": "dates written as a text of twelve characters", "base": "airline", "changes": [[["from"], "2027-03-01 !"]], "key": "dates"},
  {"name": "a date whose doc is a list", "base": "airline", "changes": [[["from", 0, "doc"], ["baggage"]]], "key": "dates"},
  {"name": "a date whose version is a list", "base": "airline", "changes": [[["from", 0, "version"], ["4.6"]]], "key": "dates"},
  {"name": "the dates in another order", "base": "airline", "changes": [[["from"], [{"doc": "seats", "version": "4.1.1", "date": "2027-03-01"}, {"doc": "seats", "version": "4.1", "date": "2026-01-01"}, {"doc": "meals", "version": "2.0", "date": "2027-05-01"}, {"doc": "pets", "version": "12", "date": "2026-12-01"}, {"doc": "pets", "version": "9", "date": "2025-02-01"}, {"doc": "pets", "version": "8", "date": "2024-05-01"}, {"doc": "changes", "version": "3.10", "date": "2026-09-01"}, {"doc": "changes", "version": "3.8", "date": "2025-06-01"}, {"doc": "baggage", "version": "4.12", "date": "2027-04-01"}, {"doc": "baggage", "version": "4.10", "date": "2026-06-01"}, {"doc": "baggage", "version": "4.7", "date": "2025-01-01"}, {"doc": "baggage", "version": "4.6", "date": "2024-01-01"}]]], "key": null},
  {"name": "one document with an old version", "base": "bank", "changes": [[["docs"], [{"doc": "fees", "version": "5.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "5.8.1", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "fees", "version": "5.12", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "fees", "version": "5.8", "date": "2024-03-01"}, {"doc": "fees", "version": "5.8.1", "date": "2025-07-01"}, {"doc": "fees", "version": "5.12", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": "old"},
  {"name": "no document with an old version", "base": "bank", "changes": [[["docs"], [{"doc": "fees", "version": "5.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "5.8.1", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "fees", "version": "5.8", "date": "2024-03-01"}, {"doc": "fees", "version": "5.8.1", "date": "2025-07-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": "old"},
  {"name": "a document compared named with 9 letters", "base": "bank", "changes": [[["docs"], [{"doc": "transfers", "version": "5.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "transfers", "version": "5.8.1", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "transfers", "version": "5.12", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "transfers", "version": "5.8", "date": "2024-03-01"}, {"doc": "transfers", "version": "5.8.1", "date": "2025-07-01"}, {"doc": "transfers", "version": "5.12", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": null},
  {"name": "a document compared named with 10 letters", "base": "bank", "changes": [[["docs"], [{"doc": "wire-costs", "version": "5.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "wire-costs", "version": "5.8.1", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "wire-costs", "version": "5.12", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "wire-costs", "version": "5.8", "date": "2024-03-01"}, {"doc": "wire-costs", "version": "5.8.1", "date": "2025-07-01"}, {"doc": "wire-costs", "version": "5.12", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": "subject"},
  {"name": "versions that differ as text at the first character", "base": "bank", "changes": [[["docs"], [{"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "fees", "version": "5.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "5.8.1", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "fees", "version": "5.12", "text": "A transfer abroad costs 3 euros."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "fees", "version": "5.8", "date": "2024-03-01"}, {"doc": "fees", "version": "5.8.1", "date": "2025-07-01"}, {"doc": "fees", "version": "5.12", "date": "2027-02-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": "characters"},
  {"name": "versions that differ as text at the fourth character", "base": "bank", "changes": [[["docs"], [{"doc": "fees", "version": "10.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "10.8.1", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "fees", "version": "10.12", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "fees", "version": "10.8", "date": "2024-03-01"}, {"doc": "fees", "version": "10.8.1", "date": "2025-07-01"}, {"doc": "fees", "version": "10.12", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": "characters"},
  {"name": "versions that differ as text at the second character", "base": "bank", "changes": [[["docs"], [{"doc": "fees", "version": "18", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "19", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "fees", "version": "100", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "fees", "version": "18", "date": "2024-03-01"}, {"doc": "fees", "version": "19", "date": "2025-07-01"}, {"doc": "fees", "version": "100", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": "characters"},
  {"name": "the document compared with versions of 6 characters", "base": "bank", "changes": [[["docs"], [{"doc": "fees", "version": "5.8", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "5.9.10", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "fees", "version": "5.10.1", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "fees", "version": "5.8", "date": "2024-03-01"}, {"doc": "fees", "version": "5.9.10", "date": "2025-07-01"}, {"doc": "fees", "version": "5.10.1", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": null},
  {"name": "the document compared with versions of one part", "base": "bank", "changes": [[["docs"], [{"doc": "fees", "version": "120", "text": "A transfer abroad costs 5 euros."}, {"doc": "fees", "version": "129", "text": "A transfer abroad costs 5 euros, and none within the EU."}, {"doc": "fees", "version": "1200", "text": "A transfer abroad costs 3 euros."}, {"doc": "savings", "version": "2", "text": "Savings earn 1.5% a year."}, {"doc": "savings", "version": "3", "text": "Savings earn 2% a year."}, {"doc": "savings", "version": "10", "text": "Savings earn 2.5% a year."}, {"doc": "savings", "version": "11", "text": "Savings earn 3% a year."}, {"doc": "loans", "version": "1.0", "text": "Loans go up to 20,000 euros."}, {"doc": "loans", "version": "1.1", "text": "Loans go up to 25,000 euros."}, {"doc": "cards", "version": "7.2", "text": "A lost card is blocked within an hour."}]], [["from"], [{"doc": "fees", "version": "120", "date": "2024-03-01"}, {"doc": "fees", "version": "129", "date": "2025-07-01"}, {"doc": "fees", "version": "1200", "date": "2027-02-01"}, {"doc": "savings", "version": "2", "date": "2023-01-01"}, {"doc": "savings", "version": "3", "date": "2024-01-01"}, {"doc": "savings", "version": "10", "date": "2025-01-01"}, {"doc": "savings", "version": "11", "date": "2026-01-01"}, {"doc": "loans", "version": "1.0", "date": "2025-01-01"}, {"doc": "loans", "version": "1.1", "date": "2027-03-01"}, {"doc": "cards", "version": "7.2", "date": "2026-01-01"}]]], "key": null},
  {"name": "two versions of the document compared that say the same", "base": "bank", "changes": [[["docs", 2, "text"], "A transfer abroad costs 5 euros, and none within the EU."]], "key": "answers"},
  {"name": "one document waiting", "base": "bank", "changes": [[["today"], "2027-02-15"]], "key": "waiting"},
  {"name": "no document waiting", "base": "bank", "changes": [[["today"], "2027-12-31"]], "key": "waiting"},
  {"name": "the lesson's documents a week later", "base": "lesson", "changes": [[["today"], "2027-01-01"]], "key": "waiting"},
];
const BASES = { lesson: data, airline: ALTERNATES[0], bank: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)]; else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "no input at all": "the input holds exactly docs, today and from",
  "a list in place of the input": "the input holds exactly docs, today and from",
  "an input without its dates": "the input holds exactly docs, today and from",
  "an input with a note besides": "the input holds exactly docs, today and from",
  "an input with its dates named dates": "the input holds exactly docs, today and from",
  "a store written as a text": "the store is \"baggage 4.12\": a list of at most 18, as the versions drop in 0.2 s apart from 0.4 s and the 19th would still be dropping when the step ends at 4.2 s",
  "a store of 19 versions": "the store is 19 versions: a list of at most 18, as the versions drop in 0.2 s apart from 0.4 s and the 19th would still be dropping when the step ends at 4.2 s",
  "an empty store": "the documents that shipped with an old version number 0: two or more, as the captions count them in the plural",
  "a version without its text": "a version is {\"doc\":\"baggage\",\"version\":\"4.6\"}: each holds exactly doc, version and text",
  "a version with a note besides": "a version is {\"doc\":\"baggage\",\"version\":\"4.6\",\"text\":\"One bag of 23 kg is included, paid at the desk.\",\"note\":\"draft\"}: each holds exactly doc, version and text",
  "a version that is null": "a version is null: each holds exactly doc, version and text",
  "a version written as a list": "a version is [\"baggage\",\"4.6\",\"One bag.\"]: each holds exactly doc, version and text",
  "a document named with a capital": "a document is named \"Meals\": letters a to z and hyphens, a letter first and last, at most 16 characters, as a name of 16 ends 11.2 px before the store",
  "a document named with a space": "a document is named \"hot meals\": letters a to z and hyphens, a letter first and last, at most 16 characters, as a name of 16 ends 11.2 px before the store",
  "a document named with a digit": "a document is named \"meals2\": letters a to z and hyphens, a letter first and last, at most 16 characters, as a name of 16 ends 11.2 px before the store",
  "a document named with a hyphen at its end": "a document is named \"meals-\": letters a to z and hyphens, a letter first and last, at most 16 characters, as a name of 16 ends 11.2 px before the store",
  "a document named with a hyphen at its start": "a document is named \"-meals\": letters a to z and hyphens, a letter first and last, at most 16 characters, as a name of 16 ends 11.2 px before the store",
  "a document named with an underscore": "a document is named \"hot_meals\": letters a to z and hyphens, a letter first and last, at most 16 characters, as a name of 16 ends 11.2 px before the store",
  "a document named with a letter beyond ASCII": "a document is named \"repas-à-bord\": letters a to z and hyphens, a letter first and last, at most 16 characters, as a name of 16 ends 11.2 px before the store",
  "a document named with 17 letters": "a document is named \"in-flight-dinners\": letters a to z and hyphens, a letter first and last, at most 16 characters, as a name of 16 ends 11.2 px before the store",
  "a document named with nothing": "a document is named \"\": letters a to z and hyphens, a letter first and last, at most 16 characters, as a name of 16 ends 11.2 px before the store",
  "a document named with a number": "a document is named 7: letters a to z and hyphens, a letter first and last, at most 16 characters, as a name of 16 ends 11.2 px before the store",
  "a document named with a new line after it": "a document is named \"meals\\n\": letters a to z and hyphens, a letter first and last, at most 16 characters, as a name of 16 ends 11.2 px before the store",
  "a document named with a list": "a document is named [\"meals\"]: letters a to z and hyphens, a letter first and last, at most 16 characters, as a name of 16 ends 11.2 px before the store",
  "six documents": "the store holds 6 documents: at most 5, as five rows end at 320 px and a sixth would meet the line of what shipped, at 346",
  "a version with a 0 in front": "meals has the version \"02.0\": whole numbers with dots between them, each written without a 0 in front unless it is 0, at most 6 characters, so that versions equal as numbers are equal as text, and any part fits a cell 40 px wide",
  "a version with a part written 00": "meals has the version \"2.00\": whole numbers with dots between them, each written without a 0 in front unless it is 0, at most 6 characters, so that versions equal as numbers are equal as text, and any part fits a cell 40 px wide",
  "a version with two dots together": "meals has the version \"2..0\": whole numbers with dots between them, each written without a 0 in front unless it is 0, at most 6 characters, so that versions equal as numbers are equal as text, and any part fits a cell 40 px wide",
  "a version that ends with a dot": "meals has the version \"2.0.\": whole numbers with dots between them, each written without a 0 in front unless it is 0, at most 6 characters, so that versions equal as numbers are equal as text, and any part fits a cell 40 px wide",
  "a version that starts with a dot": "meals has the version \".2\": whole numbers with dots between them, each written without a 0 in front unless it is 0, at most 6 characters, so that versions equal as numbers are equal as text, and any part fits a cell 40 px wide",
  "a version with a letter": "meals has the version \"2.0a\": whole numbers with dots between them, each written without a 0 in front unless it is 0, at most 6 characters, so that versions equal as numbers are equal as text, and any part fits a cell 40 px wide",
  "a version with a v in front": "meals has the version \"v2.0\": whole numbers with dots between them, each written without a 0 in front unless it is 0, at most 6 characters, so that versions equal as numbers are equal as text, and any part fits a cell 40 px wide",
  "a version with a space after it": "meals has the version \"2.0 \": whole numbers with dots between them, each written without a 0 in front unless it is 0, at most 6 characters, so that versions equal as numbers are equal as text, and any part fits a cell 40 px wide",
  "a version with digits of another script": "meals has the version \"２.0\": whole numbers with dots between them, each written without a 0 in front unless it is 0, at most 6 characters, so that versions equal as numbers are equal as text, and any part fits a cell 40 px wide",
  "an empty version": "meals has the version \"\": whole numbers with dots between them, each written without a 0 in front unless it is 0, at most 6 characters, so that versions equal as numbers are equal as text, and any part fits a cell 40 px wide",
  "a version written as a number": "meals has the version 2.5: whole numbers with dots between them, each written without a 0 in front unless it is 0, at most 6 characters, so that versions equal as numbers are equal as text, and any part fits a cell 40 px wide",
  "a version written as true": "meals has the version true: whole numbers with dots between them, each written without a 0 in front unless it is 0, at most 6 characters, so that versions equal as numbers are equal as text, and any part fits a cell 40 px wide",
  "a version with a new line after it": "meals has the version \"2.0\\n\": whole numbers with dots between them, each written without a 0 in front unless it is 0, at most 6 characters, so that versions equal as numbers are equal as text, and any part fits a cell 40 px wide",
  "a version of 7 characters": "seats has the version \"4.1.100\": whole numbers with dots between them, each written without a 0 in front unless it is 0, at most 6 characters, so that versions equal as numbers are equal as text, and any part fits a cell 40 px wide",
  "a version in the store twice": "pets 9 is in the store twice: once, as each date and each chip is found by its document and version",
  "a document with 5 versions": "baggage has 5 versions: at most 4, as the fourth ends at 382 px and a fifth would end at 444, past the column of what shipped at 430",
  "a text without a period at its end": "the text of meals 2.0 is \"A meal is served on flights over 3 hours\": one line of printable ASCII characters, the first not a space and the last a period, at most 80, so that the caption of the answers, which quotes two, is read at 60 characters a second or less",
  "a text with a space in front": "the text of meals 2.0 is \" A meal is served on flights over 3 hours.\": one line of printable ASCII characters, the first not a space and the last a period, at most 80, so that the caption of the answers, which quotes two, is read at 60 characters a second or less",
  "a text with a new line inside": "the text of meals 2.0 is \"A meal is served\\non flights over 3 hours.\": one line of printable ASCII characters, the first not a space and the last a period, at most 80, so that the caption of the answers, which quotes two, is read at 60 characters a second or less",
  "a text with a letter beyond ASCII": "the text of meals 2.0 is \"A meal is served à bord.\": one line of printable ASCII characters, the first not a space and the last a period, at most 80, so that the caption of the answers, which quotes two, is read at 60 characters a second or less",
  "a text written as a number": "the text of meals 2.0 is 3: one line of printable ASCII characters, the first not a space and the last a period, at most 80, so that the caption of the answers, which quotes two, is read at 60 characters a second or less",
  "an empty text": "the text of meals 2.0 is \"\": one line of printable ASCII characters, the first not a space and the last a period, at most 80, so that the caption of the answers, which quotes two, is read at 60 characters a second or less",
  "a text that is only a period": "the text of meals 2.0 is \".\": one line of printable ASCII characters, the first not a space and the last a period, at most 80, so that the caption of the answers, which quotes two, is read at 60 characters a second or less",
  "a text of 81 characters": "the text of meals 2.0 is \"A meal is served on flights over 3 hours, and a snack on all the shorter flights.\": one line of printable ASCII characters, the first not a space and the last a period, at most 80, so that the caption of the answers, which quotes two, is read at 60 characters a second or less",
  "a text written as a list": "the text of meals 2.0 is [\"A meal is served on flights over 3 hours.\"]: one line of printable ASCII characters, the first not a space and the last a period, at most 80, so that the caption of the answers, which quotes two, is read at 60 characters a second or less",
  "a text with a new line after its period": "the text of meals 2.0 is \"A meal is served on flights over 3 hours.\\n\": one line of printable ASCII characters, the first not a space and the last a period, at most 80, so that the caption of the answers, which quotes two, is read at 60 characters a second or less",
  "today written with a month of one digit": "today is \"2027-3-01\": a day from 2000-01-01 to 2099-12-31 written year-month-day, as the dates are compared as text",
  "today in 1999": "today is \"1999-12-31\": a day from 2000-01-01 to 2099-12-31 written year-month-day, as the dates are compared as text",
  "today in 2100": "today is \"2100-01-01\": a day from 2000-01-01 to 2099-12-31 written year-month-day, as the dates are compared as text",
  "today on the 29th of February of 2027": "today is \"2027-02-29\": a day from 2000-01-01 to 2099-12-31 written year-month-day, as the dates are compared as text",
  "today on the 31st of April": "today is \"2027-04-31\": a day from 2000-01-01 to 2099-12-31 written year-month-day, as the dates are compared as text",
  "today in a 13th month": "today is \"2027-13-01\": a day from 2000-01-01 to 2099-12-31 written year-month-day, as the dates are compared as text",
  "today written as a number": "today is 20270301: a day from 2000-01-01 to 2099-12-31 written year-month-day, as the dates are compared as text",
  "today with a time": "today is \"2027-03-01T09:00\": a day from 2000-01-01 to 2099-12-31 written year-month-day, as the dates are compared as text",
  "today with a new line after it": "today is \"2027-03-01\\n\": a day from 2000-01-01 to 2099-12-31 written year-month-day, as the dates are compared as text",
  "today written as true": "today is true: a day from 2000-01-01 to 2099-12-31 written year-month-day, as the dates are compared as text",
  "today written as a list": "today is [\"2027-03-01\"]: a day from 2000-01-01 to 2099-12-31 written year-month-day, as the dates are compared as text",
  "today written with a weekday in front": "today is \"Mon 2027-03-01\": a day from 2000-01-01 to 2099-12-31 written year-month-day, as the dates are compared as text",
  "the bank on the last day of 2099": "the documents whose newest version is not in force on 2099-12-31 number 0: two or more, as the caption counts them in the plural",
  "a version without a date": "the dates do not match the store: a list with one doc, version and date for each version in the store, once each, every date a day from 2000-01-01 to 2099-12-31 written year-month-day",
  "a date for a version that is not in the store": "the dates do not match the store: a list with one doc, version and date for each version in the store, once each, every date a day from 2000-01-01 to 2099-12-31 written year-month-day",
  "two dates for one version": "the dates do not match the store: a list with one doc, version and date for each version in the store, once each, every date a day from 2000-01-01 to 2099-12-31 written year-month-day",
  "a date with a month of one digit": "the dates do not match the store: a list with one doc, version and date for each version in the store, once each, every date a day from 2000-01-01 to 2099-12-31 written year-month-day",
  "a date in 1999": "the dates do not match the store: a list with one doc, version and date for each version in the store, once each, every date a day from 2000-01-01 to 2099-12-31 written year-month-day",
  "a date with a note besides": "the dates do not match the store: a list with one doc, version and date for each version in the store, once each, every date a day from 2000-01-01 to 2099-12-31 written year-month-day",
  "a date that is null": "the dates do not match the store: a list with one doc, version and date for each version in the store, once each, every date a day from 2000-01-01 to 2099-12-31 written year-month-day",
  "dates written as a text": "the dates do not match the store: a list with one doc, version and date for each version in the store, once each, every date a day from 2000-01-01 to 2099-12-31 written year-month-day",
  "dates written as a text of twelve characters": "the dates do not match the store: a list with one doc, version and date for each version in the store, once each, every date a day from 2000-01-01 to 2099-12-31 written year-month-day",
  "a date whose doc is a list": "the dates do not match the store: a list with one doc, version and date for each version in the store, once each, every date a day from 2000-01-01 to 2099-12-31 written year-month-day",
  "a date whose version is a list": "the dates do not match the store: a list with one doc, version and date for each version in the store, once each, every date a day from 2000-01-01 to 2099-12-31 written year-month-day",
  "one document with an old version": "the documents that shipped with an old version number 1: two or more, as the captions count them in the plural",
  "no document with an old version": "the documents that shipped with an old version number 0: two or more, as the captions count them in the plural",
  "a document compared named with 10 letters": "the document compared is wire-costs, 10 characters: at most 9, so that its label with ', as shipped:' ends 10 px or more before its answer at 180 px, as a name of 9 characters does, 13.4 px before",
  "versions that differ as text at the first character": "as text 3 and 11 first differ at their first character: at the third, as the caption counts the two before it the same in the plural, and the pairs come 0.9 s apart, so that with a fourth pair the conclusion would still be coming in when the step ends at 4.8 s",
  "versions that differ as text at the fourth character": "as text 10.8.1 and 10.12 first differ at their fourth character: at the third, as the caption counts the two before it the same in the plural, and the pairs come 0.9 s apart, so that with a fourth pair the conclusion would still be coming in when the step ends at 4.8 s",
  "versions that differ as text at the second character": "as text 19 and 100 first differ at their second character: at the third, as the caption counts the two before it the same in the plural, and the pairs come 0.9 s apart, so that with a fourth pair the conclusion would still be coming in when the step ends at 4.8 s",
  "two versions of the document compared that say the same": "both versions of fees say \"A transfer abroad costs 5 euros, and none within the EU.\": two different answers, as the caption says",
  "one document waiting": "the documents whose newest version is not in force on 2027-02-15 number 1: two or more, as the caption counts them in the plural",
  "no document waiting": "the documents whose newest version is not in force on 2027-12-31 number 0: two or more, as the caption counts them in the plural",
  "the lesson's documents a week later": "the documents whose newest version is not in force on 2027-01-01 number 1: two or more, as the caption counts them in the plural",
};
// The limit each refusal names, read from its words, in the model's order.
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['store', /^the store is /],
  ['entry', /^a version is /],
  ['name', /^a document is named /],
  ['documents', /^the store holds \d+ documents/],
  ['version', /^\S+ has the version /],
  ['twice', /^\S+ \S+ is in the store twice/],
  ['versions', /^\S+ has \d+ versions/],
  ['text', /^the text of /],
  ['today', /^today is /],
  ['dates', /^the dates do not match the store/],
  ['old', /^the documents that shipped with an old version number /],
  ['subject', /^the document compared is /],
  ['characters', /^as text \S+ and \S+ first differ /],
  ['answers', /^both versions of /],
  ['waiting', /^the documents whose newest version is not in force /],
  ['captions pace', /^the caption of the step /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these documents cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [106, 106]);
  const refused = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const { name } = entry;
    const input = inputOf(entry);
    let built;
    try { built = buildTrace(input); } catch (error) {
      assert.ok(error instanceof RangeError && error.message.startsWith(PREFIX), `${name}: ${error.message}`);
      refused[name] = error.message.slice(PREFIX.length);
      assert.equal(keyOf(refused[name]), entry.key, `${name}: refused at ${entry.key}`);
      continue;
    }
    assert.equal(entry.key, null, `${name} is drawn`);
    drawn.push(name);
    // A store drawn at an edge is traced as it is found here, its captions say what it comes to, it finishes on the
    // texts and boxes that gives, and it keeps every text on the canvas and apart at the end of each step.
    assert.deepEqual(built, expectedOf(input), name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the store comes to`);
    const end = drawnFor(replay, replay.timeline.duration);
    sameTexts(end.texts, finishedTextsFor(input), name);
    sameShapes(end, input, name);
    keepsApart(replay, name);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 21, 'twenty-one inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key).filter((key) => key !== 'captions pace')),
    'every limit but one refuses an input first: the one that stands behind the others');
  // A name of 16 letters ends at 128.8 px, 11.2 px before the store, and one of 17 would end 4.9 px before it. Four
  // versions end at 382 px, before the column of what shipped at 430, and a fifth would end at 444. Five rows end at
  // 320 px, and the name of a sixth would meet the line of what shipped. The label of an answer ends 13.4 px before the
  // answer for a name of 9 letters, and 7.1 px before it for 10. The 18th version is in place at 4.1 s, before the
  // first step ends at 4.2 s, and the 19th would still be dropping. With a fourth pair of characters the conclusion of
  // the text would still be coming in at 5.1 s, after its step ends at 4.8 s, where with three it is in at 4.2. A part
  // of six digits is 37.8 px wide, inside a cell of the numbers 40 px wide. Two answers of 80 characters make the
  // caption of the answers 259 characters, read in 4.4 s.
  assert.ok(near(LEFT + 16 * 6.3, 128.8, 1e-9) && LEFT + 16 * 6.3 <= STORE_X - 10 && LEFT + 17 * 6.3 > STORE_X - 10);
  assert.ok(STORE_X + 3 * STORE_STEP + CHIP_W === 382 && 382 <= SHIPPED_X - 10 && STORE_X + 4 * STORE_STEP + CHIP_W === 444);
  assert.ok(rowY(4) + CHIP_H === 320 && rowY(5) + 13 + 0.22 * 10.5 > 346 - 0.78 * 10.5 && rowY(4) + 13 + 0.22 * 10.5 <= 346 - 0.78 * 10.5);
  assert.ok(near(LEFT + 22 * 6.3, 166.6, 1e-9) && LEFT + 22 * 6.3 <= 170 && LEFT + 23 * 6.3 > 170);
  assert.ok(near(0.4 + 17 * 0.2 + 0.3, 4.1, 1e-9) && 0.4 + 18 * 0.2 + 0.3 > 4.2);
  assert.ok(near(1.1 + 4 * 0.9 + 0.4, 5.1, 1e-9) && 1.1 + 4 * 0.9 + 0.4 > 4.8 && 1.1 + 3 * 0.9 + 0.4 <= 4.8);
  assert.ok(6 * 6.3 <= PANELS.numbers.cell);
  for (const name of ["the lesson's documents", "the airline's documents", "the bank's documents", 'a store of 18 versions', 'a document named with 16 letters',
    'a document named with one letter', "the bank's documents with a fifth", 'a version of 0', 'a version of 6 characters', 'a version shared by two documents',
    'a document with its versions in another order', 'a document whose versions are apart in the store', 'the answers of the document compared of 80 characters each',
    'the bank on a leap day', 'the bank on the first day of 2000', 'a date on the last day of 2099', 'the dates in another order', 'a document compared named with 9 letters',
    'the document compared with versions of 6 characters', 'the document compared with versions of one part']) {
    assert.ok(drawn.includes(name), name);
  }
  // Where the numbers decide at the first part, one pair is compared as numbers, and nothing is left over.
  const one = replayOf(inputOf(LIMIT_CASES.find((entry) => entry.name === 'the document compared with versions of one part')), null, 'one part');
  assert.deepEqual([one.trace.compared.characters, one.trace.compared.numbers], [[['1', '1'], ['2', '2'], ['9', '0']], [[129, 1200]]]);
});

test('the further inputs: the limit that stands behind the others refuses nothing that they let through', () => {
  // The other limits leave a store at most 18 versions and 5 documents; two versions compared of at most 6 characters,
  // the first two characters the same and the pair that decides one character each; two numbers of at most 6 digits;
  // at most 5 names of at most 16 letters, the one compared of at most 9; at most 5 versions; a day; and two answers of
  // at most 80 characters. With each at its widest, the captions would be read at no more than 58.86 characters a
  // second, the answers' the fastest, then the practice's at 51.14: the pace refuses nothing the other limits let through.
  const names = ['transfers', ...['a', 'b', 'c', 'd'].map((letter) => letter.repeat(16))];
  const widest = { entries: Array(18).fill({}), documents: names.map((doc) => ({ doc, newest: '4.1.10', inForce: null })), old: names,
    compared: { first: '4.9.10', second: '4.10.1', characters: [['4', '4'], ['.', '.'], ['9', '1']], numbers: [[999999, 999999]] },
    answers: { shipped: 'x'.repeat(80), newest: 'y'.repeat(80) }, today: '2027-12-31' };
  const paces = Object.fromEntries(buildTimeline(widest).beats.map((beat) => [beat.kind, beat.caption.length / beat.duration]));
  const order = Object.keys(paces).sort((a, b) => paces[a] - paces[b]);
  assert.deepEqual(order.slice(-2), ['practice', 'answers']);
  assert.ok(near(paces.answers, 58.86, 0.005) && near(paces.practice, 51.14, 0.005), `${paces.answers.toFixed(2)} and ${paces.practice.toFixed(2)} characters a second`);
  assert.ok(paces.answers < 60);
  const replays = [...further(), ...LIMIT_CASES.filter((entry) => entry.key === null).map((entry) => replayOf(inputOf(entry), null, entry.name))];
  for (const replay of replays) {
    const { trace: built } = replay;
    const both = built.compared;
    assert.ok(built.entries.length <= 18 && built.documents.length <= 5 && built.old[0].length <= 9, replay.label);
    assert.ok(built.documents.every((entry) => entry.doc.length <= 16 && entry.newest.length <= 6), replay.label);
    assert.ok(both.first.length <= 6 && both.characters.length === 3 && both.numbers.at(-1).every((part) => String(part).length <= 6), replay.label);
    assert.ok(built.answers.shipped.length <= 80 && built.answers.newest.length <= 80 && built.today.length === 10, replay.label);
    for (const beat of replay.timeline.beats) assert.ok(beat.caption.length / beat.duration <= paces[beat.kind] + 1e-9, `${replay.label}, ${beat.kind}`);
  }
});
