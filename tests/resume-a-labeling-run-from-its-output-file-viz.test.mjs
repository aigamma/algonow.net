// The lesson animation must replay the real job: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py on real files, its timeline must be a reading pace, and
// its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import { near as within, micro, frame, momentsOf } from './helpers/lesson-motion.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, finished, runShipped, runRule, teacherLabel, lineOf, tileX, ROWS, W, H, TILE, DROP } from '../scenarios/resume-a-labeling-run-from-its-output-file/visuals/labelingResumeModel.js';

const at = (relative) => new URL(`../scenarios/resume-a-labeling-run-from-its-output-file/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('prompts.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const { prompts: PROMPTS, words: WORDS, killedAt: KILLED_AT, cut: CUT } = data;
const IDS = PROMPTS.map((prompt) => prompt.id);
const LABELS = Object.fromEntries(expected.prompts.map((prompt) => [prompt.id, prompt.label]));
const whole = (ids) => ids.map((id) => `${lineOf(id, LABELS[id])}\n`).join('');
// A context that writes down the text and the rectangles that are drawn, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const outlined = [];
  const filled = [];
  const state = {};
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle });
      if (name === 'strokeRect') outlined.push({ x: args[0], y: args[1], width: args[2], height: args[3], color: state.strokeStyle });
      if (name === 'fillRect') filled.push({ x: args[0], y: args[1], width: args[2], height: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, outlined, filled };
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual(PROMPTS.map((prompt) => teacherLabel(prompt.text, WORDS)), ['billing', 'login', 'refund', 'export', 'billing', 'login', 'plan', 'export']);
  assert.deepEqual([teacherLabel('REFUND after I was CHARGED', WORDS), teacherLabel('Nothing a rule knows', WORDS)], ['billing', 'other']);
  // Killed during any call, with or without a cut line, the two runs with the rule make nine calls and end with every label.
  for (let killAt = 1; killAt <= PROMPTS.length; killAt += 1) {
    for (const cut of ['', lineOf(IDS[killAt - 1], 'x').slice(0, 11)]) {
      const first = runRule(PROMPTS, '', killAt, WORDS);
      assert.deepEqual([first.killed, first.calls, first.file], [true, killAt, whole(IDS.slice(0, killAt - 1))]);
      const second = runRule(PROMPTS, first.file + cut, 0, WORDS);
      assert.deepEqual([second.killed, second.calls, second.found, second.asked], [false, PROMPTS.length - (killAt - 1), killAt - 1, IDS.slice(killAt - 1)]);
      assert.deepEqual(finished(second.file), { labels: LABELS, broken: cut ? 1 : 0, whole: true });
      if (cut) assert.equal(second.file, `${whole(IDS.slice(0, killAt - 1))}${cut}\n${whole(IDS.slice(killAt - 1))}`, 'the cut line is ended before a record is added');
    }
    const shipped = runShipped(PROMPTS, '', killAt, WORDS);
    assert.deepEqual([shipped.killed, shipped.calls, shipped.file], [true, killAt, ''], 'as shipped a killed run leaves the file as it was');
  }
  assert.deepEqual([runShipped(PROMPTS, '', 0, WORDS).file, runRule(PROMPTS, '', 0, WORDS).file], [whole(IDS), whole(IDS)]);
  assert.deepEqual(finished(''), { labels: {}, broken: 0, whole: true });
  assert.deepEqual(finished(`${whole(['p01'])}${CUT}`), { labels: { p01: 'billing' }, broken: 1, whole: false });
  assert.deepEqual(finished('7\n[1]\n{"id": "a"}\nnull\n\n{"id": "a", "label": "x"}\n{"id": "a", "label": "y"}\n'), { labels: { a: 'y' }, broken: 4, whole: true }, 'only a record with an id and a label counts, and a later one replaces an earlier one');
  const practice = data.practice.lines.join('\n');
  assert.deepEqual([finished(practice, 't2').labels, finished(practice, 't1').labels, finished(practice, 't3').labels, finished(practice, null).labels, finished(practice).labels],
    [{ p03: 'refund', p01: 'invoice' }, { p01: 'billing', p02: 'login' }, {}, { p04: 'export' }, { p01: 'invoice', p02: 'login', p03: 'refund', p04: 'export' }]);
  assert.deepEqual([PROMPTS.length, lineOf('p01', 'billing')], [8, '{"id": "p01", "label": "billing"}'], 'the input is not changed, and a line is written as Python writes it');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-four seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'shippedKilled', 'shippedAgain', 'ruleKilled', 'ruleRead', 'ruleAgain', 'totals', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['8 prompts go to a teacher that is paid for every call. The first run of the job is killed during call 6',
    'It is killed during call 6, and the file has 0 labels',
    'The next run starts from the first prompt: 8 calls. That makes 14 calls for 8 labels, and 5 labels paid for twice',
    'The same kill leaves 5 labels in the file, and half a line',
    'It finds 5 labels, and 1 line that is no record, which counts as nothing',
    'So it asks for p06, p07 and p08 only: 3 calls. That makes 9 calls for 8 labels, and 0 paid for twice',
    'For t2 those are p03 and p01, and for t1 p01 and p02']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['8 prompts, and a first run that is killed during call 6', '  run 1: 6 calls, killed; the file has 0 labels', '  run 2: 8 calls; the file has 8 labels',
    '  14 calls for 8 labels: 5 labels were paid for twice', '  run 1: 6 calls, killed; the file has 5 labels and 1 line that is no record',
    '  run 2: 3 calls; the file has 8 labels and 1 line that is no record', '  9 calls for 8 labels: 0 labels were paid for twice',
    'labels: p01 billing, p02 login, p03 refund, p04 export, p05 billing, p06 login, p07 plan, p08 export']) assert.ok(output.includes(printed), printed);
  for (const printed of ['finished by t2: p03 refund, p01 invoice', 'finished by t1: p01 billing, p02 login', 'finished by t3: none']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('a call comes before its line, a run before the next one, and what shipped before the rule', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    for (const way of [now.shipped, now.rule]) {
      for (const row of [way.first, way.second]) {
        const asked = row.filter((entry) => entry.what !== 'none');
        for (let place = 1; place < asked.length; place += 1) assert.ok(asked[place - 1].shown >= asked[place].shown, `the calls of a run come one after another ${where}`);
      }
      if (way.second.some((entry) => entry.shown > 0)) assert.ok(way.first.every((entry) => entry.what === 'none' || entry.shown === 1), `the first run is over before the second starts ${where}`);
    }
    now.rule.between.forEach((line, place) => { if (line.shown > 0) assert.equal(now.rule.first[place].shown, 1, `a label is written after its call returned ${where}`); });
    now.rule.second.forEach((entry, place) => { if (entry.what === 'asked' && now.rule.after[place].shown > 0) assert.equal(entry.shown, 1, `and so in the second run ${where}`); });
    if (now.shipped.first.some((entry) => entry.shown > 0)) assert.ok(now.prompts.every((prompt) => prompt.shown === 1), `the prompts are on show before a call ${where}`);
    if (now.shipped.empty > 0) assert.equal(now.shipped.first[KILLED_AT - 1].shown, 1, `the kill comes before what it leaves ${where}`);
    if (now.shipped.after.some((line) => line.shown > 0)) assert.ok(now.shipped.second.every((entry) => entry.shown === 1), `as shipped the file is written when the run is done ${where}`);
    if (now.rule.first.some((entry) => entry.shown > 0)) assert.equal(now.shippedLine, 1, `the rule comes after what shipped ${where}`);
    if (now.rule.cut > 0) assert.equal(now.rule.first[KILLED_AT - 1].shown, 1, where);
    if (now.rule.found.some((entry) => entry.shown > 0)) assert.equal(now.rule.cut, 1, `the file is read after the kill ${where}`);
    if (now.rule.second.some((entry) => entry.shown > 0)) assert.deepEqual([now.rule.nothing, now.rule.found.filter((entry) => entry.has).every((entry) => entry.shown === 1)], [1, true], `the second run asks after it has read ${where}`);
    if (now.totalsLine > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.totalsLine, 1, where);
  }
  const read = scene(beatOf('ruleRead').start + 3.8);
  assert.deepEqual([read.rule.nothing, read.rule.second.filter((entry) => entry.shown > 0).length], [1, 0], 'reading the file has a step to itself');
});

test('the tiles are the calls and the lines of the runs, and red marks the kill and the cut line only', () => {
  const end = scene(timeline.duration);
  const asked = (row) => row.filter((entry) => entry.what === 'asked').map((entry) => entry.id);
  const killed = (row) => row.filter((entry) => entry.what === 'killed').map((entry) => entry.id);
  assert.deepEqual([asked(end.shipped.first), killed(end.shipped.first), asked(end.shipped.second)], [IDS.slice(0, 5), ['p06'], IDS]);
  assert.deepEqual([asked(end.rule.first), killed(end.rule.first), asked(end.rule.second)], [IDS.slice(0, 5), ['p06'], ['p06', 'p07', 'p08']]);
  assert.deepEqual(end.rule.found.filter((entry) => entry.has).map((entry) => entry.id), trace.rule.first.labels);
  const on = (lines) => lines.filter((line) => line.shown === 1).map((line) => line.id);
  assert.deepEqual([on(end.shipped.between), on(end.shipped.after), on(end.rule.between), on(end.rule.after)], [[], IDS, IDS.slice(0, 5), IDS]);
  assert.deepEqual([end.shipped.first.filter((entry) => entry.what !== 'none').length + asked(end.shipped.second).length, end.rule.first.filter((entry) => entry.what !== 'none').length + asked(end.rule.second).length],
    [trace.shipped.calls, trace.rule.calls], 'the tiles of the calls add up to the calls of the trace: 14 and 9');
  const { ctx, written, outlined, filled } = recorder();
  drawScene(ctx, end);
  const row = (y) => written.filter((entry) => entry.y === y + 15 && entry.x >= tileX(0)).map((entry) => entry.text);
  assert.deepEqual(row(ROWS.prompts), IDS);
  assert.deepEqual(row(ROWS.shipped.first), ['asked', 'asked', 'asked', 'asked', 'asked', 'killed']);
  assert.deepEqual(row(ROWS.shipped.between), ['nothing: the labels were in memory']);
  assert.deepEqual(row(ROWS.shipped.second), Array(8).fill('asked'));
  assert.deepEqual(row(ROWS.shipped.after), IDS.map((id) => LABELS[id]));
  assert.deepEqual(row(ROWS.rule.first), ['asked', 'asked', 'asked', 'asked', 'asked', 'killed']);
  assert.deepEqual(row(ROWS.rule.between), [...IDS.slice(0, 5).map((id) => LABELS[id]), 'cut off', 'counts as nothing']);
  assert.deepEqual(row(ROWS.rule.second), ['has it', 'has it', 'has it', 'has it', 'has it', 'asked', 'asked', 'asked']);
  assert.deepEqual(row(ROWS.rule.after), IDS.map((id) => LABELS[id]));
  const red = outlined.filter((rect) => rect.color === '#e2606c' && rect.y < 440);
  assert.deepEqual(red.map((rect) => [rect.x - 1, rect.y - 1]), [[tileX(5), ROWS.shipped.first], [tileX(5), ROWS.rule.first], [tileX(5), ROWS.rule.between]], 'three red outlines: the kill, twice, and the cut line');
  const edges = (color) => filled.filter((rect) => rect.color === color && rect.width === 4 && rect.y < 440).length;
  assert.deepEqual([edges('#f0b94b'), edges('#62d98a')], [5 + 8, 5 + 3], 'an amber edge on every call that returned as shipped, a green one with the rule');
});

test('the final scene holds both ways, the counts, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.shipped.empty, end.rule.cut, end.rule.nothing, end.shippedLine, end.ruleLine, end.totalsLine, end.practiceLine], [1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual([end.counts.shipped.calls, end.counts.shipped.twice, end.counts.rule.calls, end.counts.rule.twice], [14, 5, 9, 0]);
  assert.deepEqual(end.counts.rule.lines, [...IDS.slice(0, 5).map((id) => lineOf(id, LABELS[id])), CUT, ...IDS.slice(5).map((id) => lineOf(id, LABELS[id]))], 'the file at the end: five records, the cut line, three records');
  assert.deepEqual(end.practice, { t1: { p01: 'billing', p02: 'login' }, t2: { p03: 'refund', p01: 'invoice' }, broken: 1, whole: false });
  assert.deepEqual(end.prompts.map((prompt) => [prompt.id, prompt.label, prompt.shown]), IDS.map((id) => [id, LABELS[id], 1]));
});

test('every sampled moment is consistent: rows of eight, values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    const rows = [now.prompts, now.shipped.first, now.shipped.between, now.shipped.second, now.shipped.after, now.rule.first, now.rule.between, now.rule.found, now.rule.second, now.rule.after];
    for (const row of rows) assert.equal(row.length, 8);
    const values = [now.shipped.empty, now.rule.cut, now.rule.nothing, now.shippedLine, now.ruleLine, now.totalsLine, now.practiceLine, ...rows.flatMap((row) => row.map((entry) => entry.shown))];
    for (const value of values) assert.ok(value >= 0 && value <= 1);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index], `nothing is taken back at ${t}`));
    before = values;
  }
  const start = scene(0);
  assert.ok(start.prompts.every((prompt) => prompt.shown === 0) && start.shipped.first.every((entry) => entry.shown === 0));
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['prompt', 'as shipped', 'with the rule',
    'as shipped: 6 and 8 calls, 14 for 8 labels; 5 labels were paid for twice',
    'with the rule: 6 and 3 calls, 9 for 8 labels; 0 were paid for twice',
    'either way one call is lost with the kill: the one it came in',
    'practice: of the records of two teachers, only those of the named one count: p03 and p01 for t2',
    'a call, as shipped', 'a call, with the rule', 'killed, or cut off by the kill']) assert.ok(texts.includes(text), text);
  assert.deepEqual(['run 1 asks', 'file after it', 'run 2 asks'].map((text) => texts.filter((one) => one === text).length), [2, 4, 2], 'the four rows of each of the two ways');
  assert.deepEqual(['asked', 'killed', 'cut off', 'has it'].map((text) => texts.filter((one) => one === text).length), [5 + 8 + 5 + 3, 2, 1, 5]);
});

// ---------------------------------------------------------------- the motion
// The prompts and the calls drop into their rows; with the rule a label falls into the file out of its call as
// soon as the call returns, one after another; as shipped the whole file falls in at once, out of the second run,
// when that run is done; and reading the file, what it has falls into the second run.
const drawnAt = (seconds) => frame(W, H, scene, drawScene, seconds);
const WORDS_OF_LABELS = new Set(Object.values(LABELS));
const columnOf = (text) => IDS.findIndex((id, place) => within(text.x, tileX(place) + TILE / 2));

test('the prompts and the calls drop into their rows from just above', () => {
  const callRows = [ROWS.shipped.first, ROWS.shipped.second, ROWS.rule.first, ROWS.rule.second];
  for (const [kind, isOne, rows] of [['intro', (text) => IDS.includes(text.text), [ROWS.prompts]], ['shippedKilled', (text) => text.text === 'asked' || text.text === 'killed', callRows],
    ['shippedAgain', (text) => text.text === 'asked', callRows], ['ruleKilled', (text) => text.text === 'asked' || text.text === 'killed', callRows], ['ruleAgain', (text) => text.text === 'asked', callRows]]) {
    let dropping = 0;
    for (const t of momentsOf(timeline, kind)) {
      for (const text of drawnAt(t).texts.filter((item) => isOne(item) && columnOf(item) >= 0)) {
        const top = text.y - 15;
        const row = rows.find((y) => top >= y - DROP - 1e-9 && top <= y + 1e-9);
        assert.ok(row !== undefined, `${kind}: ${text.text} keeps within a drop of its row (${t})`);
        if (top < row - 1e-6) dropping += 1;
      }
    }
    assert.ok(dropping > 3, `${kind}: seen dropping in`);
  }
});

test('with the rule, a label falls into the file out of its call as soon as the call returns, one after another', () => {
  // [step, the row of the calls, the row of the file, the lines, the row above which a label is not of this file]
  for (const [kind, from, to, way, above] of [['ruleKilled', ROWS.rule.first, ROWS.rule.between, 'between', ROWS.shipped.after], ['ruleAgain', ROWS.rule.second, ROWS.rule.after, 'after', ROWS.rule.between]]) {
    let falling = 0;
    for (const t of momentsOf(timeline, kind)) {
      const now = scene(t);
      for (const text of drawnAt(t).texts.filter((item) => WORDS_OF_LABELS.has(item.text) && item.y - 15 > above + 1e-6)) {
        const top = text.y - 15;
        const place = columnOf(text);
        assert.ok(top >= from - 1e-9 && top <= to + 1e-9, `${kind}: ${text.text} keeps between its call and the file (${t})`);
        if (top > from + 1e-6 && top < to - 1e-6) {
          falling += 1;
          const call = way === 'between' ? now.rule.first[place] : now.rule.second[place];
          assert.equal(call.shown, 1, `${kind}: a label falls only out of a call that returned (${t})`);
        }
      }
      const falls = now.rule[way].filter((line) => line.fall > 0 && line.fall < 1).map((line) => IDS.indexOf(line.id));
      assert.ok(falls.length <= 2, `${kind}: one label after another (${t})`);
    }
    assert.ok(falling > 5, `${kind}: the labels are seen falling`);
  }
  let cutting = 0;
  for (const t of momentsOf(timeline, 'ruleKilled')) {
    for (const stroke of drawnAt(t).strokes.filter((item) => item.color === '#e2606c' && within(item.x - 1, tileX(KILLED_AT - 1)) && item.y - 1 > ROWS.rule.first + 1e-6)) {
      assert.ok(stroke.y - 1 <= ROWS.rule.between + 1e-9, 'the cut line falls out of the call of the kill into the file');
      if (stroke.y - 1 < ROWS.rule.between - 1e-6) cutting += 1;
    }
  }
  assert.ok(cutting > 2, 'the cut line is seen falling');
});

test('as shipped, the whole file falls in at once, out of the second run, when that run is done', () => {
  let falling = 0;
  for (const t of momentsOf(timeline, 'shippedAgain')) {
    const now = scene(t);
    const tops = drawnAt(t).texts.filter((item) => WORDS_OF_LABELS.has(item.text) && item.y - 15 < ROWS.rule.first).map((item) => item.y - 15);
    if (!tops.length) continue;
    assert.equal(tops.length, IDS.length, `every label at once (${t})`);
    assert.ok(tops.every((top) => within(top, tops[0])), `all at the same height (${t})`);
    assert.ok(tops[0] >= ROWS.shipped.second - 1e-9 && tops[0] <= ROWS.shipped.after + 1e-9, `between the second run and the file (${t})`);
    assert.ok(now.shipped.second.every((entry) => entry.shown === 1), `only when the second run is done (${t})`);
    if (tops[0] < ROWS.shipped.after - 1e-6) falling += 1;
  }
  assert.ok(falling > 3, 'the file is seen falling in');
});

test('reading the file, what it has falls into the second run', () => {
  let falling = 0;
  for (const t of momentsOf(timeline, 'ruleRead')) {
    for (const text of drawnAt(t).texts.filter((item) => item.text === 'has it')) {
      const top = text.y - 15;
      assert.ok(top >= ROWS.rule.between - 1e-9 && top <= ROWS.rule.second + 1e-9, `between the file and the second run (${t})`);
      assert.ok(trace.rule.first.labels.includes(IDS[columnOf(text)]), 'only under a line the file has');
      if (top < ROWS.rule.second - 1e-6) falling += 1;
    }
  }
  assert.ok(falling > 5, 'seen falling');
  assert.deepEqual(drawnAt(timeline.duration).texts.filter((item) => item.text === 'has it').map((item) => item.y - 15), Array(5).fill(ROWS.rule.second));
});
