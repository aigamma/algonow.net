// The lesson animation must replay the real cache: its trace is compared with
// the fixture the Python suite derives from solution.py and
// practice_answer.py, its timeline must be a reading pace, and its scenes must
// stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, teacher, keyShipped, keyComplete, labelAll, stalePlaces, textKeyShipped, textKey, COLUMN, CELL_WIDTH, rowY, ROW, W, H, askedPlaces, TEACHER, LANE_X, OUT_Y, PANEL, PRACTICE_PARTS } from '../scenarios/cache-teacher-labels-under-a-complete-key/visuals/labelCacheModel.js';

const at = (relative) => new URL(`../scenarios/cache-teacher-labels-under-a-complete-key/python/fixtures/${relative}`, import.meta.url);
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
const { prompts: PROMPTS, old: OLD, new: NEW } = data;
const V1 = ['billing', 'billing', 'outage', 'outage', 'account', 'billing', 'outage', 'billing', 'outage', 'billing', 'account', 'outage'];
const V2 = ['refund', 'billing', 'outage', 'account', 'account', 'refund', 'outage', 'billing', 'account', 'refund', 'account', 'outage'];
const STALE = [0, 3, 5, 8, 9];
const near = (one, other) => Math.abs(one - other) < 1e-9;
const direct = (model, instruction) => PROMPTS.map((prompt) => teacher(model, instruction, prompt, []));
const run = (model, instruction, cache, makeKey) => { const calls = []; return [labelAll(PROMPTS, model, instruction, cache, makeKey, calls), calls.length]; };
// A context that writes down the text and the rectangles that are drawn, with their color and how solid they are.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'fillRect') rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
// The cells of one column that are fully there, read back from what was drawn: place, color, and the label written in them.
function column(drawn, x) {
  return drawn.rects.filter((rect) => near(rect.x, x) && rect.w === CELL_WIDTH && rect.h === ROW - 4 && rect.alpha === 1 && rect.y < 340).map((rect) => {
    const place = Math.round((rect.y - 2 - rowY(0)) / ROW);
    const text = drawn.written.find((entry) => near(entry.x, x + 8) && near(entry.y, rowY(place) + 13));
    return { place, color: rect.color, label: text && text.text };
  });
}

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([direct('teacher-v1', OLD), direct('teacher-v2', NEW)], [V1, V2]);
  assert.deepEqual([teacher('teacher-v1', NEW, 'where is my refund', []), teacher('teacher-v2', OLD, 'cannot log in after the update', [])], ['refund', 'account'], 'the instruction alone changes one answer, and the teacher alone another');
  assert.deepEqual([keyShipped('teacher-v1', OLD, 'p'), keyShipped('teacher-v2', NEW, 'p')], ['p', 'p']);
  assert.notEqual(keyComplete('teacher-v1', OLD, 'p'), keyComplete('teacher-v2', OLD, 'p'));
  assert.notEqual(keyComplete('m', 'ab', 'c'), keyComplete('m', 'a', 'bc'), 'the key of the port cannot run two parts together either');
  for (const makeKey of [keyShipped, keyComplete]) {
    const cache = new Map();
    assert.deepEqual([run('teacher-v1', OLD, cache, makeKey), run('teacher-v1', OLD, cache, makeKey), cache.size], [[V1, 12], [V1, 0], 12]);
  }
  const shipped = new Map();
  run('teacher-v1', OLD, shipped, keyShipped);
  assert.deepEqual(run('teacher-v2', NEW, shipped, keyShipped), [V1, 0], 'as shipped the new teacher is never asked');
  assert.deepEqual(stalePlaces(V1, 'teacher-v2', NEW, PROMPTS), STALE);
  const rule = new Map();
  run('teacher-v1', OLD, rule, keyComplete);
  assert.deepEqual([run('teacher-v2', NEW, rule, keyComplete), run('teacher-v1', OLD, rule, keyComplete), rule.size], [[V2, 12], [V1, 0], 24], 'with the rule the new teacher is asked, and going back costs nothing');
  for (const [model, instruction] of [['teacher-v1', NEW], ['teacher-v2', OLD]]) assert.deepEqual(run(model, instruction, rule, keyComplete), [direct(model, instruction), 12]);
  assert.deepEqual([textKeyShipped('m', 'ab', 'c'), textKeyShipped('m', 'a', 'bc'), textKey('m', 'ab', 'c'), textKey('m', 'a', 'bc')], ['mabc', 'mabc', '["m", "ab", "c"]', '["m", "a", "bc"]']);
  assert.deepEqual([PROMPTS.length, PROMPTS[9]], [12, 'where is my refund'], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty-one seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['intro', 'first', 'changed', 'stale', 'rule', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ['12 prompts to label',
    'Run 1 asks teacher-v1 for all 12 labels, both ways. Run 2 asks for 0',
    'Then the teacher becomes teacher-v2, with a new instruction. As shipped the key is the prompt alone, so all 12 are found, and run 3 makes 0 calls',
    'the new teacher gives another label for 5 of the 12',
    'so run 3 makes 12 calls, and run 4 makes 0',
    '12 calls and 5 stale labels as shipped, 24 calls and 0 stale labels with the rule. The cache holds 12 labels, or 24',
    'two requests share the key mabc; as a JSON list, 24 requests have 24 keys']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['12 prompts; the teacher changes from teacher-v1 to teacher-v2, and the instruction gains a class',
    '1  teacher-v1, old instruction                   12      0                      12      0',
    '3  teacher-v2, new instruction                    0      5                      12      0',
    'as shipped, 5 of 12 labels in the new set are not what the new teacher gives; with the rule, 0',
    'the cache holds 12 labels as shipped, and 24 with the rule']) assert.ok(output.includes(printed), printed);
  for (const printed of ["as shipped, two requests share the key 'mabc'", '12 prompts under 2 teachers: 24 keys, all different, and each of them text']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('at the end of every step each column holds the labels that its cache holds', () => {
  const want = {
    intro: { shipped: 0, first: 0, second: 0, red: [] },
    first: { shipped: 12, first: 12, second: 0, red: [] },
    changed: { shipped: 12, first: 12, second: 0, red: [] },
    stale: { shipped: 12, first: 12, second: 0, red: STALE },
    rule: { shipped: 12, first: 12, second: 12, red: STALE },
    totals: { shipped: 12, first: 12, second: 12, red: STALE },
    practice: { shipped: 12, first: 12, second: 12, red: STALE },
  };
  for (const kind of kinds) {
    const drawn = recorder();
    drawScene(drawn.ctx, scene(endOf(kind)));
    const shipped = column(drawn, COLUMN.shipped);
    const first = column(drawn, COLUMN.first);
    const second = column(drawn, COLUMN.second);
    assert.deepEqual([shipped.length, first.length, second.length], [want[kind].shipped, want[kind].first, want[kind].second], `the cells at the end of ${kind}`);
    assert.deepEqual(shipped.map((cell) => cell.label), V1.slice(0, shipped.length), 'the cache that shipped holds the old teacher\'s labels, whatever the run');
    assert.deepEqual(first.map((cell) => cell.label), V1.slice(0, first.length));
    assert.deepEqual(second.map((cell) => cell.label), V2.slice(0, second.length), 'the second column of the rule holds the new teacher\'s labels');
    assert.deepEqual(shipped.filter((cell) => cell.color === '#5a2630').map((cell) => cell.place), want[kind].red, `the stale labels at the end of ${kind}`);
    assert.ok(first.every((cell) => cell.color === '#232d45') && second.every((cell) => cell.color === '#1f4a36'));
    const notes = drawn.written.filter((entry) => entry.text.startsWith('now: ') && entry.alpha === 1).map((entry) => [Math.round((entry.y - 13 - rowY(0)) / ROW), entry.text]);
    assert.deepEqual(notes, want[kind].red.map((place) => [place, `now: ${V2[place]}`]), 'beside every stale label stands the label that the new teacher gives');
  }
});

test('nothing is marked before it is looked up, and the new labels come after the old ones are told', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    if (now.filled > 0) assert.ok(near(now.listed, 12), `the prompts are listed before a label is cached ${where}`);
    if (now.looked > 0) assert.ok(near(now.filled, 12) && now.firstLine === 1, `the cache is full, and the first runs are told, before the teacher changes ${where}`);
    if (now.marked > 0) assert.ok(near(now.looked, 12), `every prompt is looked up before a label is called stale ${where}`);
    if (now.shippedLine > 0) assert.ok(near(now.marked, STALE.length), where);
    if (now.second > 0 || now.answered > 0) assert.equal(now.shippedLine, 1, `what shipped is told in full before the rule begins ${where}`);
    if (now.answered > 0) assert.equal(now.second, 1, `the second column has its name before it fills ${where}`);
    if (now.ruleLine > 0) assert.ok(near(now.answered, 12), where);
    if (now.cacheLine > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.cacheLine, 1, where);
  }
  const looking = recorder();
  drawScene(looking.ctx, scene(beatOf('changed').start + 1.7));
  const outlines = looking.rects.filter((rect) => rect.color === '#e9edf6' && rect.h === 1 && near(rect.x, COLUMN.shipped) && rect.alpha === 1);
  assert.ok(outlines.length >= 8 && outlines.length < 24 && outlines.length % 2 === 0, 'half way through the lookups, some of the cells that shipped are outlined and some are not yet');
  assert.equal(looking.rects.filter((rect) => rect.color === '#e9edf6' && rect.h === 1 && near(rect.x, COLUMN.first)).length, 0, 'the cells of the rule are not looked up in this step');
});

