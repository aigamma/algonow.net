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
// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further labeling jobs (alternate-inputs.json): six comments, c101 to c106,
// labeled for a moderation model, whose first run is killed during the fourth call while the line of c104 is written,
// cut off in its label; then eight search queries, q1 to q8, labeled by intent, whose first run is killed during the
// third call, the earliest the figure tells, and whose practice file ends with a whole line. Their traces
// (alternate-traces.json) are what the Python suite derives from the real functions on real files. The tests below
// hold each to what the lesson's own job is held to, against what is worked out here apart from the model: the label
// of each prompt found by trying each rule's word at every place of its text, the calls and the file of each way
// counted from the call of the kill, the records of the practice read by splitting each line at its quotes, and the
// captions and the texts of the figure written from those.
import { createHash } from 'node:crypto';
import { ease, lerp, ramp } from '../src/viz/lessonMotion.js';
import { PREFIX, FIELDS, FEWEST, MOST, FIRST_KILL, LATEST_KILL, RIGHT, LONGEST_LINE, PACE, LEFT, ROW_H, practiceLineOf, isCutRecord }
  from '../scenarios/resume-a-labeling-run-from-its-output-file/visuals/labelingResumeModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's job");
const FURTHER_LABELS = ['the comments', 'the queries'];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const beatIn = (replay, kind) => replay.timeline.beats.find((beat) => beat.kind === kind);
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', CELL_COLOR = '#151c2b';
const GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b', RED_COLOR = '#e2606c';
const TITLE = 'two runs of a labeling job, and what the file holds between them';
const NOTHING = 'nothing: the labels were in memory';
const TOTALS_TEXT = 'either way one call is lost with the kill: the one it came in';
const KEY_TEXTS = [['a call, as shipped', LEFT + 12, 463, DIM_COLOR], ['a call, with the rule', LEFT + 180, 463, DIM_COLOR], ['killed, or cut off by the kill', LEFT + 390, 463, DIM_COLOR]];
const joined = (values) => (values.length < 2 ? values.join('') : `${values.slice(0, -1).join(', ')} and ${values.at(-1)}`);
const close = (one, other, tolerance = 1e-6) => Math.abs(one - other) <= tolerance;
const centre = (place) => tileX(place) + TILE / 2;