test('the final scene holds both caches, the five stale labels, and the practice line', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.second, end.firstLine, end.shippedLine, end.ruleLine, end.cacheLine, end.practiceLine], Array(6).fill(1));
  assert.deepEqual([end.listed, end.filled, end.looked, end.marked, end.answered], [12, 12, 12, 5, 12]);
  assert.deepEqual([end.old, end.fresh, end.staleRows], [V1, V2, STALE]);
  assert.deepEqual([end.models, end.instructions, end.cache, end.calls, end.practice], [['teacher-v1', 'teacher-v2'], ['old', 'new'], { shipped: 12, rule: 24 }, { shipped: 12, rule: 24 }, { shared: 'mabc', keys: 24 }]);
  assert.deepEqual(end.runs.map((row) => [row.shipped.calls, row.shipped.stale.length, row.rule.calls, row.rule.stale.length]), [[12, 0, 12, 0], [0, 0, 0, 0], [0, 5, 12, 0], [0, 5, 0, 0]]);
});

test('every sampled moment is consistent: values in range, and steps that only add', () => {
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    assert.ok(now.caption.length > 20, `caption at ${t}`);
    const values = [now.listed, now.filled, now.looked, now.marked, now.second, now.answered, now.firstLine, now.shippedLine, now.ruleLine, now.cacheLine, now.practiceLine];
    for (const value of [now.second, now.firstLine, now.shippedLine, now.ruleLine, now.cacheLine, now.practiceLine]) assert.ok(value >= 0 && value <= 1);
    for (const value of [now.listed, now.filled, now.looked, now.answered]) assert.ok(value >= 0 && value <= 12);
    assert.ok(now.marked >= 0 && now.marked <= 5);
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    before = values;
  }
  assert.deepEqual([scene(0).listed, scene(0).filled], [0, 0]);
});

test('drawScene writes the results into the finished picture, and runs against a bare 2D context at sampled moments', () => {
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
  for (const needed of ['fillRect', 'fillText']) assert.ok(calls.has(needed), needed);
  const texts = written.map((entry) => entry.text);
  for (const text of ['as shipped: key = prompt', 'with the rule: key = teacher, instruction, prompt', 'teacher-v1', 'old instruction', 'teacher-v2', 'new instruction', 'now: refund', 'now: account',
    'runs 1 and 2, teacher-v1: 12 calls and then 0, both ways',
    'run 3 as shipped, teacher-v2 and a new instruction: 0 calls, and 5 of 12 labels are stale',
    'run 3 with the rule: 12 calls and 0 stale labels; run 4: 0 calls',
    'in all 12 calls as shipped and 24 with the rule; the cache holds 12 labels, or 24',
    'practice: as text, two requests shared the key mabc; as a JSON list, 24 requests have 24 keys',
    'a label in the cache', 'a label the new teacher would not give', 'a label from the new teacher']) assert.ok(texts.includes(text), text);
  for (const prompt of PROMPTS) assert.equal(texts.filter((text) => text === prompt).length, 1, `${prompt} is listed once`);
  assert.deepEqual([texts.filter((text) => text === 'now: refund').length, texts.filter((text) => text === 'now: account').length], [3, 2], 'three refunds and two tickets about logging in');
  assert.deepEqual(written.filter((entry) => entry.text.startsWith('as shipped: key') || entry.text.startsWith('with the rule: key')).map((entry) => entry.color), ['#e2606c', '#62d98a']);
});