// A record as json.dumps writes it, written out again: each name and each value between quotes, a colon and a space
// after each name, a comma and a space between the two.
const recordOf = (id, label) => `{"id": "${id}", "label": "${label}"}`;
// The label the stand-in gives a text, found another way: each rule in turn, its word looked for at every place of the
// text, both in capitals; a text that no rule's word is in is other.
const labelOf = (text, words) => {
  const upper = text.toUpperCase();
  const rule = words.find(([word]) => [...upper].some((_, place) => upper.slice(place, place + word.length) === word.toUpperCase()));
  return rule ? rule[1] : 'other';
};
// The records of a practice file, read another way: each line split at its quotes, as the limits let a line be only a
// whole record as json.dumps writes it, or the start of one cut off, which has no closing brace and is no record.
const recordsOf = (lines) => lines.filter((line) => line.endsWith('}')).map((line) => {
  const parts = line.split('"');
  return { id: parts[3], label: parts[7], teacher: parts.length > 9 ? parts[11] : null };
});
// For each teacher, the label of each id it recorded, a later record of an id in the place of the earlier one; the
// lines that are no record; and the file does not end with a whole line, as the lines are joined with a new line
// between two and none after the last, which is never empty.
const practiceOf = (lines) => {
  const records = recordsOf(lines);
  const by = (name) => Object.fromEntries(records.filter((record) => record.teacher === name).map((record) => [record.id, record.label]));
  return { t1: by('t1'), t2: by('t2'), broken: lines.length - records.length, whole: false };
};
// Everything the figure shows of a job, worked out here apart from the model: the label of each prompt; as shipped the
// first run makes the calls up to the one the kill came in and leaves the file as it was, empty, and the next run asks
// every prompt; with the rule the first run makes as many calls and leaves a record of each call before the kill, then
// the cut line, and the next run asks from the call of the kill on, so that the file ends with the records before the
// cut line, the cut line, and the rest; and the practice, read another way.
const worked = (input) => {
  const { prompts, words, killedAt: kill, cut, practice } = input;
  const count = prompts.length;
  const labels = prompts.map((prompt) => labelOf(prompt.text, words));
  const ids = prompts.map((prompt) => prompt.id);
  const records = ids.map((id, place) => recordOf(id, labels[place]));
  return {
    prompts: prompts.map((prompt, place) => ({ id: prompt.id, text: prompt.text, label: labels[place] })),
    killedAt: kill,
    cut,
    shipped: { first: { calls: kill, labels: 0 }, second: { calls: count, labels: count }, calls: kill + count, twice: kill - 1 },
    rule: { first: { calls: kill, labels: ids.slice(0, kill - 1), broken: 1, whole: false },
      second: { calls: count - kill + 1, asked: ids.slice(kill - 1), labels: count, broken: 1, whole: true },
      calls: count + 1, twice: 0, lines: [...records.slice(0, kill - 1), cut, ...records.slice(kill - 1)] },
    practice: practiceOf(practice.lines),
  };
};
const traceHolds = (built, input, label) => assert.deepEqual(built, worked(input), `${label}: the trace is the two ways, worked out another way`);
// What the captions and the lines claim of a job, held to what is worked out here.
const claimsHold = (input, label) => {
  const w = worked(input);
  const count = w.prompts.length;
  const kill = w.killedAt;
  // "8 prompts go to a teacher that is paid for every call. The first run of the job is killed during call 6": of 4 to
  // 8 prompts, a call before the last, so that the next run with the rule asks two prompts or more, and the third or
  // later, so that as shipped two labels or more are paid for twice, as the captions count them.
  assert.ok(count >= FEWEST && count <= MOST && kill >= FIRST_KILL && kill <= count - 1, `${label}: a kill during a call from the third to the one before the last`);
  assert.ok(w.shipped.twice >= 2 && w.rule.second.calls >= 2, `${label}: labels paid for twice, and calls of the next run, in the plural`);
  // "The same kill leaves 5 labels in the file, and half a line": the cut line is the start of the record of the call
  // the kill came in, cut before its end, so that it holds no closing brace and is read as no record: "1 line that is
  // no record, which counts as nothing".
  const record = recordOf(w.prompts[kill - 1].id, w.prompts[kill - 1].label);
  assert.ok(w.cut.length > 0 && w.cut.length < record.length && record.startsWith(w.cut) && !w.cut.includes('}'), `${label}: the cut line is the start of the record of the call of the kill`);
  // "So it asks for p06, p07 and p08 only": the ids from the call of the kill on, each given once.
  assert.equal(new Set(w.prompts.map((prompt) => prompt.id)).size, count, `${label}: each id once`);
  // "The call that the kill came in is lost either way. Every label before it is paid for once with the rule, and
  // twice as shipped": each way makes one call more than it has labels, and those paid for twice besides.
  assert.deepEqual([w.shipped.calls - count - w.shipped.twice, w.rule.calls - count - w.rule.twice, w.shipped.twice, w.rule.twice], [1, 1, kill - 1, 0], `${label}: one call lost either way`);
  // "Practice variation: a newer teacher takes over, and only its records count. For t2 those are p03 and p01, and for
  // t1 p01 and p02": every record of t1 before every record of t2, and two ids or more for t2, in the plural.
  const teachers = recordsOf(input.practice.lines).map((one) => one.teacher);
  assert.ok(teachers.includes('t1') && teachers.indexOf('t2') > teachers.lastIndexOf('t1'), `${label}: the records of t1 and then those of t2`);
  assert.ok(Object.keys(w.practice.t2).length >= 2, `${label}: two ids or more for t2`);
};
// The eight captions, written here from what is worked out.
const captionsFor = (input) => {
  const w = worked(input);
  return [
    `${w.prompts.length} prompts go to a teacher that is paid for every call. The first run of the job is killed during call ${w.killedAt}.`,
    `As shipped, the labels are kept in memory until the run is done. It is killed during call ${w.shipped.first.calls}, and the file has ${w.shipped.first.labels} labels.`,
    `The next run starts from the first prompt: ${w.shipped.second.calls} calls. That makes ${w.shipped.calls} calls for ${w.shipped.second.labels} labels, and ${w.shipped.twice} labels paid for twice.`,
    `With the rule, every label is written as it arrives. The same kill leaves ${w.rule.first.labels.length} labels in the file, and half a line.`,
    `The next run reads the file first. It finds ${w.rule.first.labels.length} labels, and ${w.rule.first.broken} line that is no record, which counts as nothing.`,
    `So it asks for ${joined(w.rule.second.asked)} only: ${w.rule.second.calls} calls. That makes ${w.rule.calls} calls for ${w.rule.second.labels} labels, and ${w.rule.twice} paid for twice.`,
    'The call that the kill came in is lost either way. Every label before it is paid for once with the rule, and twice as shipped.',
    `Practice variation: a newer teacher takes over, and only its records count. For t2 those are ${joined(Object.keys(w.practice.t2))}, and for t1 ${joined(Object.keys(w.practice.t1))}.`,
  ];
};
const shippedLineOf = (w) => `as shipped: ${w.shipped.first.calls} and ${w.shipped.second.calls} calls, ${w.shipped.calls} for ${w.shipped.second.labels} labels; ${w.shipped.twice} labels were paid for twice`;
const ruleLineOf = (w) => `with the rule: ${w.rule.first.calls} and ${w.rule.second.calls} calls, ${w.rule.calls} for ${w.rule.second.labels} labels; ${w.rule.twice} were paid for twice`;
const practiceTextOf = (w) => `practice: of the records of two teachers, only those of the named one count: ${joined(Object.keys(w.practice.t2))} for t2`;
// Every text of the finished picture, written here from what is worked out: what it says, where it stands, its colour.
const finishedTextsFor = (input) => {
  const w = worked(input);
  const kill = w.killedAt;
  const out = [[TITLE, LEFT, 30, INK_COLOR], ['prompt', LEFT, ROWS.prompts + 15, INK_COLOR]];
  w.prompts.forEach((prompt, place) => out.push([prompt.id, centre(place), ROWS.prompts + 15, INK_COLOR]));
  for (const [rows, color, name] of [[ROWS.shipped, AMBER_COLOR, 'as shipped'], [ROWS.rule, GREEN_COLOR, 'with the rule']]) {
    out.push([name, LEFT, rows.first - 12, color], ['run 1 asks', LEFT + 12, rows.first + 15, DIM_COLOR], ['file after it', LEFT + 12, rows.between + 15, DIM_COLOR],
      ['run 2 asks', LEFT + 12, rows.second + 15, DIM_COLOR], ['file after it', LEFT + 12, rows.after + 15, DIM_COLOR]);
    for (let place = 0; place < kill - 1; place += 1) out.push(['asked', centre(place), rows.first + 15, INK_COLOR]);
    out.push(['killed', centre(kill - 1), rows.first + 15, RED_COLOR]);
    w.prompts.forEach((prompt, place) => out.push([prompt.label, centre(place), rows.after + 15, INK_COLOR]));
  }
  out.push([NOTHING, tileX(0) + 6, ROWS.shipped.between + 15, RED_COLOR]);
  w.prompts.forEach((prompt, place) => out.push(['asked', centre(place), ROWS.shipped.second + 15, INK_COLOR]));
  w.prompts.slice(0, kill - 1).forEach((prompt, place) => out.push([prompt.label, centre(place), ROWS.rule.between + 15, INK_COLOR], ['has it', centre(place), ROWS.rule.second + 15, DIM_COLOR]));
  out.push(['cut off', centre(kill - 1), ROWS.rule.between + 15, RED_COLOR]);
  for (let place = kill - 1; place < w.prompts.length; place += 1) out.push(['asked', centre(place), ROWS.rule.second + 15, INK_COLOR]);
  out.push(['counts as nothing', tileX(kill) + 6, ROWS.rule.between + 15, RED_COLOR],
    [shippedLineOf(w), LEFT, 378, RED_COLOR], [ruleLineOf(w), LEFT, 396, GREEN_COLOR], [TOTALS_TEXT, LEFT, 414, INK_COLOR], [practiceTextOf(w), LEFT, 432, AMBER_COLOR], ...KEY_TEXTS);
  return out;
};
// Where a tile of a moment stands: a prompt or a call dropping into its row from DROP above, a line falling into the
// file out of the row above it.
const droppedTo = (entry, row) => row - DROP * (1 - ease(entry.drop));
const fellTo = (entry, from, to) => lerp(from, to, ease(entry.fall));
// Every text of a moment, from its scene, in the order it is drawn: what it says, where, its colour, how solid, how it
// is aligned and its size. The label of each way shows with the first call of its first run, and that of its second
// run with the first call, or with the first line read, of the second; a call's word rides on its tile as it drops,
// and a label on its line as it falls.
const textsAt = (now, input) => {
  const w = worked(input);
  const kill = w.killedAt;
  const out = [];
  const say = (alpha, text, x, y, color, align = 'left', size = 10.5) => { if (alpha > 0) out.push([text, x, y, color, alpha, align, size]); };
  say(1, TITLE, LEFT, 30, INK_COLOR, 'left', 13);
  say(now.prompts[0].shown, 'prompt', LEFT, ROWS.prompts + 15, INK_COLOR);
  now.prompts.forEach((entry, place) => say(entry.shown, w.prompts[place].id, centre(place), droppedTo(entry, ROWS.prompts) + 15, INK_COLOR, 'center'));
  const panel = (way, rows, color, name, ruled) => {
    const started = Math.max(...way.first.map((entry) => entry.shown));
    const again = Math.max(...way.second.map((entry) => entry.shown), ...(ruled ? way.found.map((entry) => entry.shown) : [0]));
    say(started, name, LEFT, rows.first - 12, color);
    say(started, 'run 1 asks', LEFT + 12, rows.first + 15, DIM_COLOR);
    say(started, 'file after it', LEFT + 12, rows.between + 15, DIM_COLOR);
    say(again, 'run 2 asks', LEFT + 12, rows.second + 15, DIM_COLOR);
    say(again, 'file after it', LEFT + 12, rows.after + 15, DIM_COLOR);
    way.first.forEach((entry, place) => {
      if (place < kill - 1) say(entry.shown, 'asked', centre(place), droppedTo(entry, rows.first) + 15, INK_COLOR, 'center');
      if (place === kill - 1) say(entry.shown, 'killed', centre(place), droppedTo(entry, rows.first) + 15, RED_COLOR, 'center');
    });
    if (ruled) {
      way.between.forEach((entry, place) => { if (place < kill - 1) say(entry.shown, w.prompts[place].label, centre(place), fellTo(entry, rows.first, rows.between) + 15, INK_COLOR, 'center'); });
      say(way.cut, 'cut off', centre(kill - 1), lerp(rows.first, rows.between, ease(way.cutFall)) + 15, RED_COLOR, 'center');
      way.found.forEach((entry, place) => { if (place < kill - 1) say(entry.shown, 'has it', centre(place), fellTo(entry, rows.between, rows.second) + 15, DIM_COLOR, 'center'); });
    } else {
      say(way.empty, NOTHING, tileX(0) + 6, rows.between + 15, RED_COLOR);
    }
    way.second.forEach((entry, place) => { if (!ruled || place >= kill - 1) say(entry.shown, 'asked', centre(place), droppedTo(entry, rows.second) + 15, INK_COLOR, 'center'); });
    way.after.forEach((entry, place) => say(entry.shown, w.prompts[place].label, centre(place), fellTo(entry, rows.second, rows.after) + 15, INK_COLOR, 'center'));
  };
  panel(now.shipped, ROWS.shipped, AMBER_COLOR, 'as shipped', false);
  panel(now.rule, ROWS.rule, GREEN_COLOR, 'with the rule', true);
  say(now.rule.nothing, 'counts as nothing', tileX(kill) + 6, ROWS.rule.between + 15, RED_COLOR);
  say(now.shippedLine, shippedLineOf(w), LEFT, 378, RED_COLOR);
  say(now.ruleLine, ruleLineOf(w), LEFT, 396, GREEN_COLOR);
  say(now.totalsLine, TOTALS_TEXT, LEFT, 414, INK_COLOR);
  say(now.practiceLine, practiceTextOf(w), LEFT, 432, AMBER_COLOR);
  for (const [text, x, y, color] of KEY_TEXTS) say(1, text, x, y, color);
  return out;
};
// Every rectangle of a moment but the background, from its scene, in the order it is drawn: each prompt, call and line
// as a tile where it stands, each call that returned with a band at its left edge in the colour of its way, and the
// key.
const rectsAt = (now, input) => {
  const kill = worked(input).killedAt;
  const out = [];
  const rect = (alpha, x, y, wide, high, color) => out.push([micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  const tile = (alpha, x, y, band) => { if (alpha <= 0) return; rect(alpha, x, y, TILE, ROW_H, CELL_COLOR); if (band) rect(alpha, x, y, 4, ROW_H, band); };
  now.prompts.forEach((entry, place) => tile(entry.shown, tileX(place), droppedTo(entry, ROWS.prompts), null));
  for (const [way, rows, color, ruled] of [[now.shipped, ROWS.shipped, AMBER_COLOR, false], [now.rule, ROWS.rule, GREEN_COLOR, true]]) {
    way.first.forEach((entry, place) => { if (place < kill - 1) tile(entry.shown, tileX(place), droppedTo(entry, rows.first), color); });
    if (ruled) way.between.forEach((entry, place) => { if (place < kill - 1) tile(entry.shown, tileX(place), fellTo(entry, rows.first, rows.between), null); });
    way.second.forEach((entry, place) => { if (!ruled || place >= kill - 1) tile(entry.shown, tileX(place), droppedTo(entry, rows.second), color); });
    way.after.forEach((entry, place) => tile(entry.shown, tileX(place), fellTo(entry, rows.second, rows.after), null));
  }
  rect(1, LEFT, 452, 4, 14, AMBER_COLOR);
  rect(1, LEFT + 168, 452, 4, 14, GREEN_COLOR);
  return out;
};
// Every outline of a moment: around the call the kill came in, in the first run of each way, as it drops; around the
// cut line, with the rule, as it falls into the file; and the one of the key.
const strokesAt = (now, input) => {
  const kill = worked(input).killedAt;
  const out = [];
  const outline = (alpha, x, y) => { if (alpha > 0) out.push([micro(x + 1), micro(y + 1), micro(TILE - 2), micro(ROW_H - 2), RED_COLOR, micro(alpha)]); };
  outline(now.shipped.first[kill - 1].shown, tileX(kill - 1), droppedTo(now.shipped.first[kill - 1], ROWS.shipped.first));
  outline(now.rule.first[kill - 1].shown, tileX(kill - 1), droppedTo(now.rule.first[kill - 1], ROWS.rule.first));
  outline(now.rule.cut, tileX(kill - 1), lerp(ROWS.rule.first, ROWS.rule.between, ease(now.rule.cutFall)));
  out.push([LEFT + 359, 453, 21, 13, RED_COLOR, 1]);
  return out;
};
const byTexts = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
const sameTexts = (drawn, wanted, what) => {
  const got = drawn.map((item) => [item.text, item.x, item.y, item.color, item.alpha]).sort(byTexts);
  const want = wanted.map((item) => [...item, 1]).sort(byTexts);
  assert.deepEqual(got.map(([text, , , color, alpha]) => [text, color, alpha]), want.map(([text, , , color, alpha]) => [text, color, alpha]), `${what}: the texts, their colours, how solid`);
  got.forEach(([text, x, y], index) => assert.ok(close(x, want[index][1]) && close(y, want[index][2]), `${what}: "${text}" stands at ${want[index][1]}, ${want[index][2]}`));
};
const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const textBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  const left = item.align === 'center' ? item.x - across / 2 : (item.align === 'right' ? item.x - across : item.x);
  return { text: item.text, x: item.x, y: item.y, align: item.align, left, right: left + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// The marks of a frame as boxes: every tile, band and mark of the key, and every outline with the width of its line
// (2 px); but the background.
const marksOf = (drawn) => [
  ...drawn.rects.filter((rect) => rect.color !== BG_COLOR && rect.alpha > 0 && rect.w > 0 && rect.h > 0)
    .map((rect) => ({ what: `a mark at ${rect.x}, ${rect.y}`, left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h })),
  ...drawn.strokes.filter((stroke) => stroke.alpha > 0 && stroke.w > 0).map((stroke) => ({ what: `an outline at ${stroke.x}, ${stroke.y}`,
    left: stroke.x - 1, right: stroke.x + stroke.w + 1, top: stroke.y - 1, bottom: stroke.y + stroke.h + 1 })),
];
// A text written on a tile of its own, or inside the outline around it: centred on it, from its top to its foot within
// it, and 4 px clear of its sides.
const ownMark = (box, mark) => box.align === 'center' && close(box.x, (mark.left + mark.right) / 2) && mark.top <= box.top && box.bottom <= mark.bottom
  && box.left >= mark.left + 4 - 1e-9 && box.right <= mark.right - 4 + 1e-9;
// At the moments given, every text and every mark keeps on the canvas, every text within the right edge of the tiles,
// and no two texts touch, nor a text a mark but one it is written on. That holds where the figure rests, at the end of
// each step. In motion a call drops into its row from 12 px above, over the foot of the row above it, and a line
// falls into the file through the rows between; so at every moment only the texts that stand where the finished
// picture has them are held apart (settled).
const keepsApart = (replay, what, moments, { settled = false } = {}) => {
  const places = new Set(finishedTextsFor(replay.data).map(([text, x, y]) => `${text}|${micro(x)}|${micro(y)}`));
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(textBox);
    const marks = marksOf(drawn);
    for (const box of [...boxes, ...marks]) if (!onCanvas(box)) assert.fail(`${what} at ${moment.toFixed(2)}: ${box.text ?? box.what} on the canvas`);
    for (const box of boxes) if (box.right > RIGHT + 1e-9) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" ends at ${box.right}, past ${RIGHT}`);
    const held = settled ? boxes.filter((box) => places.has(`${box.text}|${micro(box.x)}|${micro(box.y)}`)) : boxes;
    held.forEach((one, index) => held.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    if (settled) continue;
    for (const box of boxes) {
      for (const mark of marks) if (!ownMark(box, mark) && !clear(box, mark)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of ${mark.what}`);
    }
  }
};
const everyTenth = (replay) => Array.from({ length: Math.floor(replay.timeline.duration * 10) + 1 }, (_, step) => Math.min(step / 10, replay.timeline.duration));
const stepEnds = (replay) => replay.timeline.beats.map((beat) => beat.start + beat.duration - 1e-6);
// Every frame, every 0.1 s, as the list of what drawScene does to the canvas, numbers to six decimals: its digest.
const digestOf = (replay) => {
  const hash = createHash('sha256');
  for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) {
    const calls = [];
    const state = {};
    const ctx = new Proxy({}, {
      get: (target, name) => (name === 'canvas' ? { width: W, height: H }
        : (Object.hasOwn(state, name) ? state[name] : (...args) => { calls.push(`${String(name)}(${args.map((x) => (typeof x === 'number' ? x.toFixed(6) : JSON.stringify(x))).join(',')})`); })),
      set: (target, name, value) => { state[name] = value; calls.push(`${String(name)}=${JSON.stringify(value)}`); return true; },
    });
    drawScene(ctx, replay.at(t));
    hash.update(`${calls.join(';')}\n`);
  }
  return hash.digest('hex');
};
// The order of the steps at every sampled moment, as the lesson's own job is held to it above: the calls of a run one
// after another, a run over before the next starts, a label written only after its call returned, the prompts before
// a call, the kill before what it leaves, as shipped the file written when the second run is done, what shipped before
// the rule, the file read after the kill and before the second run asks, and each line after the one above it; and at
// the end of each step what that step has shown.
const orderHolds = (replay) => {
  const { label, timeline: laid, trace: built } = replay;
  const kill = built.killedAt;
  for (let t = 0; t <= laid.duration + 1e-9; t += 0.05) {
    const now = replay.at(t);
    const where = `${label} at ${t.toFixed(2)}`;
    for (const way of [now.shipped, now.rule]) {
      for (const row of [way.first, way.second]) {
        const asked = row.filter((entry) => entry.what !== 'none');
        for (let place = 1; place < asked.length; place += 1) assert.ok(asked[place - 1].shown >= asked[place].shown, `the calls of a run come one after another, ${where}`);
      }
      if (way.second.some((entry) => entry.shown > 0)) assert.ok(way.first.every((entry) => entry.what === 'none' || entry.shown === 1), `the first run is over before the second starts, ${where}`);
    }
    now.rule.between.forEach((line, place) => { if (line.shown > 0) assert.equal(now.rule.first[place].shown, 1, `a label is written after its call returned, ${where}`); });
    now.rule.second.forEach((entry, place) => { if (entry.what === 'asked' && now.rule.after[place].shown > 0) assert.equal(entry.shown, 1, `and so in the second run, ${where}`); });
    if (now.shipped.first.some((entry) => entry.shown > 0)) assert.ok(now.prompts.every((prompt) => prompt.shown === 1), `the prompts are on show before a call, ${where}`);
    if (now.shipped.empty > 0) assert.equal(now.shipped.first[kill - 1].shown, 1, `the kill comes before what it leaves, ${where}`);
    if (now.shipped.after.some((line) => line.shown > 0)) assert.ok(now.shipped.second.every((entry) => entry.shown === 1), `as shipped the file is written when the run is done, ${where}`);
    if (now.rule.first.some((entry) => entry.shown > 0)) assert.equal(now.shippedLine, 1, `the rule comes after what shipped, ${where}`);
    if (now.rule.cut > 0) assert.equal(now.rule.first[kill - 1].shown, 1, where);
    if (now.rule.found.some((entry) => entry.shown > 0)) assert.equal(now.rule.cut, 1, `the file is read after the kill, ${where}`);
    if (now.rule.second.some((entry) => entry.shown > 0)) assert.deepEqual([now.rule.nothing, now.rule.found.filter((entry) => entry.has).every((entry) => entry.shown === 1)], [1, true], `the second run asks after it has read, ${where}`);
    if (now.totalsLine > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.totalsLine, 1, where);
  }
  const read = replay.at(beatIn(replay, 'ruleRead').start + 3.8);
  assert.deepEqual([read.rule.nothing, read.rule.second.filter((entry) => entry.shown > 0).length], [1, 0], `${label}: reading the file has a step to itself`);
  const all = (row) => row.every((entry) => entry.shown === 1);
  const none = (row) => row.every((entry) => entry.shown === 0);
  const some = (row) => (all(row) ? 'all' : (none(row) ? 'none' : 'some'));
  const calling = (row) => row.filter((entry) => entry.what !== 'none');
  const kept = (row) => row.filter((entry, place) => place < kill - 1);
  assert.deepEqual(laid.beats.map((beat) => {
    const now = replay.at(beat.start + beat.duration - 1e-6);
    return [some(now.prompts), some(calling(now.shipped.first)), now.shipped.empty, some(calling(now.shipped.second)), some(now.shipped.after), now.shippedLine > 0,
      some(calling(now.rule.first)), some(kept(now.rule.between)), now.rule.cut, some(kept(now.rule.found)), now.rule.nothing, some(calling(now.rule.second)), some(now.rule.after),
      now.ruleLine, now.totalsLine, now.practiceLine];
  }), [
    ['all', 'none', 0, 'none', 'none', false, 'none', 'none', 0, 'none', 0, 'none', 'none', 0, 0, 0],
    ['all', 'all', 1, 'none', 'none', false, 'none', 'none', 0, 'none', 0, 'none', 'none', 0, 0, 0],
    ['all', 'all', 1, 'all', 'all', true, 'none', 'none', 0, 'none', 0, 'none', 'none', 0, 0, 0],
    ['all', 'all', 1, 'all', 'all', true, 'all', 'all', 1, 'none', 0, 'none', 'none', 0, 0, 0],
    ['all', 'all', 1, 'all', 'all', true, 'all', 'all', 1, 'all', 1, 'none', 'some', 0, 0, 0],
    ['all', 'all', 1, 'all', 'all', true, 'all', 'all', 1, 'all', 1, 'all', 'all', 1, 0, 0],
    ['all', 'all', 1, 'all', 'all', true, 'all', 'all', 1, 'all', 1, 'all', 'all', 1, 1, 0],
    ['all', 'all', 1, 'all', 'all', true, 'all', 'all', 1, 'all', 1, 'all', 'all', 1, 1, 1],
  ], `${label}: what each step has shown at its end`);
};
// The motion, as the lesson's own figure is held to it above: the prompts and the calls drop into their rows from just
// above; with the rule a label falls into the file out of its call as soon as the call returns, one after another, and
// the cut line falls out of the call of the kill; as shipped the whole file falls in at once, out of the second run,
// when that run is done; and reading the file, what it has falls into the second run.
const motionHolds = (replay) => {
  const { label, timeline: laid, trace: built } = replay;
  const ids = built.prompts.map((prompt) => prompt.id);
  const words = new Set(built.prompts.map((prompt) => prompt.label));
  const kill = built.killedAt;
  const column = (text) => ids.findIndex((id, place) => within(text.x, centre(place)));
  const callRows = [ROWS.shipped.first, ROWS.shipped.second, ROWS.rule.first, ROWS.rule.second];
  for (const [kind, isOne, rows] of [['intro', (text) => ids.includes(text.text), [ROWS.prompts]], ['shippedKilled', (text) => text.text === 'asked' || text.text === 'killed', callRows],
    ['shippedAgain', (text) => text.text === 'asked', callRows], ['ruleKilled', (text) => text.text === 'asked' || text.text === 'killed', callRows], ['ruleAgain', (text) => text.text === 'asked', callRows]]) {
    let dropping = 0;
    for (const t of momentsOf(laid, kind)) {
      for (const text of drawnFor(replay, t).texts.filter((item) => isOne(item) && column(item) >= 0)) {
        const top = text.y - 15;
        const row = rows.find((y) => top >= y - DROP - 1e-9 && top <= y + 1e-9);
        assert.ok(row !== undefined, `${label}, ${kind}: ${text.text} keeps within a drop of its row (${t.toFixed(2)})`);
        if (top < row - 1e-6) dropping += 1;
      }
    }
    assert.ok(dropping > 3, `${label}, ${kind}: seen dropping in`);
  }
  // [step, the row of the calls, the row of the file, the lines, the row above which a label is not of this file]
  for (const [kind, from, to, way, above] of [['ruleKilled', ROWS.rule.first, ROWS.rule.between, 'between', ROWS.shipped.after], ['ruleAgain', ROWS.rule.second, ROWS.rule.after, 'after', ROWS.rule.between]]) {
    let falling = 0;
    for (const t of momentsOf(laid, kind)) {
      const now = replay.at(t);
      for (const text of drawnFor(replay, t).texts.filter((item) => words.has(item.text) && item.y - 15 > above + 1e-6)) {
        const top = text.y - 15;
        const place = column(text);
        assert.ok(top >= from - 1e-9 && top <= to + 1e-9, `${label}, ${kind}: ${text.text} keeps between its call and the file (${t.toFixed(2)})`);
        if (top > from + 1e-6 && top < to - 1e-6) {
          falling += 1;
          const call = way === 'between' ? now.rule.first[place] : now.rule.second[place];
          assert.equal(call.shown, 1, `${label}, ${kind}: a label falls only out of a call that returned (${t.toFixed(2)})`);
        }
      }
      assert.ok(now.rule[way].filter((line) => line.fall > 0 && line.fall < 1).length <= 2, `${label}, ${kind}: one label after another (${t.toFixed(2)})`);
    }
    assert.ok(falling > 5, `${label}, ${kind}: the labels are seen falling`);
  }
  let cutting = 0;
  for (const t of momentsOf(laid, 'ruleKilled')) {
    for (const stroke of drawnFor(replay, t).strokes.filter((item) => item.color === RED_COLOR && within(item.x - 1, tileX(kill - 1)) && item.y - 1 > ROWS.rule.first + 1e-6)) {
      assert.ok(stroke.y - 1 <= ROWS.rule.between + 1e-9, `${label}: the cut line falls out of the call of the kill into the file`);
      if (stroke.y - 1 < ROWS.rule.between - 1e-6) cutting += 1;
    }
  }
  assert.ok(cutting > 2, `${label}: the cut line is seen falling`);
  let filing = 0;
  for (const t of momentsOf(laid, 'shippedAgain')) {
    const now = replay.at(t);
    const tops = drawnFor(replay, t).texts.filter((item) => words.has(item.text) && item.y - 15 < ROWS.rule.first).map((item) => item.y - 15);
    if (!tops.length) continue;
    assert.equal(tops.length, ids.length, `${label}: every label at once (${t.toFixed(2)})`);
    assert.ok(tops.every((top) => within(top, tops[0])), `${label}: all at the same height (${t.toFixed(2)})`);
    assert.ok(tops[0] >= ROWS.shipped.second - 1e-9 && tops[0] <= ROWS.shipped.after + 1e-9, `${label}: between the second run and the file (${t.toFixed(2)})`);
    assert.ok(now.shipped.second.every((entry) => entry.shown === 1), `${label}: only when the second run is done (${t.toFixed(2)})`);
    if (tops[0] < ROWS.shipped.after - 1e-6) filing += 1;
  }
  assert.ok(filing > 3, `${label}: the file is seen falling in`);
  let reading = 0;
  for (const t of momentsOf(laid, 'ruleRead')) {
    for (const text of drawnFor(replay, t).texts.filter((item) => item.text === 'has it')) {
      const top = text.y - 15;
      assert.ok(top >= ROWS.rule.between - 1e-9 && top <= ROWS.rule.second + 1e-9, `${label}: between the file and the second run (${t.toFixed(2)})`);
      assert.ok(built.rule.first.labels.includes(ids[column(text)]), `${label}: only under a line the file has`);
      if (top < ROWS.rule.second - 1e-6) reading += 1;
    }
  }
  assert.ok(reading > 5, `${label}: what the file has is seen falling`);
  assert.deepEqual(drawnFor(replay, laid.duration).texts.filter((item) => item.text === 'has it').map((item) => item.y - 15), Array(kill - 1).fill(ROWS.rule.second), label);
};

const PUBLISHED = [
  "8 prompts go to a teacher that is paid for every call. The first run of the job is killed during call 6.",
  "As shipped, the labels are kept in memory until the run is done. It is killed during call 6, and the file has 0 labels.",
  "The next run starts from the first prompt: 8 calls. That makes 14 calls for 8 labels, and 5 labels paid for twice.",
  "With the rule, every label is written as it arrives. The same kill leaves 5 labels in the file, and half a line.",
  "The next run reads the file first. It finds 5 labels, and 1 line that is no record, which counts as nothing.",
  "So it asks for p06, p07 and p08 only: 3 calls. That makes 9 calls for 8 labels, and 0 paid for twice.",
  "The call that the kill came in is lost either way. Every label before it is paid for once with the rule, and twice as shipped.",
  "Practice variation: a newer teacher takes over, and only its records count. For t2 those are p03 and p01, and for t1 p01 and p02.",
];
const PUBLISHED_TEXTS = [
  ["two runs of a labeling job, and what the file holds between them",28,30,"#e9edf6"],
  ["prompt",28,71,"#e9edf6"],
  ["p01",214,71,"#e9edf6"],
  ["p02",304,71,"#e9edf6"],
  ["p03",394,71,"#e9edf6"],
  ["p04",484,71,"#e9edf6"],
  ["p05",574,71,"#e9edf6"],
  ["p06",664,71,"#e9edf6"],
  ["p07",754,71,"#e9edf6"],
  ["p08",844,71,"#e9edf6"],
  ["as shipped",28,106,"#f0b94b"],
  ["run 1 asks",40,133,"#9aa5bd"],
  ["file after it",40,159,"#9aa5bd"],
  ["run 2 asks",40,185,"#9aa5bd"],
  ["file after it",40,211,"#9aa5bd"],
  ["asked",214,133,"#e9edf6"],
  ["asked",304,133,"#e9edf6"],
  ["asked",394,133,"#e9edf6"],
  ["asked",484,133,"#e9edf6"],
  ["asked",574,133,"#e9edf6"],
  ["killed",664,133,"#e2606c"],
  ["nothing: the labels were in memory",178,159,"#e2606c"],
  ["asked",214,185,"#e9edf6"],
  ["asked",304,185,"#e9edf6"],
  ["asked",394,185,"#e9edf6"],
  ["asked",484,185,"#e9edf6"],
  ["asked",574,185,"#e9edf6"],
  ["asked",664,185,"#e9edf6"],
  ["asked",754,185,"#e9edf6"],
  ["asked",844,185,"#e9edf6"],
  ["billing",214,211,"#e9edf6"],
  ["login",304,211,"#e9edf6"],
  ["refund",394,211,"#e9edf6"],
  ["export",484,211,"#e9edf6"],
  ["billing",574,211,"#e9edf6"],
  ["login",664,211,"#e9edf6"],
  ["plan",754,211,"#e9edf6"],
  ["export",844,211,"#e9edf6"],
  ["with the rule",28,240,"#62d98a"],
  ["run 1 asks",40,267,"#9aa5bd"],
  ["file after it",40,293,"#9aa5bd"],
  ["run 2 asks",40,319,"#9aa5bd"],
  ["file after it",40,345,"#9aa5bd"],
  ["asked",214,267,"#e9edf6"],
  ["asked",304,267,"#e9edf6"],
  ["asked",394,267,"#e9edf6"],
  ["asked",484,267,"#e9edf6"],
  ["asked",574,267,"#e9edf6"],
  ["killed",664,267,"#e2606c"],
  ["billing",214,293,"#e9edf6"],
  ["login",304,293,"#e9edf6"],
  ["refund",394,293,"#e9edf6"],
  ["export",484,293,"#e9edf6"],
  ["billing",574,293,"#e9edf6"],
  ["cut off",664,293,"#e2606c"],
  ["has it",214,319,"#9aa5bd"],
  ["has it",304,319,"#9aa5bd"],
  ["has it",394,319,"#9aa5bd"],
  ["has it",484,319,"#9aa5bd"],
  ["has it",574,319,"#9aa5bd"],
  ["asked",664,319,"#e9edf6"],
  ["asked",754,319,"#e9edf6"],
  ["asked",844,319,"#e9edf6"],
  ["billing",214,345,"#e9edf6"],
  ["login",304,345,"#e9edf6"],
  ["refund",394,345,"#e9edf6"],
  ["export",484,345,"#e9edf6"],
  ["billing",574,345,"#e9edf6"],
  ["login",664,345,"#e9edf6"],
  ["plan",754,345,"#e9edf6"],
  ["export",844,345,"#e9edf6"],
  ["counts as nothing",718,293,"#e2606c"],
  ["as shipped: 6 and 8 calls, 14 for 8 labels; 5 labels were paid for twice",28,378,"#e2606c"],
  ["with the rule: 6 and 3 calls, 9 for 8 labels; 0 were paid for twice",28,396,"#62d98a"],
  ["either way one call is lost with the kill: the one it came in",28,414,"#e9edf6"],
  ["practice: of the records of two teachers, only those of the named one count: p03 and p01 for t2",28,432,"#f0b94b"],
  ["a call, as shipped",40,463,"#9aa5bd"],
  ["a call, with the rule",208,463,"#9aa5bd"],
  ["killed, or cut off by the kill",418,463,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '729d7252e026ef06526ca1893227b8914a13a2e0c28a81296678482dcbb701c6';
const FURTHER_CAPTIONS = [
  [
    "6 prompts go to a teacher that is paid for every call. The first run of the job is killed during call 4.",
    "As shipped, the labels are kept in memory until the run is done. It is killed during call 4, and the file has 0 labels.",
    "The next run starts from the first prompt: 6 calls. That makes 10 calls for 6 labels, and 3 labels paid for twice.",
    "With the rule, every label is written as it arrives. The same kill leaves 3 labels in the file, and half a line.",
    "The next run reads the file first. It finds 3 labels, and 1 line that is no record, which counts as nothing.",
    "So it asks for c104, c105 and c106 only: 3 calls. That makes 7 calls for 6 labels, and 0 paid for twice.",
    "The call that the kill came in is lost either way. Every label before it is paid for once with the rule, and twice as shipped.",
    "Practice variation: a newer teacher takes over, and only its records count. For t2 those are c102 and c104, and for t1 c101, c102 and c103.",
  ],
  [
    "8 prompts go to a teacher that is paid for every call. The first run of the job is killed during call 3.",
    "As shipped, the labels are kept in memory until the run is done. It is killed during call 3, and the file has 0 labels.",
    "The next run starts from the first prompt: 8 calls. That makes 11 calls for 8 labels, and 2 labels paid for twice.",
    "With the rule, every label is written as it arrives. The same kill leaves 2 labels in the file, and half a line.",
    "The next run reads the file first. It finds 2 labels, and 1 line that is no record, which counts as nothing.",
    "So it asks for q3, q4, q5, q6, q7 and q8 only: 6 calls. That makes 9 calls for 8 labels, and 0 paid for twice.",
    "The call that the kill came in is lost either way. Every label before it is paid for once with the rule, and twice as shipped.",
    "Practice variation: a newer teacher takes over, and only its records count. For t2 those are q2, q4 and q5, and for t1 q1 and q2.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  for (const replay of [lessonReplay, ...further()]) {
    const { label, data: input } = replay;
    assert.deepEqual(replay.trace, replay.stored, `${label}: the trace is the Python suite's`);
    traceHolds(replay.trace, input, label);
    assert.deepEqual(Object.keys(input), FIELDS, label);
    const { prompts, words } = input;
    const ids = prompts.map((prompt) => prompt.id);
    const labels = Object.fromEntries(prompts.map((prompt) => [prompt.id, labelOf(prompt.text, words)]));
    const wholeOf = (list) => list.map((id) => `${recordOf(id, labels[id])}\n`).join('');
    assert.deepEqual(prompts.map((prompt) => teacherLabel(prompt.text, words)), ids.map((id) => labels[id]), `${label}: the stand-in's labels`);
    // Killed during any call, with or without a cut line, the two runs with the rule end with every label, asking only
    // for what the file does not have; and as shipped a killed run leaves the file as it was.
    for (let killAt = 1; killAt <= ids.length; killAt += 1) {
      for (const cut of ['', recordOf(ids[killAt - 1], 'x').slice(0, 11)]) {
        const first = runRule(prompts, '', killAt, words);
        assert.deepEqual([first.killed, first.calls, first.file], [true, killAt, wholeOf(ids.slice(0, killAt - 1))], `${label}: killed during call ${killAt}`);
        const second = runRule(prompts, first.file + cut, 0, words);
        assert.deepEqual([second.killed, second.calls, second.found, second.asked], [false, ids.length - (killAt - 1), killAt - 1, ids.slice(killAt - 1)], `${label}: after a kill during call ${killAt}`);
        assert.deepEqual(finished(second.file), { labels, broken: cut ? 1 : 0, whole: true }, label);
        if (cut) assert.equal(second.file, `${wholeOf(ids.slice(0, killAt - 1))}${cut}\n${wholeOf(ids.slice(killAt - 1))}`, `${label}: the cut line is ended before a record is added`);
      }
      const shipped = runShipped(prompts, '', killAt, words);
      assert.deepEqual([shipped.killed, shipped.calls, shipped.file], [true, killAt, ''], `${label}: as shipped a killed run leaves the file as it was`);
    }
    assert.deepEqual([runShipped(prompts, '', 0, words).file, runRule(prompts, '', 0, words).file], [wholeOf(ids), wholeOf(ids)], label);
    const { lines } = input.practice;
    const read = practiceOf(lines);
    const text = lines.join('\n');
    assert.deepEqual([finished(text, 't2'), finished(text, 't1').labels, finished(text, 't3').labels], [{ labels: read.t2, broken: read.broken, whole: false }, read.t1, {}], `${label}: the practice, read another way`);
    assert.ok(lines.every((line, place) => line.endsWith('}') || (place === lines.length - 1 && isCutRecord(line))), `${label}: only the last line of the practice may be cut off`);
  }
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(timeline.beats.map((beat) => beat.caption), PUBLISHED);
  const end = frame(W, H, scene, drawScene, timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, 'every frame, every 0.1 s, draws what the published model drew');
});

test("each further input is another job than the lesson's, and its captions' claims hold", () => {
  const replays = [lessonReplay, ...further()];
  const features = ({ trace: built }) => [built.killedAt, built.prompts[0].id, built.cut, built.rule.second.asked.join(' '), built.shipped.calls,
    Object.keys(built.practice.t2).join(' '), Object.keys(built.practice.t1).join(' '), built.prompts.map((prompt) => prompt.label).join(' ')];
  const seen = replays.map(features);
  seen.forEach((one, first) => seen.slice(first + 1).forEach((other, offset) => one.forEach((value, which) => assert.notEqual(value, other[which],
    `${replays[first].label} and ${replays[first + 1 + offset].label} differ in feature ${which}`))));
  for (const replay of replays) claimsHold(replay.data, replay.label);
  // The lesson's eight prompts of a support desk, killed during call 6; the six comments, killed during call 4 in the
  // label of c104; the eight queries, killed during call 3, the earliest the figure tells.
  assert.deepEqual(replays.map(({ trace: built }) => [built.prompts.length, built.killedAt, `${built.prompts[0].id}..${built.prompts.at(-1).id}`, built.cut,
    `${built.shipped.calls} ${built.shipped.twice}`, `${built.rule.calls} ${built.rule.twice}`, built.rule.second.asked.join(' '), Object.keys(built.practice.t2).join(' '),
    Object.keys(built.practice.t1).join(' ')]), [
    [8, 6, 'p01..p08', '{"id": "p06", "lab', '14 5', '9 0', 'p06 p07 p08', 'p03 p01', 'p01 p02'],
    [6, 4, 'c101..c106', '{"id": "c104", "label": "sp', '10 3', '7 0', 'c104 c105 c106', 'c102 c104', 'c101 c102 c103'],
    [8, 3, 'q1..q8', '{"id": "q3", "label"', '11 2', '9 0', 'q3 q4 q5 q6 q7 q8', 'q2 q4 q5', 'q1 q2'],
  ]);
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  further().forEach((replay, index) => {
    const captions = replay.timeline.beats.map((beat) => beat.caption);
    assert.deepEqual(captions, FURTHER_CAPTIONS[index], `${replay.label}: the captions, pinned`);
    assert.deepEqual(captions, captionsFor(replay.data), `${replay.label}: the captions, written from what is worked out`);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}: no dashes`);
    }
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), timeline.beats.map((beat) => [beat.kind, beat.start, beat.duration]), `${replay.label}: the published steps`);
    assert.deepEqual([replay.timeline.duration, replay.timeline.markers], [timeline.duration, timeline.markers], replay.label);
  });
  assert.deepEqual(captionsFor(data), PUBLISHED, "the lesson's own captions, written the same way");
});

test('each further input: a call comes before its line, a run before the next one, and what shipped before the rule', () => {
  for (const replay of further()) orderHolds(replay);
});

test('each further input: the tiles are the calls and the lines of the runs, and red marks the kill and the cut line only', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const w = worked(input);
    const ids = w.prompts.map((prompt) => prompt.id);
    const labelsOf = (list) => list.map((id) => w.prompts[ids.indexOf(id)].label);
    const kill = w.killedAt;
    const end = replay.at(replay.timeline.duration);
    const asked = (row) => row.filter((entry) => entry.what === 'asked').map((entry) => entry.id);
    const killed = (row) => row.filter((entry) => entry.what === 'killed').map((entry) => entry.id);
    assert.deepEqual([asked(end.shipped.first), killed(end.shipped.first), asked(end.shipped.second)], [ids.slice(0, kill - 1), [ids[kill - 1]], ids], label);
    assert.deepEqual([asked(end.rule.first), killed(end.rule.first), asked(end.rule.second)], [ids.slice(0, kill - 1), [ids[kill - 1]], ids.slice(kill - 1)], label);
    assert.deepEqual(end.rule.found.filter((entry) => entry.has).map((entry) => entry.id), w.rule.first.labels, label);
    const on = (lines) => lines.filter((line) => line.shown === 1).map((line) => line.id);
    assert.deepEqual([on(end.shipped.between), on(end.shipped.after), on(end.rule.between), on(end.rule.after)], [[], ids, ids.slice(0, kill - 1), ids], label);
    assert.deepEqual([end.shipped.first.filter((entry) => entry.what !== 'none').length + asked(end.shipped.second).length, end.rule.first.filter((entry) => entry.what !== 'none').length + asked(end.rule.second).length],
      [w.shipped.calls, w.rule.calls], `${label}: the tiles of the calls add up to the calls`);
    const { ctx, written, outlined, filled } = recorder();
    drawScene(ctx, end);
    const row = (y) => written.filter((entry) => entry.y === y + 15 && entry.x >= tileX(0)).map((entry) => entry.text);
    assert.deepEqual(row(ROWS.prompts), ids, label);
    assert.deepEqual(row(ROWS.shipped.first), [...Array(kill - 1).fill('asked'), 'killed'], label);
    assert.deepEqual(row(ROWS.shipped.between), [NOTHING], label);
    assert.deepEqual(row(ROWS.shipped.second), Array(ids.length).fill('asked'), label);
    assert.deepEqual(row(ROWS.shipped.after), labelsOf(ids), label);
    assert.deepEqual(row(ROWS.rule.first), [...Array(kill - 1).fill('asked'), 'killed'], label);
    assert.deepEqual(row(ROWS.rule.between), [...labelsOf(ids.slice(0, kill - 1)), 'cut off', 'counts as nothing'], label);
    assert.deepEqual(row(ROWS.rule.second), [...Array(kill - 1).fill('has it'), ...Array(ids.length - kill + 1).fill('asked')], label);
    assert.deepEqual(row(ROWS.rule.after), labelsOf(ids), label);
    const red = outlined.filter((rect) => rect.color === RED_COLOR && rect.y < 440);
    assert.deepEqual(red.map((rect) => [rect.x - 1, rect.y - 1]), [[tileX(kill - 1), ROWS.shipped.first], [tileX(kill - 1), ROWS.rule.first], [tileX(kill - 1), ROWS.rule.between]],
      `${label}: three red outlines, the kill twice and the cut line`);
    const edges = (color) => filled.filter((rect) => rect.color === color && rect.width === 4 && rect.y < 440).length;
    assert.deepEqual([edges(AMBER_COLOR), edges(GREEN_COLOR)], [kill - 1 + ids.length, ids.length], `${label}: an amber edge on every call that returned as shipped, a green one with the rule`);
  }
});

test('each further input: the final scene holds both ways, the counts, and the practice line', () => {
  for (const replay of further()) {
    const { label, data: input } = replay;
    const w = worked(input);
    const end = replay.at(replay.timeline.duration);
    assert.equal(end.finished, true, label);
    assert.deepEqual([end.shipped.empty, end.rule.cut, end.rule.nothing, end.shippedLine, end.ruleLine, end.totalsLine, end.practiceLine], [1, 1, 1, 1, 1, 1, 1], label);
    assert.deepEqual([end.counts.shipped, end.counts.rule, end.practice, end.killedAt], [w.shipped, w.rule, w.practice, w.killedAt], label);
    assert.deepEqual(end.prompts.map((prompt) => [prompt.id, prompt.label, prompt.shown]), w.prompts.map((prompt) => [prompt.id, prompt.label, 1]), label);
    const drawn = drawnFor(replay, replay.timeline.duration);
    assert.deepEqual(drawn.texts.filter((item) => item.y === 432).map((item) => item.text), [practiceLineOf(w.practice)], `${label}: the line of the practice, written by the function the limits measure`);
  }
});

test('each further input: every sampled moment is consistent, rows of its prompts, values in range, and steps that only add', () => {
  for (const replay of further()) {
    const count = replay.trace.prompts.length;
    let before = null;
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const now = replay.at(t);
      assert.ok(now.caption.length > 20, replay.label);
      const rows = [now.prompts, now.shipped.first, now.shipped.between, now.shipped.second, now.shipped.after, now.rule.first, now.rule.between, now.rule.found, now.rule.second, now.rule.after];
      for (const row of rows) assert.equal(row.length, count, replay.label);
      const values = [now.shipped.empty, now.rule.cut, now.rule.cutFall, now.rule.nothing, now.shippedLine, now.ruleLine, now.totalsLine, now.practiceLine,
        ...rows.flatMap((row) => row.flatMap((entry) => [entry.shown, entry.drop ?? entry.fall]))];
      for (const value of values) assert.ok(value >= 0 && value <= 1, `${replay.label} at ${t.toFixed(2)}`);
      if (before) values.forEach((value, index) => assert.ok(value >= before[index], `${replay.label}: nothing is taken back at ${t.toFixed(2)}`));
      before = values;
    }
    const start = replay.at(0);
    assert.ok(start.prompts.every((prompt) => prompt.shown === 0) && start.shipped.first.every((entry) => entry.shown === 0), replay.label);
  }
});

test('each further input: the prompts and the calls drop into their rows, a label falls into the file as its call returns, as shipped the file falls in at once, and what the file has falls into the second run', () => {
  for (const replay of further()) motionHolds(replay);
});

// The pace of the figure, which no input changes, written out again from the published steps: a prompt drops into its
// row a quarter of a second after the one before it, from 0.4 s into the first step, on show in 0.3 s and down in half
// a second; a call comes 0.42 s after the one before it, from half a second into its step, 0.3 s for the second run as
// shipped and 0.4 s for the second run with the rule, on show in 0.3 s and down in half a second; the empty file, and
// the cut line, show 0.3 s after the call after the kill would have come, in 0.4 s; with the rule a line shows 0.3 s
// after its call, in 0.12 s, and falls into the file in 0.45 s; as shipped the whole file 0.2 s after the last call of
// the second run would have come; reading the file, what it has falls 0.3 s after the one before it, from half a
// second in, and the note half a second after the last; the lines of the file that were there before show 0.2 s into
// the reading; and each line of the counts shows 0.7 s after the last call of its run, the totals and the practice
// half a second into their steps. The rule is checked on the lesson's own job first.
const EACH = 0.42, FALL = 0.45, DROP_FOR = 0.5;
const pacedOf = (replay, moment) => {
  const { timeline: laid, trace: built } = replay;
  const t = Math.max(0, Math.min(moment, laid.duration));
  let index = laid.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (index < 0) index = laid.beats.length - 1;
  const local = t - laid.beats[index].start;
  const step = (kind, from, duration) => { const at = laid.beats.findIndex((beat) => beat.kind === kind); return index > at ? 1 : (index === at ? ramp(local, from, duration) : 0); };
  const ids = built.prompts.map((prompt) => prompt.id);
  const kill = built.killedAt;
  const asked = ids.slice(kill - 1);
  const calls = (kind, which, from) => ids.map((id) => { const order = which.indexOf(id); return order < 0 ? [0, 0] : [step(kind, from + order * EACH, 0.3), step(kind, from + order * EACH, DROP_FOR)]; });
  const written = 0.3 + ids.length * EACH + 0.2;
  return {
    beatIndex: index, finished: t >= laid.duration,
    prompts: ids.map((id, place) => [step('intro', 0.4 + place * 0.25, 0.3), step('intro', 0.4 + place * 0.25, DROP_FOR)]),
    shippedFirst: calls('shippedKilled', ids.slice(0, kill), 0.5),
    shippedBetween: ids.map(() => [0, 1]),
    shippedEmpty: step('shippedKilled', 0.5 + kill * EACH + 0.3, 0.4),
    shippedSecond: calls('shippedAgain', ids, 0.3),
    shippedAfter: ids.map(() => [step('shippedAgain', written, 0.4), step('shippedAgain', written, FALL)]),
    ruleFirst: calls('ruleKilled', ids.slice(0, kill), 0.5),
    ruleBetween: ids.map((id, place) => (place < kill - 1 ? [step('ruleKilled', 0.5 + place * EACH + 0.3, 0.12), step('ruleKilled', 0.5 + place * EACH + 0.3, FALL)] : [0, 0])),
    cut: [step('ruleKilled', 0.5 + kill * EACH + 0.3, 0.4), step('ruleKilled', 0.5 + kill * EACH + 0.3, FALL)],
    found: ids.map((id, place) => (place < kill - 1 ? [step('ruleRead', 0.5 + place * 0.3, 0.3), step('ruleRead', 0.5 + place * 0.3, FALL)] : [0, 0])),
    nothing: step('ruleRead', 0.5 + (kill - 1) * 0.3 + 0.5, 0.4),
    ruleSecond: calls('ruleAgain', asked, 0.4),
    ruleAfter: ids.map((id, place) => (place < kill - 1 ? [step('ruleRead', 0.2, 0.3), 1]
      : [step('ruleAgain', 0.4 + asked.indexOf(id) * EACH + 0.3, 0.12), step('ruleAgain', 0.4 + asked.indexOf(id) * EACH + 0.3, FALL)])),
    shippedLine: step('shippedAgain', 0.3 + ids.length * EACH + 0.7, 0.4),
    ruleLine: step('ruleAgain', 0.4 + asked.length * EACH + 0.7, 0.4),
    totalsLine: step('totals', 0.5, 0.5),
    practiceLine: step('practice', 0.5, 0.5),
  };
};
const sceneValues = (now) => ({
  beatIndex: now.beatIndex, finished: now.finished,
  prompts: now.prompts.map((entry) => [entry.shown, entry.drop]),
  shippedFirst: now.shipped.first.map((entry) => [entry.shown, entry.drop]),
  shippedBetween: now.shipped.between.map((entry) => [entry.shown, entry.fall]),
  shippedEmpty: now.shipped.empty,
  shippedSecond: now.shipped.second.map((entry) => [entry.shown, entry.drop]),
  shippedAfter: now.shipped.after.map((entry) => [entry.shown, entry.fall]),
  ruleFirst: now.rule.first.map((entry) => [entry.shown, entry.drop]),
  ruleBetween: now.rule.between.map((entry) => [entry.shown, entry.fall]),
  cut: [now.rule.cut, now.rule.cutFall],
  found: now.rule.found.map((entry) => [entry.shown, entry.fall]),
  nothing: now.rule.nothing,
  ruleSecond: now.rule.second.map((entry) => [entry.shown, entry.drop]),
  ruleAfter: now.rule.after.map((entry) => [entry.shown, entry.fall]),
  shippedLine: now.shippedLine, ruleLine: now.ruleLine, totalsLine: now.totalsLine, practiceLine: now.practiceLine,
});
const microAll = (value) => (Array.isArray(value) ? value.map(microAll) : (typeof value === 'number' ? micro(value)
  : (value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, microAll(inner)])) : value)));

test("each further input moves at the lesson's pace: every prompt, call, line and note as far at every moment as the published steps put it", () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      assert.deepEqual(microAll(sceneValues(replay.at(t))), microAll(pacedOf(replay, t)), `${replay.label} at ${t.toFixed(2)}`);
    }
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, aligned and sized as the lesson writes it', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t).texts.map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha), item.align, fontSize(item.font)]);
      const wanted = textsAt(replay.at(t), replay.data).map(([text, x, y, color, alpha, align, size]) => [text, micro(x), micro(y), color, micro(alpha), align, size]);
      assert.deepEqual(drawn, wanted, `${replay.label} at ${t.toFixed(2)}`);
    }
  }
});

test('each further input: every tile, band and outline stands where its part of the picture is, as far on show and as solid', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) {
      const drawn = drawnFor(replay, t);
      const now = replay.at(t);
      const where = `${replay.label} at ${t.toFixed(2)}`;
      assert.deepEqual(drawn.rects[0], { x: 0, y: 0, w: W, h: H, color: BG_COLOR, alpha: 1 }, `${where}: the background first`);
      assert.deepEqual(drawn.rects.slice(1).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]), rectsAt(now, replay.data), `${where}: the rectangles`);
      assert.deepEqual(drawn.strokes.map((stroke) => [micro(stroke.x), micro(stroke.y), micro(stroke.w), micro(stroke.h), stroke.color, micro(stroke.alpha)]), strokesAt(now, replay.data), `${where}: the outlines`);
      assert.deepEqual(drawn.paths, [], `${where}: no paths`);
    }
  }
});

test('each further input ends on the picture its prompts give, text by text, and keeps every text and mark on the canvas and apart', () => {
  for (const replay of [lessonReplay, ...further()]) {
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(replay.data), replay.label);
    keepsApart(replay, replay.label, everyTenth(replay), { settled: true });
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
    assert.ok(drawnFor(replay, replay.timeline.duration).texts.every((item) => /^[\x20-\x7e]*$/.test(item.text)), `${replay.label}: plain letters and digits only`);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// job, the comments or the queries with changes, a path and a value each (GONE takes the name away), or
// a whole input. Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input without its cut", "base": "lesson", "changes": [[["cut"], "@gone@"]], "key": "fields"},
  {"name": "an input without its words", "base": "lesson", "changes": [[["words"], "@gone@"]], "key": "fields"},
  {"name": "an input with a further field", "base": "lesson", "changes": [[["seed"], 1]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 6, "key": "fields"},
  {"name": "an input with its cut under another name", "base": "lesson", "changes": [[["cut"], "@gone@"], [["cutLine"], "{\"id\": \"p06\", \"lab"]], "key": "fields"},
  {"name": "three prompts", "base": "lesson", "changes": [[["prompts"], [{"id": "p01", "text": "I was charged twice this month"}, {"id": "p02", "text": "The reset link never arrives"}, {"id": "p03", "text": "Where is my refund"}]], [["killedAt"], 2], [["cut"], "{\"id\": \"p02\""]], "key": "prompts"},
  {"name": "nine prompts", "base": "lesson", "changes": [[["prompts"], [{"id": "p01", "text": "I was charged twice this month"}, {"id": "p02", "text": "The reset link never arrives"}, {"id": "p03", "text": "Where is my refund"}, {"id": "p04", "text": "Export the invoices as CSV"}, {"id": "p05", "text": "My card was declined"}, {"id": "p06", "text": "I cannot sign in on my phone"}, {"id": "p07", "text": "Cancel my plan"}, {"id": "p08", "text": "The export is missing a column"}, {"id": "p09", "text": "Charged again after I cancelled"}]]], "key": "prompts"},
  {"name": "no prompts", "base": "lesson", "changes": [[["prompts"], []]], "key": "prompts"},
  {"name": "prompts that are an object", "base": "lesson", "changes": [[["prompts"], {"p01": "I was charged twice this month"}]], "key": "prompts"},
  {"name": "prompts that are text", "base": "lesson", "changes": [[["prompts"], "p01 p02 p03 p04"]], "key": "prompts"},
  {"name": "one prompt", "base": "lesson", "changes": [[["prompts"], [{"id": "p01", "text": "I was charged twice this month"}]]], "key": "prompts"},
  {"name": "prompts that are text of six letters", "base": "lesson", "changes": [[["prompts"], "p01p02"]], "key": "prompts"},
  {"name": "four prompts, killed during call 3", "base": "lesson", "changes": [[["prompts"], [{"id": "p01", "text": "I was charged twice this month"}, {"id": "p02", "text": "The reset link never arrives"}, {"id": "p03", "text": "Where is my refund"}, {"id": "p04", "text": "Export the invoices as CSV"}]], [["killedAt"], 3], [["cut"], "{\"id\": \"p03\", \"label\": \"ref"]], "key": null},
  {"name": "the queries less their last, killed during call 6", "base": "queries", "changes": [[["prompts"], [{"id": "q1", "text": "buy running shoes size 10"}, {"id": "q2", "text": "how to tie a bowline knot"}, {"id": "q3", "text": "gmail login page"}, {"id": "q4", "text": "pizza near me open now"}, {"id": "q5", "text": "price of a used kayak"}, {"id": "q6", "text": "how to fix a flat tire"}, {"id": "q7", "text": "weather tomorrow"}]], [["killedAt"], 6], [["cut"], "{\"id\": \"q6\""]], "key": null},
  {"name": "a prompt without its text", "base": "lesson", "changes": [[["prompts", 3, "text"], "@gone@"]], "key": "prompt"},
  {"name": "a prompt with a further field", "base": "lesson", "changes": [[["prompts", 3, "label"], "export"]], "key": "prompt"},
  {"name": "a prompt that is text", "base": "lesson", "changes": [[["prompts", 3], "Export the invoices as CSV"]], "key": "prompt"},
  {"name": "a prompt that is null", "base": "lesson", "changes": [[["prompts", 3], null]], "key": "prompt"},
  {"name": "a prompt that is a list", "base": "lesson", "changes": [[["prompts", 3], ["p04", "Export the invoices as CSV"]]], "key": "prompt"},
  {"name": "a prompt with its text under another name", "base": "lesson", "changes": [[["prompts", 3], {"id": "p04", "txt": "Export the invoices as CSV"}]], "key": "prompt"},
  {"name": "an id of 12 characters", "base": "lesson", "changes": [[["prompts", 7, "id"], "p08abcdefghi"]], "key": null},
  {"name": "an id of 13 characters", "base": "lesson", "changes": [[["prompts", 7, "id"], "p08abcdefghij"]], "key": "id"},
  {"name": "an id of one letter", "base": "lesson", "changes": [[["prompts", 7, "id"], "q"]], "key": null},
  {"name": "an id that begins with a digit", "base": "lesson", "changes": [[["prompts", 7, "id"], "8p"]], "key": "id"},
  {"name": "an id with an underscore", "base": "lesson", "changes": [[["prompts", 7, "id"], "p_8"]], "key": "id"},
  {"name": "an id with a dash", "base": "lesson", "changes": [[["prompts", 7, "id"], "p-8"]], "key": "id"},
  {"name": "an empty id", "base": "lesson", "changes": [[["prompts", 7, "id"], ""]], "key": "id"},
  {"name": "an id that is a number", "base": "lesson", "changes": [[["prompts", 7, "id"], 8]], "key": "id"},
  {"name": "an id that every object has: constructor", "base": "lesson", "changes": [[["prompts", 7, "id"], "constructor"]], "key": "id"},
  {"name": "an id that every object has: toString", "base": "lesson", "changes": [[["prompts", 7, "id"], "toString"]], "key": "id"},
  {"name": "an id that every object has: valueOf", "base": "lesson", "changes": [[["prompts", 7, "id"], "valueOf"]], "key": "id"},
  {"name": "an id that every object has, asked before the kill", "base": "lesson", "changes": [[["prompts", 0, "id"], "valueOf"]], "key": "id"},
  {"name": "an id Constructor, with a capital", "base": "lesson", "changes": [[["prompts", 7, "id"], "Constructor"]], "key": null},
  {"name": "an id toStrings", "base": "lesson", "changes": [[["prompts", 7, "id"], "toStrings"]], "key": null},
  {"name": "an id with capitals and digits", "base": "lesson", "changes": [[["prompts", 7, "id"], "TKT2026X9"]], "key": null},
  {"name": "the killed prompt renamed, with its cut", "base": "lesson", "changes": [[["prompts", 5, "id"], "Z9"], [["cut"], "{\"id\": \"Z9\", \"lab"]], "key": null},
  {"name": "an id given twice", "base": "lesson", "changes": [[["prompts", 1, "id"], "p01"]], "key": "ids"},
  {"name": "an id given twice, after the kill", "base": "lesson", "changes": [[["prompts", 7, "id"], "p07"]], "key": "ids"},
  {"name": "ids that differ only in case", "base": "lesson", "changes": [[["prompts", 7, "id"], "P08"]], "key": null},
  {"name": "an empty text", "base": "lesson", "changes": [[["prompts", 6, "text"], ""]], "key": "text"},
  {"name": "a text with a tab", "base": "lesson", "changes": [[["prompts", 6, "text"], "Cancel\tmy plan"]], "key": "text"},
  {"name": "a text with a new line", "base": "lesson", "changes": [[["prompts", 6, "text"], "Cancel\nmy plan"]], "key": "text"},
  {"name": "a text with an accented letter", "base": "lesson", "changes": [[["prompts", 6, "text"], "Annulez mon abonnement, s'il vous plaît"]], "key": "text"},
  {"name": "a text with a dotted capital I", "base": "lesson", "changes": [[["prompts", 6, "text"], "CANCEL MY PLAN İ"]], "key": "text"},
  {"name": "a text that is a number", "base": "lesson", "changes": [[["prompts", 6, "text"], 7]], "key": "text"},
  {"name": "a text of one space", "base": "lesson", "changes": [[["prompts", 6, "text"], " "]], "key": null},
  {"name": "a text with a tilde and braces", "base": "lesson", "changes": [[["prompts", 6, "text"], "~{cancel} my plan"]], "key": null},
  {"name": "a text in capitals", "base": "lesson", "changes": [[["prompts", 6, "text"], "CANCEL MY PLAN"]], "key": null},
  {"name": "words that are an object", "base": "lesson", "changes": [[["words"], {"charged": "billing"}]], "key": "words"},
  {"name": "a rule of three", "base": "lesson", "changes": [[["words", 2], ["reset", "login", "password"]]], "key": "words"},
  {"name": "a rule of one", "base": "lesson", "changes": [[["words", 2], ["reset"]]], "key": "words"},
  {"name": "a rule that is text", "base": "lesson", "changes": [[["words", 2], "reset login"]], "key": "words"},
  {"name": "a rule that is text of two letters", "base": "lesson", "changes": [[["words", 2], "ab"]], "key": "words"},
  {"name": "no words at all", "base": "lesson", "changes": [[["words"], []]], "key": null},
  {"name": "a rule that gives the label other", "base": "lesson", "changes": [[["words", 6], ["cancel", "other"]]], "key": null},
  {"name": "a word with a capital", "base": "lesson", "changes": [[["words", 0, 0], "Charged"]], "key": "word"},
  {"name": "a word with two spaces", "base": "lesson", "changes": [[["words", 3, 0], "sign  in"]], "key": "word"},
  {"name": "a word that ends with a space", "base": "lesson", "changes": [[["words", 3, 0], "sign "]], "key": "word"},
  {"name": "a word that begins with a space", "base": "lesson", "changes": [[["words", 3, 0], " in"]], "key": "word"},
  {"name": "an empty word", "base": "lesson", "changes": [[["words", 0, 0], ""]], "key": "word"},
  {"name": "a word with a digit", "base": "lesson", "changes": [[["words", 0, 0], "charged2"]], "key": "word"},
  {"name": "a word that is a number", "base": "lesson", "changes": [[["words", 0, 0], 7]], "key": "word"},
  {"name": "a word of three words", "base": "lesson", "changes": [[["words", 3, 0], "sign in on"]], "key": null},
  {"name": "a label of 12 letters", "base": "lesson", "changes": [[["words", 0, 1], "billingissue"]], "key": null},
  {"name": "a label of 13 letters", "base": "lesson", "changes": [[["words", 0, 1], "billingissues"]], "key": "label"},
  {"name": "a label of one letter", "base": "lesson", "changes": [[["words", 0, 1], "b"]], "key": null},
  {"name": "an empty label", "base": "lesson", "changes": [[["words", 0, 1], ""]], "key": "label"},
  {"name": "a label with a capital", "base": "lesson", "changes": [[["words", 0, 1], "Billing"]], "key": "label"},
  {"name": "a label with a space", "base": "lesson", "changes": [[["words", 0, 1], "bill ing"]], "key": "label"},
  {"name": "a label with a digit", "base": "lesson", "changes": [[["words", 0, 1], "billing2"]], "key": "label"},
  {"name": "a label that is null", "base": "lesson", "changes": [[["words", 0, 1], null]], "key": "label"},
  {"name": "a kill during call 2", "base": "lesson", "changes": [[["killedAt"], 2], [["cut"], "{\"id\": \"p02\""]], "key": "kill"},
  {"name": "a kill during call 3", "base": "lesson", "changes": [[["killedAt"], 3], [["cut"], "{\"id\": \"p03\""]], "key": null},
  {"name": "a kill during call 0", "base": "lesson", "changes": [[["killedAt"], 0]], "key": "kill"},
  {"name": "a kill during call -1", "base": "lesson", "changes": [[["killedAt"], -1]], "key": "kill"},
  {"name": "a kill during the last call", "base": "lesson", "changes": [[["killedAt"], 8], [["cut"], "{\"id\": \"p08\""]], "key": "kill"},
  {"name": "a kill during call 6.5", "base": "lesson", "changes": [[["killedAt"], 6.5]], "key": "kill"},
  {"name": "a kill during call 6.0", "base": "lesson", "changes": [[["killedAt"], 6.0]], "key": null},
  {"name": "a kill during call \"6\"", "base": "lesson", "changes": [[["killedAt"], "6"]], "key": "kill"},
  {"name": "a kill during call true", "base": "lesson", "changes": [[["killedAt"], true]], "key": "kill"},
  {"name": "a kill during call null", "base": "lesson", "changes": [[["killedAt"], null]], "key": "kill"},
  {"name": "a kill during call 1e20", "base": "lesson", "changes": [[["killedAt"], 1e+20]], "key": "kill"},
  {"name": "four prompts, a kill during call 4", "base": "lesson", "changes": [[["prompts"], [{"id": "p01", "text": "I was charged twice this month"}, {"id": "p02", "text": "The reset link never arrives"}, {"id": "p03", "text": "Where is my refund"}, {"id": "p04", "text": "Export the invoices as CSV"}]], [["killedAt"], 4], [["cut"], "{\"id\": \"p04\""]], "key": "kill"},
  {"name": "the comments killed during call 5", "base": "comments", "changes": [[["killedAt"], 5], [["cut"], "{\"id\": \"c105\", \"label\": \"ab"]], "key": null},
  {"name": "the comments killed during call 6", "base": "comments", "changes": [[["killedAt"], 6], [["cut"], "{\"id\": \"c106\""]], "key": "kill"},
  {"name": "a kill during call 7", "base": "lesson", "changes": [[["killedAt"], 7], [["cut"], "{\"id\": \"p07\", \"label\": \"pl"]], "key": "note"},
  {"name": "the queries killed during call 7", "base": "queries", "changes": [[["killedAt"], 7], [["cut"], "{\"id\": \"q7\""]], "key": "note"},
  {"name": "the queries killed during call 6", "base": "queries", "changes": [[["killedAt"], 6], [["cut"], "{\"id\": \"q6\", \"label\": \"how"]], "key": null},
  {"name": "an empty cut line", "base": "lesson", "changes": [[["cut"], ""]], "key": "cut"},
  {"name": "a cut line of the whole record", "base": "lesson", "changes": [[["cut"], "{\"id\": \"p06\", \"label\": \"login\"}"]], "key": "cut"},
  {"name": "a cut line of the whole record and its new line", "base": "lesson", "changes": [[["cut"], "{\"id\": \"p06\", \"label\": \"login\"}\n"]], "key": "cut"},
  {"name": "a cut line of all but the closing brace", "base": "lesson", "changes": [[["cut"], "{\"id\": \"p06\", \"label\": \"login\""]], "key": null},
  {"name": "a cut line of one brace", "base": "lesson", "changes": [[["cut"], "{"]], "key": null},
  {"name": "a cut line of the call before the kill", "base": "lesson", "changes": [[["cut"], "{\"id\": \"p05\", \"lab"]], "key": "cut"},
  {"name": "a cut line of another label", "base": "lesson", "changes": [[["cut"], "{\"id\": \"p06\", \"label\": \"billing"]], "key": "cut"},
  {"name": "a cut line without its spaces", "base": "lesson", "changes": [[["cut"], "{\"id\":\"p06\""]], "key": "cut"},
  {"name": "a cut line that is a number", "base": "lesson", "changes": [[["cut"], 6]], "key": "cut"},
  {"name": "a cut line that is null", "base": "lesson", "changes": [[["cut"], null]], "key": "cut"},
  {"name": "a cut line of a label given by no rule", "base": "lesson", "changes": [[["prompts", 5, "text"], "Nothing works"], [["cut"], "{\"id\": \"p06\", \"label\": \"oth"]], "key": null},
  {"name": "a cut line of the label the words no longer give", "base": "lesson", "changes": [[["words", 3, 1], "access"], [["cut"], "{\"id\": \"p06\", \"label\": \"log"]], "key": "cut"},
  {"name": "a cut line short of the label the words now give", "base": "lesson", "changes": [[["words", 3, 1], "access"]], "key": null},
  {"name": "a practice that is a list", "base": "lesson", "changes": [[["practice"], ["{\"id\": \"p01\", \"label\": \"billing\", \"teacher\": \"t1\"}", "{\"id\": \"p02\", \"label\": \"login\", \"teacher\": \"t1\"}", "{\"id\": \"p03\", \"label\": \"refund\", \"teacher\": \"t2\"}", "{\"id\": \"p01\", \"label\": \"invoice\", \"teacher\": \"t2\"}", "{\"id\": \"p04\", \"label\": \"export\"}", "{\"id\": \"p05\", \"lab"]]], "key": "practice"},
  {"name": "a practice with a further field", "base": "lesson", "changes": [[["practice", "teacher"], "t2"]], "key": "practice"},
  {"name": "a practice without its lines", "base": "lesson", "changes": [[["practice", "lines"], "@gone@"]], "key": "practice"},
  {"name": "a practice that is null", "base": "lesson", "changes": [[["practice"], null]], "key": "practice"},
  {"name": "no lines in the practice", "base": "lesson", "changes": [[["practice", "lines"], []]], "key": "lines"},
  {"name": "lines that are text", "base": "lesson", "changes": [[["practice", "lines"], "{\"id\": \"p01\", \"label\": \"billing\", \"teacher\": \"t1\"}\n{\"id\": \"p02\", \"label\": \"login\", \"teacher\": \"t1\"}\n{\"id\": \"p03\", \"label\": \"refund\", \"teacher\": \"t2\"}\n{\"id\": \"p01\", \"label\": \"invoice\", \"teacher\": \"t2\"}\n{\"id\": \"p04\", \"label\": \"export\"}\n{\"id\": \"p05\", \"lab"]], "key": "lines"},
  {"name": "a line that is a number", "base": "lesson", "changes": [[["practice", "lines", 4], 4]], "key": "lines"},
  {"name": "a record without its spaces", "base": "lesson", "changes": [[["practice", "lines", 0], "{\"id\":\"p01\",\"label\":\"billing\",\"teacher\":\"t1\"}"]], "key": "lines"},
  {"name": "a record of the teacher t3", "base": "lesson", "changes": [[["practice", "lines", 3], "{\"id\": \"p01\", \"label\": \"invoice\", \"teacher\": \"t3\"}"]], "key": "lines"},
  {"name": "a record whose teacher is null", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"p04\", \"label\": \"export\", \"teacher\": null}"]], "key": "lines"},
  {"name": "a record with its fields in another order", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"label\": \"export\", \"id\": \"p04\"}"]], "key": "lines"},
  {"name": "a record with a further field", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"p04\", \"label\": \"export\", \"score\": 1}"]], "key": "lines"},
  {"name": "a record with a capital in its label", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"p04\", \"label\": \"Export\"}"]], "key": "lines"},
  {"name": "a record whose id begins with a digit", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"4p\", \"label\": \"export\"}"]], "key": "lines"},
  {"name": "a record with a space after it", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"p04\", \"label\": \"export\"} "]], "key": "lines"},
  {"name": "a cut line that is not the last", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"p05\", \"lab"], [["practice", "lines", 5], "{\"id\": \"p04\", \"label\": \"export\"}"]], "key": "lines"},
  {"name": "an empty last line", "base": "lesson", "changes": [[["practice", "lines", 5], ""]], "key": "lines"},
  {"name": "a last line cut without its spaces", "base": "lesson", "changes": [[["practice", "lines", 5], "{\"id\":\"p05\""]], "key": "lines"},
  {"name": "a last line cut in its teacher", "base": "lesson", "changes": [[["practice", "lines", 5], "{\"id\": \"p05\", \"label\": \"billing\", \"teacher\": \"t"]], "key": null},
  {"name": "a last line cut after its teacher", "base": "lesson", "changes": [[["practice", "lines", 5], "{\"id\": \"p05\", \"label\": \"billing\", \"teacher\": \"t2\""]], "key": null},
  {"name": "a last line cut at its first brace", "base": "lesson", "changes": [[["practice", "lines", 5], "{"]], "key": null},
  {"name": "a last line cut in a teacher t3", "base": "lesson", "changes": [[["practice", "lines", 5], "{\"id\": \"p05\", \"label\": \"billing\", \"teacher\": \"t3"]], "key": "lines"},
  {"name": "a last line cut in an id that begins with a digit", "base": "lesson", "changes": [[["practice", "lines", 5], "{\"id\": \"5"]], "key": "lines"},
  {"name": "a whole last line", "base": "lesson", "changes": [[["practice", "lines", 5], "{\"id\": \"p05\", \"label\": \"billing\"}"]], "key": null},
  {"name": "a whole last record of t2", "base": "lesson", "changes": [[["practice", "lines", 5], "{\"id\": \"p05\", \"label\": \"billing\", \"teacher\": \"t2\"}"]], "key": null},
  {"name": "a record whose id is constructor", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"constructor\", \"label\": \"export\"}"]], "key": null},
  {"name": "no record of t1", "base": "lesson", "changes": [[["practice", "lines", 0], "{\"id\": \"p01\", \"label\": \"billing\"}"], [["practice", "lines", 1], "{\"id\": \"p02\", \"label\": \"login\"}"]], "key": "teachers"},
  {"name": "no record of t2", "base": "lesson", "changes": [[["practice", "lines", 2], "{\"id\": \"p03\", \"label\": \"refund\", \"teacher\": \"t1\"}"], [["practice", "lines", 3], "{\"id\": \"p01\", \"label\": \"invoice\", \"teacher\": \"t1\"}"]], "key": "teachers"},
  {"name": "a record of t1 after those of t2", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"p04\", \"label\": \"export\", \"teacher\": \"t1\"}"]], "key": "teachers"},
  {"name": "a record of t2 before those of t1", "base": "lesson", "changes": [[["practice", "lines", 0], "{\"id\": \"p01\", \"label\": \"billing\", \"teacher\": \"t2\"}"]], "key": "teachers"},
  {"name": "records of t2 of one id", "base": "lesson", "changes": [[["practice", "lines", 3], "{\"id\": \"p03\", \"label\": \"refunds\", \"teacher\": \"t2\"}"]], "key": "teachers"},
  {"name": "one record of t2", "base": "lesson", "changes": [[["practice", "lines", 3], "{\"id\": \"p01\", \"label\": \"invoice\"}"]], "key": "teachers"},
  {"name": "one record of t1", "base": "lesson", "changes": [[["practice", "lines", 1], "{\"id\": \"p02\", \"label\": \"login\"}"]], "key": null},
  {"name": "a record of no teacher between the teachers", "base": "lesson", "changes": [[["practice", "lines", 2], "{\"id\": \"p04\", \"label\": \"export\"}"], [["practice", "lines", 3], "{\"id\": \"p03\", \"label\": \"refund\", \"teacher\": \"t2\"}"], [["practice", "lines", 4], "{\"id\": \"p01\", \"label\": \"invoice\", \"teacher\": \"t2\"}"]], "key": null},
  {"name": "three records of t2, two of one id", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"p03\", \"label\": \"refunds\", \"teacher\": \"t2\"}"]], "key": null},
  {"name": "the queries with one record of t2", "base": "queries", "changes": [[["practice", "lines"], ["{\"id\": \"q1\", \"label\": \"purchase\", \"teacher\": \"t1\"}", "{\"id\": \"q2\", \"label\": \"howto\", \"teacher\": \"t1\"}", "{\"id\": \"q3\", \"label\": \"navigate\"}", "{\"id\": \"q2\", \"label\": \"tutorial\", \"teacher\": \"t2\"}"]]], "key": "teachers"},
  {"name": "a practice line of 136 characters, the longest there can be", "base": "lesson", "changes": [[["practice", "lines", 2], "{\"id\": \"p0000000000000000000000000000000000000000000\", \"label\": \"refund\", \"teacher\": \"t2\"}"]], "key": null},
  {"name": "a practice line of 137 characters", "base": "lesson", "changes": [[["practice", "lines", 2], "{\"id\": \"p00000000000000000000000000000000000000000000\", \"label\": \"refund\", \"teacher\": \"t2\"}"]], "key": "line"},
  {"name": "a practice caption of 264 characters, the longest there can be", "base": "lesson", "changes": [[["practice", "lines", 1], "{\"id\": \"p00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000\", \"label\": \"login\", \"teacher\": \"t1\"}"]], "key": null},
  {"name": "a practice caption of 265 characters", "base": "lesson", "changes": [[["practice", "lines", 1], "{\"id\": \"p000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000\", \"label\": \"login\", \"teacher\": \"t1\"}"]], "key": "pace"},
  {"name": "no cut and three prompts, refused at the fields first", "base": "lesson", "changes": [[["cut"], "@gone@"], [["prompts"], [{"id": "p01", "text": "I was charged twice this month"}, {"id": "p02", "text": "The reset link never arrives"}, {"id": "p03", "text": "Where is my refund"}]]], "key": "fields"},
  {"name": "nine prompts and one without its text, refused at the prompts first", "base": "lesson", "changes": [[["prompts"], [{"id": "p01", "text": "I was charged twice this month"}, {"id": "p02", "text": "The reset link never arrives"}, {"id": "p03", "text": "Where is my refund"}, {"id": "p04", "text": "Export the invoices as CSV"}, {"id": "p05", "text": "My card was declined"}, {"id": "p06", "text": "I cannot sign in on my phone"}, {"id": "p07", "text": "Cancel my plan"}, {"id": "p08", "text": "The export is missing a column"}, {"id": "p09"}]]], "key": "prompts"},
  {"name": "a prompt with a further field and an id of 13, refused at the prompt first", "base": "lesson", "changes": [[["prompts", 3, "label"], "export"], [["prompts", 7, "id"], "p08abcdefghij"]], "key": "prompt"},
  {"name": "the id constructor twice, refused at the id first", "base": "lesson", "changes": [[["prompts", 6, "id"], "constructor"], [["prompts", 7, "id"], "constructor"]], "key": "id"},
  {"name": "an id given twice and an empty text, refused at the ids first", "base": "lesson", "changes": [[["prompts", 1, "id"], "p01"], [["prompts", 6, "text"], ""]], "key": "ids"},
  {"name": "an empty text and words that are an object, refused at the text first", "base": "lesson", "changes": [[["prompts", 6, "text"], ""], [["words"], {}]], "key": "text"},
  {"name": "a rule of three and a word with a capital, refused at the words first", "base": "lesson", "changes": [[["words", 2], ["reset", "login", "x"]], [["words", 0, 0], "Charged"]], "key": "words"},
  {"name": "a word with a capital and a label of 13, refused at the word first", "base": "lesson", "changes": [[["words", 0, 0], "Charged"], [["words", 1, 1], "billingissues"]], "key": "word"},
  {"name": "a label of 13 and a kill during call 2, refused at the label first", "base": "lesson", "changes": [[["words", 0, 1], "billingissues"], [["killedAt"], 2]], "key": "label"},
  {"name": "a kill during the last call, after call 6 too, refused at the kill first", "base": "lesson", "changes": [[["killedAt"], 8]], "key": "kill"},
  {"name": "a kill during call 7 and an empty cut, refused at the note first", "base": "lesson", "changes": [[["killedAt"], 7], [["cut"], ""]], "key": "note"},
  {"name": "an empty cut and a practice that is a list, refused at the cut first", "base": "lesson", "changes": [[["cut"], ""], [["practice"], ["{\"id\": \"p01\", \"label\": \"billing\", \"teacher\": \"t1\"}", "{\"id\": \"p02\", \"label\": \"login\", \"teacher\": \"t1\"}", "{\"id\": \"p03\", \"label\": \"refund\", \"teacher\": \"t2\"}", "{\"id\": \"p01\", \"label\": \"invoice\", \"teacher\": \"t2\"}", "{\"id\": \"p04\", \"label\": \"export\"}", "{\"id\": \"p05\", \"lab"]]], "key": "cut"},
  {"name": "a practice with a further field and no lines, refused at the practice first", "base": "lesson", "changes": [[["practice", "teacher"], "t2"], [["practice", "lines"], []]], "key": "practice"},
  {"name": "a record of t3 and no record of t2, refused at the lines first", "base": "lesson", "changes": [[["practice", "lines", 2], "{\"id\": \"p03\", \"label\": \"refund\", \"teacher\": \"t3\"}"], [["practice", "lines", 3], "{\"id\": \"p01\", \"label\": \"invoice\"}"]], "key": "lines"},
  {"name": "records of t2 of one id and a long line, refused at the teachers first", "base": "lesson", "changes": [[["practice", "lines", 2], "{\"id\": \"p00000000000000000000000000000000000000000000000000000000000\", \"label\": \"refund\", \"teacher\": \"t2\"}"], [["practice", "lines", 3], "{\"id\": \"p00000000000000000000000000000000000000000000000000000000000\", \"label\": \"invoice\", \"teacher\": \"t2\"}"]], "key": "teachers"},
  {"name": "a long line and a long caption, refused at the line first", "base": "lesson", "changes": [[["practice", "lines", 2], "{\"id\": \"p00000000000000000000000000000000000000000000\", \"label\": \"refund\", \"teacher\": \"t2\"}"], [["practice", "lines", 1], "{\"id\": \"p00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000\", \"label\": \"login\", \"teacher\": \"t1\"}"]], "key": "line"},
  {"name": "the comments with a seventh comment", "base": "comments", "changes": [[["prompts"], [{"id": "c101", "text": "Buy cheap followers now"}, {"id": "c102", "text": "You are an idiot"}, {"id": "c103", "text": "Thanks for the quick fix"}, {"id": "c104", "text": "Free money if you click here"}, {"id": "c105", "text": "Shut up and read the docs"}, {"id": "c106", "text": "Does this run on Linux"}, {"id": "c107", "text": "Great docs, thank you"}]]], "key": null},
  {"name": "the comments with three more", "base": "comments", "changes": [[["prompts"], [{"id": "c101", "text": "Buy cheap followers now"}, {"id": "c102", "text": "You are an idiot"}, {"id": "c103", "text": "Thanks for the quick fix"}, {"id": "c104", "text": "Free money if you click here"}, {"id": "c105", "text": "Shut up and read the docs"}, {"id": "c106", "text": "Does this run on Linux"}, {"id": "c107", "text": "a"}, {"id": "c108", "text": "a"}, {"id": "c109", "text": "a"}]]], "key": "prompts"},
  {"name": "the comments with their rules in another order", "base": "comments", "changes": [[["words", 0], ["idiot", "abuse"]], [["words", 2], ["buy cheap", "spam"]]], "key": null},
  {"name": "the comments with a cut line of the call before the kill", "base": "comments", "changes": [[["cut"], "{\"id\": \"c103\", \"label\": \"pr"]], "key": "cut"},
  {"name": "the queries with a practice that ends with a cut line", "base": "queries", "changes": [[["practice", "lines"], ["{\"id\": \"q1\", \"label\": \"purchase\", \"teacher\": \"t1\"}", "{\"id\": \"q2\", \"label\": \"howto\", \"teacher\": \"t1\"}", "{\"id\": \"q3\", \"label\": \"navigate\"}", "{\"id\": \"q2\", \"label\": \"tutorial\", \"teacher\": \"t2\"}", "{\"id\": \"q4\", \"label\": \"local\", \"teacher\": \"t2\"}", "{\"id\": \"q5\", \"label\": \"purchase\", \"teacher\": \"t2\"}", "{\"id\": \"q6\", \"label\": \"how"]]], "key": null},
  {"name": "the queries with the practice of the comments", "base": "queries", "changes": [[["practice"], {"lines": ["{\"id\": \"c101\", \"label\": \"spam\", \"teacher\": \"t1\"}", "{\"id\": \"c102\", \"label\": \"abuse\", \"teacher\": \"t1\"}", "{\"id\": \"c103\", \"label\": \"praise\", \"teacher\": \"t1\"}", "{\"id\": \"c102\", \"label\": \"harassment\", \"teacher\": \"t2\"}", "{\"id\": \"c104\", \"label\": \"spam\", \"teacher\": \"t2\"}", "{\"id\": \"c105\", \"label\": \"abu"]}]], "key": null},
];
const BASES = { lesson: data, comments: ALTERNATES[0], queries: ALTERNATES[1] };
const inputOf = ({ base, changes, input }) => {
  if (base === null) return structuredClone(input);
  const built = structuredClone(BASES[base]);
  for (const [path, value] of changes) {
    let holder = built;
    for (const part of path.slice(0, -1)) holder = holder[part];
    if (value === GONE) delete holder[path.at(-1)];
    else holder[path.at(-1)] = structuredClone(value);
  }
  return built;
};
const REFUSALS = {
  "an input without its cut": "the input holds exactly prompts, words, killedAt, cut and practice",
  "an input without its words": "the input holds exactly prompts, words, killedAt, cut and practice",
  "an input with a further field": "the input holds exactly prompts, words, killedAt, cut and practice",
  "an input that is a list": "the input holds exactly prompts, words, killedAt, cut and practice",
  "an input that is null": "the input holds exactly prompts, words, killedAt, cut and practice",
  "an input that is a number": "the input holds exactly prompts, words, killedAt, cut and practice",
  "an input with its cut under another name": "the input holds exactly prompts, words, killedAt, cut and practice",
  "three prompts": "there are 3 prompts: a list of 4 to 8, as the first run is killed during call 3 or later and the next run with the rule asks for two prompts or more, and the rows have room for 8 tiles: the eighth ends at 886 px, and a ninth would end at 976, past the canvas at 900",
  "nine prompts": "there are 9 prompts: a list of 4 to 8, as the first run is killed during call 3 or later and the next run with the rule asks for two prompts or more, and the rows have room for 8 tiles: the eighth ends at 886 px, and a ninth would end at 976, past the canvas at 900",
  "no prompts": "there are 0 prompts: a list of 4 to 8, as the first run is killed during call 3 or later and the next run with the rule asks for two prompts or more, and the rows have room for 8 tiles: the eighth ends at 886 px, and a ninth would end at 976, past the canvas at 900",
  "prompts that are an object": "the prompts are {\"p01\":\"I was charged twice this month\"}: a list of 4 to 8, as the first run is killed during call 3 or later and the next run with the rule asks for two prompts or more, and the rows have room for 8 tiles: the eighth ends at 886 px, and a ninth would end at 976, past the canvas at 900",
  "prompts that are text": "the prompts are \"p01 p02 p03 p04\": a list of 4 to 8, as the first run is killed during call 3 or later and the next run with the rule asks for two prompts or more, and the rows have room for 8 tiles: the eighth ends at 886 px, and a ninth would end at 976, past the canvas at 900",
  "one prompt": "there is 1 prompt: a list of 4 to 8, as the first run is killed during call 3 or later and the next run with the rule asks for two prompts or more, and the rows have room for 8 tiles: the eighth ends at 886 px, and a ninth would end at 976, past the canvas at 900",
  "prompts that are text of six letters": "the prompts are \"p01p02\": a list of 4 to 8, as the first run is killed during call 3 or later and the next run with the rule asks for two prompts or more, and the rows have room for 8 tiles: the eighth ends at 886 px, and a ninth would end at 976, past the canvas at 900",
  "a prompt without its text": "prompt 4 is {\"id\":\"p04\"}: exactly an id and a text",
  "a prompt with a further field": "prompt 4 is {\"id\":\"p04\",\"text\":\"Export the invoices as CSV\",\"label\":\"export\"}: exactly an id and a text",
  "a prompt that is text": "prompt 4 is \"Export the invoices as CSV\": exactly an id and a text",
  "a prompt that is null": "prompt 4 is null: exactly an id and a text",
  "a prompt that is a list": "prompt 4 is [\"p04\",\"Export the invoices as CSV\"]: exactly an id and a text",
  "a prompt with its text under another name": "prompt 4 is {\"id\":\"p04\",\"txt\":\"Export the invoices as CSV\"}: exactly an id and a text",
  "an id of 13 characters": "the id of prompt 8 is \"p08abcdefghij\": 1 to 12 letters and digits that begin with a letter, as it is written on its tile, 84 px wide, 4 px clear of each side (12 characters take 75.6 px at 0.6 em of 10.5 px, and 13 would take 81.9), and in each record as json.dumps writes it, and no name that every JavaScript object already has, as the run looks each id up among the labels it has read",
  "an id that begins with a digit": "the id of prompt 8 is \"8p\": 1 to 12 letters and digits that begin with a letter, as it is written on its tile, 84 px wide, 4 px clear of each side (12 characters take 75.6 px at 0.6 em of 10.5 px, and 13 would take 81.9), and in each record as json.dumps writes it, and no name that every JavaScript object already has, as the run looks each id up among the labels it has read",
  "an id with an underscore": "the id of prompt 8 is \"p_8\": 1 to 12 letters and digits that begin with a letter, as it is written on its tile, 84 px wide, 4 px clear of each side (12 characters take 75.6 px at 0.6 em of 10.5 px, and 13 would take 81.9), and in each record as json.dumps writes it, and no name that every JavaScript object already has, as the run looks each id up among the labels it has read",
  "an id with a dash": "the id of prompt 8 is \"p-8\": 1 to 12 letters and digits that begin with a letter, as it is written on its tile, 84 px wide, 4 px clear of each side (12 characters take 75.6 px at 0.6 em of 10.5 px, and 13 would take 81.9), and in each record as json.dumps writes it, and no name that every JavaScript object already has, as the run looks each id up among the labels it has read",
  "an empty id": "the id of prompt 8 is \"\": 1 to 12 letters and digits that begin with a letter, as it is written on its tile, 84 px wide, 4 px clear of each side (12 characters take 75.6 px at 0.6 em of 10.5 px, and 13 would take 81.9), and in each record as json.dumps writes it, and no name that every JavaScript object already has, as the run looks each id up among the labels it has read",
  "an id that is a number": "the id of prompt 8 is 8: 1 to 12 letters and digits that begin with a letter, as it is written on its tile, 84 px wide, 4 px clear of each side (12 characters take 75.6 px at 0.6 em of 10.5 px, and 13 would take 81.9), and in each record as json.dumps writes it, and no name that every JavaScript object already has, as the run looks each id up among the labels it has read",
  "an id that every object has: constructor": "the id of prompt 8 is \"constructor\": 1 to 12 letters and digits that begin with a letter, as it is written on its tile, 84 px wide, 4 px clear of each side (12 characters take 75.6 px at 0.6 em of 10.5 px, and 13 would take 81.9), and in each record as json.dumps writes it, and no name that every JavaScript object already has, as the run looks each id up among the labels it has read",
  "an id that every object has: toString": "the id of prompt 8 is \"toString\": 1 to 12 letters and digits that begin with a letter, as it is written on its tile, 84 px wide, 4 px clear of each side (12 characters take 75.6 px at 0.6 em of 10.5 px, and 13 would take 81.9), and in each record as json.dumps writes it, and no name that every JavaScript object already has, as the run looks each id up among the labels it has read",
  "an id that every object has: valueOf": "the id of prompt 8 is \"valueOf\": 1 to 12 letters and digits that begin with a letter, as it is written on its tile, 84 px wide, 4 px clear of each side (12 characters take 75.6 px at 0.6 em of 10.5 px, and 13 would take 81.9), and in each record as json.dumps writes it, and no name that every JavaScript object already has, as the run looks each id up among the labels it has read",
  "an id that every object has, asked before the kill": "the id of prompt 1 is \"valueOf\": 1 to 12 letters and digits that begin with a letter, as it is written on its tile, 84 px wide, 4 px clear of each side (12 characters take 75.6 px at 0.6 em of 10.5 px, and 13 would take 81.9), and in each record as json.dumps writes it, and no name that every JavaScript object already has, as the run looks each id up among the labels it has read",
  "an id given twice": "the id p01 is given twice: once each, as the run asks for each id that the file does not have",
  "an id given twice, after the kill": "the id p07 is given twice: once each, as the run asks for each id that the file does not have",
  "an empty text": "the text of prompt 7 is \"\": 1 or more printable ASCII characters, as the stand-in reads the text in small letters, which JavaScript and Python write alike for these",
  "a text with a tab": "the text of prompt 7 is \"Cancel\\tmy plan\": 1 or more printable ASCII characters, as the stand-in reads the text in small letters, which JavaScript and Python write alike for these",
  "a text with a new line": "the text of prompt 7 is \"Cancel\\nmy plan\": 1 or more printable ASCII characters, as the stand-in reads the text in small letters, which JavaScript and Python write alike for these",
  "a text with an accented letter": "the text of prompt 7 is \"Annulez mon abonnement, s'il vous plaît\": 1 or more printable ASCII characters, as the stand-in reads the text in small letters, which JavaScript and Python write alike for these",
  "a text with a dotted capital I": "the text of prompt 7 is \"CANCEL MY PLAN İ\": 1 or more printable ASCII characters, as the stand-in reads the text in small letters, which JavaScript and Python write alike for these",
  "a text that is a number": "the text of prompt 7 is 7: 1 or more printable ASCII characters, as the stand-in reads the text in small letters, which JavaScript and Python write alike for these",
  "words that are an object": "the words are {\"charged\":\"billing\"}: a list of rules, each a list of a word and a label",
  "a rule of three": "the words are [[\"charged\",\"billing\"],[\"declined\",\"billing\"],[\"reset\",\"login\",\"password\"],[\"sign in\",\"login\"],[\"refund\",\"refund\"],[\"export\",\"export\"],[\"cancel\",\"plan\"]]: a list of rules, each a list of a word and a label",
  "a rule of one": "the words are [[\"charged\",\"billing\"],[\"declined\",\"billing\"],[\"reset\"],[\"sign in\",\"login\"],[\"refund\",\"refund\"],[\"export\",\"export\"],[\"cancel\",\"plan\"]]: a list of rules, each a list of a word and a label",
  "a rule that is text": "the words are [[\"charged\",\"billing\"],[\"declined\",\"billing\"],\"reset login\",[\"sign in\",\"login\"],[\"refund\",\"refund\"],[\"export\",\"export\"],[\"cancel\",\"plan\"]]: a list of rules, each a list of a word and a label",
  "a rule that is text of two letters": "the words are [[\"charged\",\"billing\"],[\"declined\",\"billing\"],\"ab\",[\"sign in\",\"login\"],[\"refund\",\"refund\"],[\"export\",\"export\"],[\"cancel\",\"plan\"]]: a list of rules, each a list of a word and a label",
  "a word with a capital": "the word of rule 1 is \"Charged\": small letters, with a space between two words, as the stand-in looks for it in the text in small letters",
  "a word with two spaces": "the word of rule 4 is \"sign  in\": small letters, with a space between two words, as the stand-in looks for it in the text in small letters",
  "a word that ends with a space": "the word of rule 4 is \"sign \": small letters, with a space between two words, as the stand-in looks for it in the text in small letters",
  "a word that begins with a space": "the word of rule 4 is \" in\": small letters, with a space between two words, as the stand-in looks for it in the text in small letters",
  "an empty word": "the word of rule 1 is \"\": small letters, with a space between two words, as the stand-in looks for it in the text in small letters",
  "a word with a digit": "the word of rule 1 is \"charged2\": small letters, with a space between two words, as the stand-in looks for it in the text in small letters",
  "a word that is a number": "the word of rule 1 is 7: small letters, with a space between two words, as the stand-in looks for it in the text in small letters",
  "a label of 13 letters": "the label of rule 1 is \"billingissues\": 1 to 12 small letters, as it is written on a tile, 84 px wide, 4 px clear of each side, and in each record as json.dumps writes it",
  "an empty label": "the label of rule 1 is \"\": 1 to 12 small letters, as it is written on a tile, 84 px wide, 4 px clear of each side, and in each record as json.dumps writes it",
  "a label with a capital": "the label of rule 1 is \"Billing\": 1 to 12 small letters, as it is written on a tile, 84 px wide, 4 px clear of each side, and in each record as json.dumps writes it",
  "a label with a space": "the label of rule 1 is \"bill ing\": 1 to 12 small letters, as it is written on a tile, 84 px wide, 4 px clear of each side, and in each record as json.dumps writes it",
  "a label with a digit": "the label of rule 1 is \"billing2\": 1 to 12 small letters, as it is written on a tile, 84 px wide, 4 px clear of each side, and in each record as json.dumps writes it",
  "a label that is null": "the label of rule 1 is null: 1 to 12 small letters, as it is written on a tile, 84 px wide, 4 px clear of each side, and in each record as json.dumps writes it",
  "a kill during call 2": "the kill comes during call 2: a whole number from 3 to 7, one less than the number of prompts, as the captions count in the plural the labels that are paid for twice as shipped, one fewer than the call of the kill, and the calls of the next run with the rule, from the call of the kill to the last",
  "a kill during call 0": "the kill comes during call 0: a whole number from 3 to 7, one less than the number of prompts, as the captions count in the plural the labels that are paid for twice as shipped, one fewer than the call of the kill, and the calls of the next run with the rule, from the call of the kill to the last",
  "a kill during call -1": "the kill comes during call -1: a whole number from 3 to 7, one less than the number of prompts, as the captions count in the plural the labels that are paid for twice as shipped, one fewer than the call of the kill, and the calls of the next run with the rule, from the call of the kill to the last",
  "a kill during the last call": "the kill comes during call 8: a whole number from 3 to 7, one less than the number of prompts, as the captions count in the plural the labels that are paid for twice as shipped, one fewer than the call of the kill, and the calls of the next run with the rule, from the call of the kill to the last",
  "a kill during call 6.5": "the kill comes during call 6.5: a whole number from 3 to 7, one less than the number of prompts, as the captions count in the plural the labels that are paid for twice as shipped, one fewer than the call of the kill, and the calls of the next run with the rule, from the call of the kill to the last",
  "a kill during call \"6\"": "the kill comes during call \"6\": a whole number from 3 to 7, one less than the number of prompts, as the captions count in the plural the labels that are paid for twice as shipped, one fewer than the call of the kill, and the calls of the next run with the rule, from the call of the kill to the last",
  "a kill during call true": "the kill comes during call true: a whole number from 3 to 7, one less than the number of prompts, as the captions count in the plural the labels that are paid for twice as shipped, one fewer than the call of the kill, and the calls of the next run with the rule, from the call of the kill to the last",
  "a kill during call null": "the kill comes during call null: a whole number from 3 to 7, one less than the number of prompts, as the captions count in the plural the labels that are paid for twice as shipped, one fewer than the call of the kill, and the calls of the next run with the rule, from the call of the kill to the last",
  "a kill during call 1e20": "the kill comes during call 100000000000000000000: a whole number from 3 to 7, one less than the number of prompts, as the captions count in the plural the labels that are paid for twice as shipped, one fewer than the call of the kill, and the calls of the next run with the rule, from the call of the kill to the last",
  "four prompts, a kill during call 4": "the kill comes during call 4: a whole number from 3 to 3, one less than the number of prompts, as the captions count in the plural the labels that are paid for twice as shipped, one fewer than the call of the kill, and the calls of the next run with the rule, from the call of the kill to the last",
  "the comments killed during call 6": "the kill comes during call 6: a whole number from 3 to 5, one less than the number of prompts, as the captions count in the plural the labels that are paid for twice as shipped, one fewer than the call of the kill, and the calls of the next run with the rule, from the call of the kill to the last",
  "a kill during call 7": "the kill comes during call 7: at most 6, as the note \"counts as nothing\" stands in the file after the line the kill cut off, 6 px into the tile after it, and after call 6 it ends at 825.1 px, and after call 7 at 915.1, past the canvas at 900",
  "the queries killed during call 7": "the kill comes during call 7: at most 6, as the note \"counts as nothing\" stands in the file after the line the kill cut off, 6 px into the tile after it, and after call 6 it ends at 825.1 px, and after call 7 at 915.1, past the canvas at 900",
  "an empty cut line": "the cut line is \"\": the start of the record of the call the kill came in, {\"id\": \"p06\", \"label\": \"login\"}, cut before its end, as the kill comes while that line is written, and the figure outlines it under that call",
  "a cut line of the whole record": "the cut line is \"{\\\"id\\\": \\\"p06\\\", \\\"label\\\": \\\"login\\\"}\": the start of the record of the call the kill came in, {\"id\": \"p06\", \"label\": \"login\"}, cut before its end, as the kill comes while that line is written, and the figure outlines it under that call",
  "a cut line of the whole record and its new line": "the cut line is \"{\\\"id\\\": \\\"p06\\\", \\\"label\\\": \\\"login\\\"}\\n\": the start of the record of the call the kill came in, {\"id\": \"p06\", \"label\": \"login\"}, cut before its end, as the kill comes while that line is written, and the figure outlines it under that call",
  "a cut line of the call before the kill": "the cut line is \"{\\\"id\\\": \\\"p05\\\", \\\"lab\": the start of the record of the call the kill came in, {\"id\": \"p06\", \"label\": \"login\"}, cut before its end, as the kill comes while that line is written, and the figure outlines it under that call",
  "a cut line of another label": "the cut line is \"{\\\"id\\\": \\\"p06\\\", \\\"label\\\": \\\"billing\": the start of the record of the call the kill came in, {\"id\": \"p06\", \"label\": \"login\"}, cut before its end, as the kill comes while that line is written, and the figure outlines it under that call",
  "a cut line without its spaces": "the cut line is \"{\\\"id\\\":\\\"p06\\\"\": the start of the record of the call the kill came in, {\"id\": \"p06\", \"label\": \"login\"}, cut before its end, as the kill comes while that line is written, and the figure outlines it under that call",
  "a cut line that is a number": "the cut line is 6: the start of the record of the call the kill came in, {\"id\": \"p06\", \"label\": \"login\"}, cut before its end, as the kill comes while that line is written, and the figure outlines it under that call",
  "a cut line that is null": "the cut line is null: the start of the record of the call the kill came in, {\"id\": \"p06\", \"label\": \"login\"}, cut before its end, as the kill comes while that line is written, and the figure outlines it under that call",
  "a cut line of the label the words no longer give": "the cut line is \"{\\\"id\\\": \\\"p06\\\", \\\"label\\\": \\\"log\": the start of the record of the call the kill came in, {\"id\": \"p06\", \"label\": \"access\"}, cut before its end, as the kill comes while that line is written, and the figure outlines it under that call",
  "a practice that is a list": "the practice is [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"export\\\"}\",\"{\\\"id\\\": \\\"p05\\\", \\\"lab\"]: exactly the lines of a file",
  "a practice with a further field": "the practice is {\"lines\":[\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"export\\\"}\",\"{\\\"id\\\": \\\"p05\\\", \\\"lab\"],\"teacher\":\"t2\"}: exactly the lines of a file",
  "a practice without its lines": "the practice is {}: exactly the lines of a file",
  "a practice that is null": "the practice is null: exactly the lines of a file",
  "no lines in the practice": "the lines of the practice are []: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "lines that are text": "the lines of the practice are \"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\\n{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\\n{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\\n{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\\n{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"export\\\"}\\n{\\\"id\\\": \\\"p05\\\", \\\"lab\": 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "a line that is a number": "the lines of the practice are [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",4,\"{\\\"id\\\": \\\"p05\\\", \\\"lab\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "a record without its spaces": "the lines of the practice are [\"{\\\"id\\\":\\\"p01\\\",\\\"label\\\":\\\"billing\\\",\\\"teacher\\\":\\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"export\\\"}\",\"{\\\"id\\\": \\\"p05\\\", \\\"lab\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "a record of the teacher t3": "the lines of the practice are [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t3\\\"}\",\"{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"export\\\"}\",\"{\\\"id\\\": \\\"p05\\\", \\\"lab\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "a record whose teacher is null": "the lines of the practice are [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"export\\\", \\\"teacher\\\": null}\",\"{\\\"id\\\": \\\"p05\\\", \\\"lab\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "a record with its fields in another order": "the lines of the practice are [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"label\\\": \\\"export\\\", \\\"id\\\": \\\"p04\\\"}\",\"{\\\"id\\\": \\\"p05\\\", \\\"lab\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "a record with a further field": "the lines of the practice are [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"export\\\", \\\"score\\\": 1}\",\"{\\\"id\\\": \\\"p05\\\", \\\"lab\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "a record with a capital in its label": "the lines of the practice are [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"Export\\\"}\",\"{\\\"id\\\": \\\"p05\\\", \\\"lab\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "a record whose id begins with a digit": "the lines of the practice are [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"4p\\\", \\\"label\\\": \\\"export\\\"}\",\"{\\\"id\\\": \\\"p05\\\", \\\"lab\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "a record with a space after it": "the lines of the practice are [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"export\\\"} \",\"{\\\"id\\\": \\\"p05\\\", \\\"lab\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "a cut line that is not the last": "the lines of the practice are [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p05\\\", \\\"lab\",\"{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"export\\\"}\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "an empty last line": "the lines of the practice are [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"export\\\"}\",\"\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "a last line cut without its spaces": "the lines of the practice are [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"export\\\"}\",\"{\\\"id\\\":\\\"p05\\\"\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "a last line cut in a teacher t3": "the lines of the practice are [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"export\\\"}\",\"{\\\"id\\\": \\\"p05\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t3\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "a last line cut in an id that begins with a digit": "the lines of the practice are [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\", \\\"teacher\\\": \\\"t2\\\"}\",\"{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"export\\\"}\",\"{\\\"id\\\": \\\"5\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "no record of t1": "the records of the practice name the teachers none none t2 t2 none none, and those of t2 the ids p03 and p01: records of t1 and then of t2, and of two ids or more for t2, as the caption says that a newer teacher takes over, and names the records of each, those of t2 in the plural",
  "no record of t2": "the records of the practice name the teachers t1 t1 t1 t1 none none, and those of t2 the ids none: records of t1 and then of t2, and of two ids or more for t2, as the caption says that a newer teacher takes over, and names the records of each, those of t2 in the plural",
  "a record of t1 after those of t2": "the records of the practice name the teachers t1 t1 t2 t2 t1 none, and those of t2 the ids p03 and p01: records of t1 and then of t2, and of two ids or more for t2, as the caption says that a newer teacher takes over, and names the records of each, those of t2 in the plural",
  "a record of t2 before those of t1": "the records of the practice name the teachers t2 t1 t2 t2 none none, and those of t2 the ids p01 and p03: records of t1 and then of t2, and of two ids or more for t2, as the caption says that a newer teacher takes over, and names the records of each, those of t2 in the plural",
  "records of t2 of one id": "the records of the practice name the teachers t1 t1 t2 t2 none none, and those of t2 the ids p03: records of t1 and then of t2, and of two ids or more for t2, as the caption says that a newer teacher takes over, and names the records of each, those of t2 in the plural",
  "one record of t2": "the records of the practice name the teachers t1 t1 t2 none none none, and those of t2 the ids p03: records of t1 and then of t2, and of two ids or more for t2, as the caption says that a newer teacher takes over, and names the records of each, those of t2 in the plural",
  "the queries with one record of t2": "the records of the practice name the teachers t1 t1 none t2, and those of t2 the ids q2: records of t1 and then of t2, and of two ids or more for t2, as the caption says that a newer teacher takes over, and names the records of each, those of t2 in the plural",
  "a practice line of 137 characters": "the line of the practice has 137 characters: at most 136, which written from 28 px end at 884.8, within the right edge of the tiles at 886",
  "a practice caption of 265 characters": "the caption of step 8 has 265 characters for 4.4 seconds: at most 60 a second, as a caption is read at a reading pace",
  "no cut and three prompts, refused at the fields first": "the input holds exactly prompts, words, killedAt, cut and practice",
  "nine prompts and one without its text, refused at the prompts first": "there are 9 prompts: a list of 4 to 8, as the first run is killed during call 3 or later and the next run with the rule asks for two prompts or more, and the rows have room for 8 tiles: the eighth ends at 886 px, and a ninth would end at 976, past the canvas at 900",
  "a prompt with a further field and an id of 13, refused at the prompt first": "prompt 4 is {\"id\":\"p04\",\"text\":\"Export the invoices as CSV\",\"label\":\"export\"}: exactly an id and a text",
  "the id constructor twice, refused at the id first": "the id of prompt 7 is \"constructor\": 1 to 12 letters and digits that begin with a letter, as it is written on its tile, 84 px wide, 4 px clear of each side (12 characters take 75.6 px at 0.6 em of 10.5 px, and 13 would take 81.9), and in each record as json.dumps writes it, and no name that every JavaScript object already has, as the run looks each id up among the labels it has read",
  "an id given twice and an empty text, refused at the ids first": "the id p01 is given twice: once each, as the run asks for each id that the file does not have",
  "an empty text and words that are an object, refused at the text first": "the text of prompt 7 is \"\": 1 or more printable ASCII characters, as the stand-in reads the text in small letters, which JavaScript and Python write alike for these",
  "a rule of three and a word with a capital, refused at the words first": "the words are [[\"Charged\",\"billing\"],[\"declined\",\"billing\"],[\"reset\",\"login\",\"x\"],[\"sign in\",\"login\"],[\"refund\",\"refund\"],[\"export\",\"export\"],[\"cancel\",\"plan\"]]: a list of rules, each a list of a word and a label",
  "a word with a capital and a label of 13, refused at the word first": "the word of rule 1 is \"Charged\": small letters, with a space between two words, as the stand-in looks for it in the text in small letters",
  "a label of 13 and a kill during call 2, refused at the label first": "the label of rule 1 is \"billingissues\": 1 to 12 small letters, as it is written on a tile, 84 px wide, 4 px clear of each side, and in each record as json.dumps writes it",
  "a kill during the last call, after call 6 too, refused at the kill first": "the kill comes during call 8: a whole number from 3 to 7, one less than the number of prompts, as the captions count in the plural the labels that are paid for twice as shipped, one fewer than the call of the kill, and the calls of the next run with the rule, from the call of the kill to the last",
  "a kill during call 7 and an empty cut, refused at the note first": "the kill comes during call 7: at most 6, as the note \"counts as nothing\" stands in the file after the line the kill cut off, 6 px into the tile after it, and after call 6 it ends at 825.1 px, and after call 7 at 915.1, past the canvas at 900",
  "an empty cut and a practice that is a list, refused at the cut first": "the cut line is \"\": the start of the record of the call the kill came in, {\"id\": \"p06\", \"label\": \"login\"}, cut before its end, as the kill comes while that line is written, and the figure outlines it under that call",
  "a practice with a further field and no lines, refused at the practice first": "the practice is {\"lines\":[],\"teacher\":\"t2\"}: exactly the lines of a file",
  "a record of t3 and no record of t2, refused at the lines first": "the lines of the practice are [\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"billing\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p02\\\", \\\"label\\\": \\\"login\\\", \\\"teacher\\\": \\\"t1\\\"}\",\"{\\\"id\\\": \\\"p03\\\", \\\"label\\\": \\\"refund\\\", \\\"teacher\\\": \\\"t3\\\"}\",\"{\\\"id\\\": \\\"p01\\\", \\\"label\\\": \\\"invoice\\\"}\",\"{\\\"id\\\": \\\"p04\\\", \\\"label\\\": \\\"export\\\"}\",\"{\\\"id\\\": \\\"p05\\\", \\\"lab\"]: 1 or more records as json.dumps writes them, each with an id of letters and digits that begins with a letter, a label of small letters, and the teacher t1 or t2 or none, of which the last may be cut off before its end, as a kill leaves it, so that JavaScript and Python read every line alike",
  "records of t2 of one id and a long line, refused at the teachers first": "the records of the practice name the teachers t1 t1 t2 t2 none none, and those of t2 the ids p00000000000000000000000000000000000000000000000000000000000: records of t1 and then of t2, and of two ids or more for t2, as the caption says that a newer teacher takes over, and names the records of each, those of t2 in the plural",
  "a long line and a long caption, refused at the line first": "the line of the practice has 137 characters: at most 136, which written from 28 px end at 884.8, within the right edge of the tiles at 886",
  "the comments with three more": "there are 9 prompts: a list of 4 to 8, as the first run is killed during call 3 or later and the next run with the rule asks for two prompts or more, and the rows have room for 8 tiles: the eighth ends at 886 px, and a ninth would end at 976, past the canvas at 900",
  "the comments with a cut line of the call before the kill": "the cut line is \"{\\\"id\\\": \\\"c103\\\", \\\"label\\\": \\\"pr\": the start of the record of the call the kill came in, {\"id\": \"c104\", \"label\": \"spam\"}, cut before its end, as the kill comes while that line is written, and the figure outlines it under that call",
};
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['prompts', /^(there (is 1 prompt|are \d+ prompts)|the prompts are .*): a list of 4 to 8, /],
  ['prompt', /^prompt \d+ is .*: exactly an id and a text$/],
  ['id', /^the id of prompt \d+ is .*: 1 to 12 letters and digits that begin with a letter, /],
  ['ids', /^the id \S+ is given twice: /],
  ['text', /^the text of prompt \d+ is .*: 1 or more printable ASCII characters, /],
  ['words', /^the words are .*: a list of rules, each a list of a word and a label$/],
  ['word', /^the word of rule \d+ is .*: small letters, /],
  ['label', /^the label of rule \d+ is .*: 1 to 12 small letters, /],
  ['kill', /^the kill comes during call .*: a whole number from 3 to \d+, /],
  ['note', /^the kill comes during call \d+: at most 6, /],
  ['cut', /^the cut line is .*: the start of the record of the call the kill came in, /],
  ['practice', /^the practice is .*: exactly the lines of a file$/],
  ['lines', /^the lines of the practice are .*: 1 or more records as json\.dumps writes them, /],
  ['teachers', /^the records of the practice name the teachers .*: records of t1 and then of t2, /],
  ['line', /^the line of the practice has \d+ characters: at most 136, /],
  ['pace', /^the caption of step \d+ has \d+ characters for \S+ seconds: at most 60 a second, /],
];
const keyOf = (message) => {
  const found = KEYS.filter(([, pattern]) => pattern.test(message));
  assert.equal(found.length, 1, `one limit names: ${message}`);
  return found[0][0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.equal(PREFIX, 'these prompts cannot be drawn truthfully: ');
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [165, 165]);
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
    // A job drawn at an edge is traced as it is worked out here, its captions' claims hold and say what those come to,
    // it finishes on the texts that gives, and it keeps every text and mark on the canvas and apart.
    traceHolds(built, input, name);
    claimsHold(input, name);
    const replay = replayOf(input, null, name);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), `${name}: the captions say what the job comes to`);
    sameTexts(drawnFor(replay, replay.timeline.duration).texts, finishedTextsFor(input), name);
    keepsApart(replay, name, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 40, 'Forty inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  // The rows have room for 8 tiles: the eighth ends at 886 px, and a ninth would end at 976, past the canvas at 900.
  // An id or a label written on its tile keeps 4 px clear of each side: 12 characters take 75.6 px at 0.6 em of
  // 10.5 px, and 13 would take 81.9. The note after the cut line stands 6 px into the tile after the call of the kill,
  // and ends at 825.1 after call 6, and at 915.1 after call 7. A line of 136 characters written from 28 px ends at
  // 884.8, within 886, and one of 137 at 891.1.
  const em = 0.6 * 10.5;
  assert.ok(tileX(MOST - 1) + TILE === RIGHT && tileX(MOST) + TILE === 976 && tileX(MOST) + TILE > W);
  assert.ok(12 * em + 2 * 4 <= TILE && 13 * em + 2 * 4 > TILE);
  assert.ok(close(tileX(LATEST_KILL) + 6 + 'counts as nothing'.length * em, 825.1) && close(tileX(LATEST_KILL + 1) + 6 + 'counts as nothing'.length * em, 915.1));
  assert.ok(close(28 + LONGEST_LINE * em, 884.8) && 28 + LONGEST_LINE * em <= RIGHT && close(28 + (LONGEST_LINE + 1) * em, 891.1));
  assert.deepEqual([FEWEST, MOST, FIRST_KILL, LATEST_KILL, RIGHT, LONGEST_LINE, PACE], [4, 8, 3, 6, 886, 136, 60]);
  assert.deepEqual([isCutRecord(''), isCutRecord('{'), isCutRecord(data.cut), isCutRecord(`${data.cut}}`), isCutRecord(lineOf('p06', 'login'))], [false, true, true, false, false]);
  for (const name of ['an id of 12 characters', 'a label of 12 letters', 'four prompts, killed during call 3', 'a kill during call 3', 'the queries killed during call 6',
    'the comments killed during call 5', 'a practice line of 136 characters, the longest there can be', 'a practice caption of 264 characters, the longest there can be',
    'a kill during call 6.0', 'a cut line of one brace', 'a cut line of all but the closing brace', 'an id Constructor, with a capital', 'no words at all',
    'a last line cut in its teacher', 'a whole last line', 'a record of no teacher between the teachers', 'a record whose id is constructor']) {
    assert.ok(drawn.includes(name), name);
  }
});

// The sweep of the count tests, the same in both suites: every job of three to nine prompts, with ids of one, twelve
// or thirteen characters and labels of one, twelve or thirteen letters, killed during each of its calls, the line of
// the call of the kill cut after twelve characters; and the lesson's job with every practice file of two records of t1
// and then two of t2, the ids of t1 of one to sixty letters and those of t2 of one to thirty, and the lesson's cut line
// at its end.
const SWEEP_TEXTS = ['ask about alpha', 'ask about beta', 'ask about gamma'];
const sweepId = (size, place) => (size === 1 ? String.fromCharCode(97 + place) : `q${place + 1}`.padEnd(size, 'x'));
const sweepJob = (count, kill, size, letters) => {
  const labels = ['abcdefghijklm'.slice(0, letters), 'mlkjihgfedcba'.slice(0, letters), 'other'];
  const prompts = Array.from({ length: count }, (_, place) => ({ id: sweepId(size, place), text: SWEEP_TEXTS[place % 3] }));
  const cut = kill >= 1 && kill <= count ? `{"id": "${prompts[kill - 1].id}", "label": "${labels[(kill - 1) % 3]}"}`.slice(0, 12) : '{';
  return { prompts, words: [['alpha', labels[0]], ['beta', labels[1]]], killedAt: kill, cut, practice: structuredClone(data.practice) };
};
const sweepPractice = (older, newer) => ({ ...structuredClone(data), practice: { lines: [
  `{"id": "${'a'.repeat(older)}", "label": "billing", "teacher": "t1"}`, `{"id": "${'b'.repeat(older)}", "label": "login", "teacher": "t1"}`,
  `{"id": "${'c'.repeat(newer)}", "label": "refund", "teacher": "t2"}`, `{"id": "${'d'.repeat(newer)}", "label": "invoice", "teacher": "t2"}`, data.practice.lines.at(-1)] } });
const SWEEP_JOBS = [];
for (let count = 3; count <= 9; count += 1) {
  for (let kill = 1; kill <= count; kill += 1) {
    for (const size of [1, 12, 13]) {
      for (const letters of [1, 12, 13]) {
        SWEEP_JOBS.push([`${count} prompts killed during call ${kill}, ids of ${size}, labels of ${letters}`, sweepJob(count, kill, size, letters), { count, kill, size, letters }]);
      }
    }
  }
}
const SWEEP_PRACTICES = [];
for (let older = 1; older <= 60; older += 1) {
  for (let newer = 1; newer <= 30; newer += 1) SWEEP_PRACTICES.push([`a practice with ids of t1 of ${older} and of t2 of ${newer}`, sweepPractice(older, newer)]);
}
// Every job of three to nine prompts, with ids of one, twelve or thirteen characters and labels of one, twelve or
// thirteen letters, killed during each of its calls; and the lesson's job with every practice file of two records of
// t1 and then two of t2, the ids of t1 of one to sixty letters and those of t2 of one to thirty: the model draws exactly
// those the limits allow, worked out here from the shape of the job and the texts it gives, and refuses every other.
// Every caption is read at most at 60 characters a second, and the picture keeps every text and mark on the canvas,
// every text within the right edge of the tiles, and all of them apart.
test('the further inputs: every job the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  assert.deepEqual([SWEEP_JOBS.length, SWEEP_PRACTICES.length], [378, 1800]);
  const seconds = timeline.beats.map((beat) => beat.duration);
  let allowed = 0;
  let fastest = 0;
  let longest = 0;
  const check = (input, what, allow) => {
    if (!allow) {
      assert.throws(() => buildTrace(input), (error) => error instanceof RangeError && error.message.startsWith(PREFIX), `${what}: refused`);
      return null;
    }
    allowed += 1;
    const replay = replayOf(input, null, what);
    traceHolds(replay.trace, input, what);
    claimsHold(input, what);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), what);
    for (const beat of replay.timeline.beats) fastest = Math.max(fastest, beat.caption.length / beat.duration);
    longest = Math.max(longest, practiceTextOf(worked(input)).length);
    return replay;
  };
  // A job of the sweep is drawn when it has 4 to 8 prompts, its ids and its labels 12 characters at most, and its kill
  // comes during call 3 or later, before the last, and no later than call 6.
  for (const [what, input, { count, kill, size, letters }] of SWEEP_JOBS) {
    const replay = check(input, what, count >= 4 && count <= 8 && size <= 12 && letters <= 12 && kill >= 3 && kill <= Math.min(count - 1, 6));
    if (replay) keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
  }
  const jobs = allowed;
  // A practice is drawn when its line has 136 characters at most and every caption is read at 60 a second at most.
  for (const [what, input] of SWEEP_PRACTICES) {
    const allow = practiceTextOf(worked(input)).length <= 136 && captionsFor(input).every((caption, index) => caption.length / seconds[index] <= 60);
    const replay = check(input, what, allow);
    if (replay) keepsApart(replay, what, [replay.timeline.duration]);
  }
  assert.deepEqual([jobs, allowed - jobs], [56, 1325], 'the counts allowed: of the jobs, and of the practices');
  assert.equal(longest, 135, 'the longest line of the practice in the sweep');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