// ---------------------------------------------------------------- the motion
// The figure moves: every call to a teacher is a label that travels from the teacher box into its cell, a run that
// finds every label is a cursor that walks down a column, the new teacher's label for a stale prompt travels to the
// place beside it, and the totals grow as bars. These tests hold that motion to the trace.
const PLACES = [...Array(12).keys()];
const chipsAt = (seconds) => {
  const drawn = recorder();
  drawScene(drawn.ctx, scene(seconds));
  return drawn.rects.filter((rect) => rect.w === CELL_WIDTH && rect.h === ROW - 4).map((rect) => {
    const text = drawn.written.find((entry) => near(entry.x, rect.x + 8) && near(entry.y, rect.y + 11));
    return { x: rect.x, y: rect.y, color: rect.color, label: text && text.text };
  });
};
const COLUMNS = { shipped: COLUMN.shipped, first: COLUMN.first, second: COLUMN.second };
const restingPlace = (chip) => {
  const column = Object.keys(COLUMNS).find((name) => near(chip.x, COLUMNS[name]));
  const place = PLACES.find((p) => near(chip.y, rowY(p) + 2));
  return column && place !== undefined ? `${column} ${place}` : null;
};
const MOMENTS = []; for (let t = 0; t <= 31.05; t += 0.05) MOMENTS.push(Number(t.toFixed(2)));

test('each run asks the teacher for exactly the labels the trace counts as calls', () => {
  const asked = askedPlaces(data);
  assert.deepEqual(asked.map((run) => [run.shipped.length, run.rule.length]), trace.runs.map((row) => [row.shipped.calls, row.rule.calls]));
  assert.deepEqual(asked, [{ shipped: PLACES, rule: PLACES }, { shipped: [], rule: [] }, { shipped: [], rule: PLACES }, { shipped: [], rule: [] }],
    'run 1 asks for every label in both caches, run 2 for none, run 3 for every label with the rule and for none as shipped, and run 4 for none');
});

test('every label that arrives in a cell is a call: it was on its way from the teacher a moment before, and nothing else arrives', () => {
  const arrivals = { first: [], changed: [], stale: [], rule: [], totals: [], practice: [], intro: [] };
  let before = new Set();
  let travelling = [];
  for (const t of MOMENTS) {
    const chips = chipsAt(t);
    const resting = new Set(chips.map(restingPlace).filter(Boolean));
    for (const place of resting) {
      if (before.has(place)) continue;
      const [column, row] = place.split(' ');
      const y = rowY(Number(row)) + 2;
      assert.ok(travelling.some((chip) => near(chip.y, y) && chip.x > COLUMNS[column]), `${place} arrived at ${t} without a label on its row a moment before`);
      arrivals[scene(t).beat].push(place);
    }
    for (const place of before) assert.ok(resting.has(place), `${place} left its cell at ${t}`);
    travelling = chips.filter((chip) => !restingPlace(chip));
    before = resting;
  }
  const sorted = (list) => [...list].sort();
  assert.deepEqual(sorted(arrivals.first), sorted([...PLACES.map((p) => `shipped ${p}`), ...PLACES.map((p) => `first ${p}`)]), 'run 1: twelve labels into each cache');
  assert.deepEqual(sorted(arrivals.rule), sorted(PLACES.map((p) => `second ${p}`)), 'run 3 with the rule: twelve labels from the new teacher');
  assert.deepEqual([arrivals.intro, arrivals.changed, arrivals.stale, arrivals.totals, arrivals.practice], [[], [], [], [], []], 'run 2, run 3 as shipped, and run 4 make no calls');
});

test('a label on its way stays on its way: up the lane from the teacher to its row, then along its row', () => {
  let seen = 0;
  for (const t of MOMENTS) {
    for (const chip of chipsAt(t)) {
      if (restingPlace(chip)) continue;
      seen += 1;
      if (near(chip.x, LANE_X)) {
        assert.ok(chip.y <= OUT_Y + 1e-9 && chip.y >= rowY(0) + 2 - 1e-9, `on the lane at ${t}: ${JSON.stringify(chip)}`);
        continue;
      }
      const place = PLACES.find((p) => near(chip.y, rowY(p) + 2));
      assert.ok(place !== undefined && chip.x > COLUMN.shipped && chip.x < LANE_X, `on a row at ${t}: ${JSON.stringify(chip)}`);
      const fresh = scene(t).beat === 'rule';
      assert.equal(chip.label, fresh ? V2[place] : V1[place], `the label on row ${place} at ${t}`);
      assert.equal(chip.color, fresh ? '#1f4a36' : '#232d45');
    }
  }
  assert.ok(seen > 200, `${seen} sightings of labels on their way`);
  // A label leaves from the top of the teacher box, which holds the words of the teacher below that.
  assert.ok(OUT_Y + ROW - 4 <= TEACHER.y + 42 - 11, 'a label that leaves the box does not cover its words');
});

test('a run that finds every label walks a cursor down the column, row after row, and nothing travels meanwhile', () => {
  const walks = [['first', 3.25, 1.2, [COLUMN.shipped, COLUMN.first]], ['changed', 0.8, 1.8, [COLUMN.shipped]], ['rule', 3.5, 1.0, [COLUMN.shipped, COLUMN.second]]];
  for (const [kind, from, duration, columns] of walks) {
    let last = -1;
    for (let local = from + 0.05; local < from + duration - 0.02; local += 0.05) {
      const now = scene(beatOf(kind).start + local);
      assert.deepEqual(now.cursors.map(([column]) => column), columns, `${kind} at ${local.toFixed(2)}`);
      const place = now.cursors[0][1];
      assert.ok(now.cursors.every(([, other]) => near(other, place)) && place > last && place <= 12, `the cursor goes down ${kind} at ${local.toFixed(2)}`);
      last = place;
      assert.deepEqual(chipsAt(beatOf(kind).start + local).filter((chip) => !restingPlace(chip)), [], `no label travels while ${kind} looks its labels up`);
    }
    assert.ok(last > 11, `the walk of ${kind} reaches the last row`);
  }
  assert.deepEqual([scene(endOf('first')).cursors, scene(endOf('changed')).cursors, scene(endOf('rule')).cursors, scene(beatOf('changed').start + 0.5).cursors], [[], [], [], []]);
});

test('the new teacher\'s label for each stale prompt travels from the teacher to its place, and the cell turns red when it arrives', () => {
  for (const [turn, place] of STALE.entries()) {
    const note = `now: ${V2[place]}`;
    let arrived = null;
    for (let local = 0; local <= beatOf('stale').duration; local += 0.05) {
      const t = beatOf('stale').start + local;
      const drawn = recorder();
      drawScene(drawn.ctx, scene(t));
      const atRest = drawn.written.some((entry) => entry.text === note && near(entry.x, COLUMN.note) && near(entry.y, rowY(place) + 13));
      const cell = drawn.rects.find((rect) => near(rect.x, COLUMN.shipped) && near(rect.y, rowY(place) + 2) && rect.w === CELL_WIDTH);
      if (atRest && arrived === null) arrived = local;
      assert.equal(cell.color === '#5a2630', atRest, `row ${place} is red only once its note has arrived, at ${local.toFixed(2)}`);
      for (const entry of drawn.written.filter((item) => item.text === note && !near(item.x, COLUMN.note))) {
        assert.ok(near(entry.x, LANE_X) || PLACES.some((p) => near(entry.y, rowY(p) + 13)), `the note of row ${place} is on its way at ${local.toFixed(2)}`);
      }
    }
    assert.ok(arrived !== null && arrived > 0.6 + 0.4 * turn, `the note of row ${place} arrives in its turn`);
  }
});

test('the teacher box names the teacher that is asked, and the name changes when the teacher does', () => {
  const named = (seconds) => { const drawn = recorder(); drawScene(drawn.ctx, scene(seconds)); return drawn.written.filter((entry) => entry.alpha === 1 && entry.x > TEACHER.x && entry.y > TEACHER.y && entry.y < TEACHER.y + TEACHER.h).map((entry) => entry.text); };
  assert.deepEqual([named(endOf('first')), named(beatOf('changed').start + 0.7), named(timeline.duration)], [['the teacher', 'teacher-v1'], ['the teacher', 'teacher-v2'], ['the teacher', 'teacher-v2']]);
});

test('the totals grow as bars, in proportion to the counts, as shipped in red and with the rule in green', () => {
  const bars = (seconds) => { const drawn = recorder(); drawScene(drawn.ctx, scene(seconds)); return drawn.rects.filter((rect) => near(rect.x, PANEL.x) && rect.h === PANEL.bar).map((rect) => [rect.y, rect.w, rect.color]); };
  const want = [[PANEL.calls, 12, 24], [PANEL.stale, 5, 0], [PANEL.kept, 12, 24]].flatMap(([y, shipped, rule]) => [[y + 6, shipped * PANEL.unit, '#e2606c'], ...(rule ? [[y + 20, rule * PANEL.unit, '#62d98a']] : [])]);
  assert.deepEqual(bars(endOf('totals')), want);
  assert.deepEqual([bars(beatOf('totals').start + 0.5), bars(endOf('rule'))], [[], []], 'no bar before the totals');
  let widths = null;
  for (let local = 0.6; local <= 2.4; local += 0.1) {
    const now = bars(beatOf('totals').start + local);
    if (widths) for (const [y, w] of now) assert.ok(w >= (widths.get(y) || 0) - 1e-9, `the bar at ${y} only grows`);
    widths = new Map(now.map(([y, w]) => [y, w]));
  }
});

test('in the practice variation the parts of two requests slide together into one key, which the JSON lists keep apart', () => {
  const drawn = recorder();
  drawScene(drawn.ctx, scene(timeline.duration));
  const row = (y) => drawn.written.filter((entry) => near(entry.y, y) && entry.x >= PANEL.x - 1e-9).sort((a, b) => a.x - b.x);
  for (const [index, parts] of PRACTICE_PARTS.entries()) {
    const written = row(268 + index * 18);
    assert.deepEqual(written.map((entry) => entry.text), parts);
    assert.equal(written.map((entry) => entry.text).join(''), trace.practice.shared, 'run together, the parts are the shared key');
    written.forEach((entry, place) => assert.ok(near(entry.x, PANEL.x + written.slice(0, place).reduce((sum, item) => sum + item.text.length * 6.3, 0)), 'no gap is left between the parts'));
  }
  assert.deepEqual(drawn.written.filter((entry) => entry.text.startsWith('["')).map((entry) => entry.text), [textKey('m', 'ab', 'c').replace(/"m"/, '"m"'), textKey('m', 'a', 'bc')]);
  const early = recorder();
  drawScene(early.ctx, scene(beatOf('practice').start + 1.2));
  const spread = early.written.filter((entry) => entry.y === 268 && entry.x >= PANEL.x - 1e-9).map((entry) => entry.x);
  assert.ok(spread[2] - spread[0] > 3 * 6.3, 'half way, the parts still stand apart');
});
