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

// ---------------------------------------------------------- further inputs

// After each rest the figure replays two further sets of twelve prompts (alternate-inputs.json), labelled by the
// lesson's two teachers with its two instructions: a web shop's help desk, where four prompts ask for a refund, so that
// as shipped those four labels stay billing where the new teacher gives refund; then a school's IT desk, where two
// prompts are about logging in, so that as shipped those two stay outage where the new teacher gives account. Their
// traces (alternate-traces.json) are what the Python suite derives from the real functions. The tests below hold each
// to what the lesson's own prompts are held to, against what is worked out here apart from the model: what the teacher
// answers and each cache gives back, the captions, and the picture, written again from the published steps.
import { createHash } from 'node:crypto';
import { frame, micro } from './helpers/lesson-motion.mjs';
import { PREFIX, FIELDS, COUNT, SEVERAL, MOST_STALE, LONGEST, NAMES, CHAR } from '../scenarios/cache-teacher-labels-under-a-complete-key/visuals/labelCacheModel.js';

const ALTERNATES = JSON.parse(fs.readFileSync(at('alternate-inputs.json'), 'utf8'));
const ALTERNATE_TRACES = JSON.parse(fs.readFileSync(at('alternate-traces.json'), 'utf8'));
const replayOf = (input, stored, label) => {
  const built = buildTrace(input);
  const laid = buildTimeline(built);
  return { label, data: input, trace: built, stored, timeline: laid, at: (seconds) => sceneAt(laid, built, input, seconds) };
};
const lessonReplay = replayOf(data, expected, "the lesson's prompts");
const FURTHER_LABELS = ["the shop's help desk", "the school's IT desk"];
const further = () => ALTERNATES.map((input, index) => replayOf(input, ALTERNATE_TRACES[index], FURTHER_LABELS[index]));
const drawnFor = (replay, seconds) => frame(W, H, replay.at, drawScene, seconds);
const KINDS = ['intro', 'first', 'changed', 'stale', 'rule', 'totals', 'practice'];
const SECONDS = { intro: 4.2, first: 4.6, changed: 4.4, stale: 4.6, rule: 4.6, totals: 4.2, practice: 4.4 };
const INK_COLOR = '#e9edf6', DIM_COLOR = '#9aa5bd', BG_COLOR = '#0d1119', GREEN_COLOR = '#62d98a', AMBER_COLOR = '#f0b94b', RED_COLOR = '#e2606c';
const CELL_COLOR = '#232d45', STALE_COLOR = '#5a2630', FRESH_COLOR = '#1f4a36', BOX_COLOR = '#1a2236';
const TITLE = 'twelve prompts, two teachers, and what each cache gives back';
// The table, written here again: the row of a prompt 19 px below the one before, from 100; a cell 104 px wide and 15
// high, 2 px down its row, its label 8 px in and 11 px down; the columns of what shipped at 262, of the notes at 374,
// and of the rule at 500 and 640; the teacher box at 770, 344, 112 by 66 px. A label leaves the box 4 px in from its
// left and its top, rises to its row and runs along it into its cell; a note leaves 11 px lower, to the line of the
// row's words, and runs along it to the column of the notes.
const rowAt = (place) => 100 + 19 * place;
const CELLS = { shipped: 262, note: 374, first: 500, second: 640 };
const BOX_AT = { x: 770, y: 344, w: 112, h: 66 };
// The panel of totals: from 774, calls at 112, stale labels at 164 and labels kept at 216, 4 px a count, bars 10 high
// and 14 apart; the parts of the practice at 268 and 286, and the JSON lists at 308 and 324.
const TOTALS = [['calls', 'calls', 112], ['stale labels', 'stale', 164], ['labels kept', 'kept', 216]];
const PARTS = [['m', 'ab', 'c'], ['m', 'a', 'bc']];
// The five lines under the table rest at 352, 370, 388, 406 and 424 px, in ink, red, green, ink and amber; the key
// below them writes its three swatches at 28, 228 and 544 px.
const LINE_PLACES = [[352, INK_COLOR], [370, RED_COLOR], [388, GREEN_COLOR], [406, INK_COLOR], [424, AMBER_COLOR]];
const KEY_PARTS = [[28, CELL_COLOR, 'a label in the cache'], [228, STALE_COLOR, 'a label the new teacher would not give'], [544, FRESH_COLOR, 'a label from the new teacher']];

// ------------------------------------------------ worked out apart from the model: what the teacher answers

// The teacher's rules, written here again from solution.py: a prompt about a refund is a refund where the instruction
// names refunds; a refund, an invoice or a charge is billing; a log-in is an account question for teacher-v2; something
// down, an error or a log-in is an outage; anything else is an account question.
const ruledLabel = (model, instruction, prompt) => {
  if (prompt.includes('refund') && instruction.includes('refund')) return 'refund';
  if (['refund', 'invoice', 'charge'].some((word) => prompt.includes(word))) return 'billing';
  if (prompt.includes('log in') && model === 'teacher-v2') return 'account';
  if (['down', 'error', 'log in'].some((word) => prompt.includes(word))) return 'outage';
  return 'account';
};
// What each cache gives back, worked out from what the caches promise rather than run: run 1 asks the old teacher for
// every prompt, both ways, and run 2 finds every label; as shipped, runs 3 and 4 find every prompt under its old key and
// keep the old teacher's labels, which are stale wherever the new teacher, asked directly, gives another; with the rule,
// run 3 asks the new teacher for every prompt and run 4 finds them all; the cache as shipped holds one label for each
// prompt, and that of the rule two.
const workedOut = (input) => {
  const [[first, old], , [second, fresh]] = input.runs;
  const before = input.prompts.map((prompt) => ruledLabel(first, old, prompt));
  const after = input.prompts.map((prompt) => ruledLabel(second, fresh, prompt));
  const stale = before.map((_, place) => place).filter((place) => before[place] !== after[place]);
  return { count: input.prompts.length, first, second, before, after, stale };
};
const traceOfWorked = (input, w) => {
  const row = (model, instruction, shippedCalls, shippedStale, ruleCalls, ruleLabels) => ({
    model, instruction, shipped: { calls: shippedCalls, labels: w.before, stale: shippedStale }, rule: { calls: ruleCalls, labels: ruleLabels, stale: [] } });
  return {
    prompts: input.prompts,
    runs: [row(w.first, 'old', w.count, [], w.count, w.before), row(w.first, 'old', 0, [], 0, w.before),
      row(w.second, 'new', 0, w.stale, w.count, w.after), row(w.second, 'new', 0, w.stale, 0, w.after)],
    cache: { shipped: w.count, rule: 2 * w.count },
    calls: { shipped: w.count, rule: 2 * w.count },
    practice: { shared: 'mabc', keys: 2 * w.count },
  };
};
const traceHolds = (built, input, label) => assert.deepEqual(built, traceOfWorked(input, workedOut(input)), `${label}: the trace is what the caches give back`);

// The captions' claims, checked by the model's functions, called as the lesson calls them, with caches of their own.
const claimsHold = (input, label) => {
  const w = workedOut(input);
  const caches = { shipped: new Map(), rule: new Map() };
  const asked = { shipped: [], rule: [] };
  const given = { shipped: [], rule: [] };
  for (const [model, instruction] of input.runs) {
    for (const [side, makeKey] of [['shipped', keyShipped], ['rule', keyComplete]]) {
      const calls = [];
      given[side].push(labelAll(input.prompts, model, instruction, caches[side], makeKey, calls));
      asked[side].push(calls);
    }
  }
  const everyCall = (model) => input.prompts.map((prompt) => [model, prompt]);
  assert.deepEqual(asked.shipped, [everyCall(w.first), [], [], []], `${label}: as shipped only run 1 asks the teacher, for all ${w.count} labels`);
  assert.deepEqual(asked.rule, [everyCall(w.first), [], everyCall(w.second), []], `${label}: with the rule run 3 asks the new teacher for all ${w.count}, and run 4 for none`);
  assert.deepEqual(given.shipped, [w.before, w.before, w.before, w.before], `${label}: as shipped every run gives the old teacher's labels`);
  assert.deepEqual(given.rule, [w.before, w.before, w.after, w.after], `${label}: with the rule each run gives its own teacher's labels`);
  assert.deepEqual([stalePlaces(given.shipped[2], w.second, input.new, input.prompts), stalePlaces(given.rule[2], w.second, input.new, input.prompts)], [w.stale, []],
    `${label}: ${w.stale.length} labels are stale as shipped, and none with the rule`);
  assert.ok(w.stale.length >= 2 && w.stale.every((place) => given.shipped[2][place] === teacher(w.first, input.old, input.prompts[place], [])), `${label}: those labels in the new set are the old teacher's`);
  assert.deepEqual([[...caches.shipped.keys()], [...caches.rule.keys()].map((key) => JSON.parse(key))],
    [input.prompts, [...input.prompts.map((prompt) => [w.first, input.old, prompt]), ...input.prompts.map((prompt) => [w.second, input.new, prompt])]],
    `${label}: the cache holds ${w.count} labels under the prompts, or ${2 * w.count} under the teacher, the instruction and the prompt`);
  for (const [model, instruction] of [[w.first, input.old], [w.second, input.new]]) {
    for (const prompt of input.prompts) {
      assert.equal(textKey(model, instruction, prompt), `[${[model, instruction, prompt].map((part) => JSON.stringify(part)).join(', ')}]`, `${label}: a key of text is the three parts as a JSON list`);
    }
  }
  const keys = new Set(input.prompts.flatMap((prompt) => [textKey(w.first, input.old, prompt), textKey(w.second, input.new, prompt)]));
  assert.equal(keys.size, 2 * w.count, `${label}: as a JSON list, ${2 * w.count} requests have ${2 * w.count} keys`);
  for (const key of keys) assert.ok(typeof key === 'string' && JSON.parse(key).length === 3, `${label}: each key is text, from which the three parts read back`);
  assert.deepEqual([textKeyShipped('m', 'ab', 'c'), textKeyShipped('m', 'a', 'bc')], ['mabc', 'mabc'], `${label}: written one after another, two requests share the key mabc`);
};

// The captions and the lines under the table, written from what the caches give back.
const captionsFor = (input) => {
  const w = workedOut(input);
  const { count } = w;
  const stale = w.stale.length;
  return [
    `${count} prompts to label. A cache keeps every label, so that a run that is repeated does not pay for the same labels twice.`,
    `Run 1 asks ${w.first} for all ${count} labels, both ways. Run 2 asks for 0: every label comes out of the cache.`,
    `Then the teacher becomes ${w.second}, with a new instruction. As shipped the key is the prompt alone, so all ${count} are found, and run 3 makes 0 calls.`,
    `Asked directly, the new teacher gives another label for ${stale} of the ${count}. Those ${stale} labels in the new set are the old teacher's.`,
    `With the rule the key holds the teacher and the instruction too. Nothing is found under the new ones, so run 3 makes ${count} calls, and run 4 makes 0.`,
    `In all: ${count} calls and ${stale} stale labels as shipped, ${2 * count} calls and 0 stale labels with the rule. The cache holds ${count} labels, or ${2 * count}.`,
    `Practice variation: a key of text for a cache in a file. Written one after another, two requests share the key mabc; as a JSON list, ${2 * count} requests have ${2 * count} keys.`,
  ];
};
const linesUnder = (w) => [
  `runs 1 and 2, ${w.first}: ${w.count} calls and then 0, both ways`,
  `run 3 as shipped, ${w.second} and a new instruction: 0 calls, and ${w.stale.length} of ${w.count} labels are stale`,
  `run 3 with the rule: ${w.count} calls and 0 stale labels; run 4: 0 calls`,
  `in all ${w.count} calls as shipped and ${2 * w.count} with the rule; the cache holds ${w.count} labels, or ${2 * w.count}`,
  `practice: as text, two requests shared the key mabc; as a JSON list, ${2 * w.count} requests have ${2 * w.count} keys`,
];

// ------------------------------------------------ the conditions of drawing, worked out here

const isPlain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const holdsJust = (value, names) => isPlain(value) && JSON.stringify(Object.keys(value).sort()) === JSON.stringify([...names].sort());
// Text the figure can write and measure: one or more characters, each from the space to the tilde.
const printable = (value) => typeof value === 'string' && value.length > 0 && [...value].every((character) => character >= ' ' && character <= '~');
// The geometry and the pace that set the limits: a prompt is written from 28 px, 0.6 em a character, and the cursor that
// walks down the column of what shipped stands 6 px left of it, at 256, with 1 px kept between; the teacher box writes
// the old teacher's name from 8 px into it and slides the new one in from 24 px, each to end inside its right edge; and
// the note of the k-th stale label leaves 0.6 + 0.4 (k - 1) s into its step and travels for 0.8 s, all before the line
// as shipped begins 3.2 s into the step.
const promptFits = (prompt) => 28 + prompt.length * 0.6 * 10.5 + 1 <= CELLS.shipped - 6;
const nameFits = (name, start) => BOX_AT.x + start + name.length * 0.6 * 10.5 <= BOX_AT.x + BOX_AT.w;
const notesInTime = (stale) => 0.6 + 0.4 * (stale - 1) + 0.8 <= 3.2;
const isRunOf = (value) => Array.isArray(value) && value.length === 2 && value.every((part) => typeof part === 'string');
const conditionsOf = (input) => [
  ['the input is the old instruction, the new one, the runs and the prompts', () => holdsJust(input, ['old', 'new', 'runs', 'prompts'])],
  ['the instructions are two different texts', () => typeof input.old === 'string' && typeof input.new === 'string' && input.old !== input.new],
  ['run 1 with the old instruction and run 3 with the new, each repeated by the run after it', () => Array.isArray(input.runs) && input.runs.length === 4 && input.runs.every(isRunOf)
    && JSON.stringify(input.runs) === JSON.stringify([[input.runs[0][0], input.old], [input.runs[0][0], input.old], [input.runs[2][0], input.new], [input.runs[2][0], input.new]])],
  ['two different teachers, whose names are printable and end inside the teacher box', () => printable(input.runs[0][0]) && printable(input.runs[2][0])
    && nameFits(input.runs[0][0], 8) && nameFits(input.runs[2][0], 24) && input.runs[0][0] !== input.runs[2][0]],
  ['twelve prompts, as the title counts them', () => Array.isArray(input.prompts) && input.prompts.length === 12],
  ['every prompt printable, and written short of the cursor', () => input.prompts.every((prompt) => printable(prompt) && promptFits(prompt))],
  ['no prompt twice', () => new Set(input.prompts).size === 12],
  ['several stale labels, whose notes arrive before the line as shipped', () => workedOut(input).stale.length >= 2 && notesInTime(workedOut(input).stale.length)],
];
const drawable = (input) => conditionsOf(input).every(([, holds]) => holds());

// ------------------------------------------------ the drawing, written here again from the published steps

const ramp01 = (t, from, duration) => {
  const p = Math.max(0, Math.min(1, (t - from) / duration));
  return p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p);
};
const easeOf = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const clampOf = (value) => Math.max(0, Math.min(1, value));
// A place on a way of straight pieces through `points`, at the eased share of the whole way's length.
const wayAlong = (points, p) => {
  const lengths = points.slice(1).map((point, index) => Math.hypot(point.x - points[index].x, point.y - points[index].y));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let left = easeOf(clampOf(p)) * total;
  for (let index = 0; index < lengths.length; index += 1) {
    if (left <= lengths[index] || index === lengths.length - 1) {
      const share = lengths[index] ? clampOf(left / lengths[index]) : 1;
      return { x: points[index].x + (points[index + 1].x - points[index].x) * share, y: points[index].y + (points[index + 1].y - points[index].y) * share };
    }
    left -= lengths[index];
  }
  return { ...points.at(-1) };
};
const labelWay = (x, place, p) => wayAlong([{ x: BOX_AT.x + 4, y: BOX_AT.y + 4 }, { x: BOX_AT.x + 4, y: rowAt(place) + 2 }, { x, y: rowAt(place) + 2 }], p);
const noteAlong = (place, p) => wayAlong([{ x: BOX_AT.x + 4, y: BOX_AT.y + 15 }, { x: BOX_AT.x + 4, y: rowAt(place) + 13 }, { x: CELLS.note, y: rowAt(place) + 13 }], p);
// Where everything stands at a moment, from the published steps alone: the prompts come in one after another; run 1
// sends a label for every prompt into both caches, 0.15 s apart, each 0.8 s on its way, and a cursor then walks down
// both columns for run 2; the teacher's name changes; run 3 as shipped walks a cursor down what shipped and outlines
// each cell it finds; the new teacher's label for each stale prompt travels to its place, 0.4 s apart; run 3 with the
// rule names its column and sends a label from the new teacher for every prompt, and run 4 walks both; the totals
// grow as bars; the parts of the practice slide together; each line under the table drops in at its moment.
const pacedOf = (replay, moment) => {
  const starts = [];
  let clock = 0;
  for (const kind of KINDS) { starts.push(clock); clock += SECONDS[kind]; }
  const t = Math.max(0, Math.min(moment, clock));
  let index = starts.findIndex((start, place) => t < start + SECONDS[KINDS[place]]);
  if (index < 0) index = KINDS.length - 1;
  const local = t - starts[index];
  const of = (kind, from, duration) => {
    const step = KINDS.indexOf(kind);
    return index > step ? 1 : (index === step ? ramp01(local, from, duration) : 0);
  };
  const w = workedOut(replay.data);
  const places = w.before.map((_, place) => place);
  const firstShipped = places.map((place) => of('first', 0.5 + place * 0.15, 0.8));
  const firstRun = places.map((place) => of('first', 0.5 + place * 0.15, 0.8));
  const ruleRun = places.map((place) => of('rule', 0.9 + place * 0.15, 0.8));
  const notes = w.stale.map((place, turn) => of('stale', 0.6 + turn * 0.4, 0.8));
  const walk = (kind, from, duration) => { const p = of(kind, from, duration); return p > 0 && p < 1 ? p * w.count : null; };
  const cursors = [];
  const second = walk('first', 3.25, 1.2);
  if (second !== null) cursors.push([CELLS.shipped, second], [CELLS.first, second]);
  const looking = walk('changed', 0.8, 1.8);
  if (looking !== null) cursors.push([CELLS.shipped, looking]);
  const fourth = walk('rule', 3.5, 1.0);
  if (fourth !== null) cursors.push([CELLS.shipped, fourth], [CELLS.second, fourth]);
  const sum = (list) => list.reduce((total, p) => total + Math.max(0, p), 0);
  return {
    t, index, kind: KINDS[index], caption: captionsFor(replay.data)[index], finished: t >= clock, w, places,
    listed: of('intro', 0.4, 1.6) * w.count,
    asked: [{ shipped: places, rule: places }, { shipped: [], rule: [] }, { shipped: [], rule: places }, { shipped: [], rule: [] }],
    firstShipped, firstRun, ruleRun, notes, cursors,
    filled: sum(firstRun), looked: of('changed', 0.8, 1.8) * w.count, marked: notes.reduce((total, p) => total + p, 0),
    swap: of('changed', 0.0, 0.6), second: of('rule', 0.4, 0.4), answered: sum(ruleRun),
    lines: [of('first', 3.0, 0.5), of('stale', 3.2, 0.5), of('rule', 3.4, 0.5), of('totals', 0.6, 0.5), of('practice', 0.6, 0.5)],
    bars: [0, 1, 2].map((bar) => of('totals', 0.6 + bar * 0.3, 0.9)),
    merge: of('practice', 0.9, 1.2), listing: of('practice', 2.4, 0.5),
    counts: { calls: [w.count, 2 * w.count], stale: [w.stale.length, 0], kept: [w.count, 2 * w.count] },
  };
};
// The scene the model gives at a moment is where the published steps put everything.
const sceneHolds = (replay, moment) => {
  const paced = pacedOf(replay, moment);
  const now = replay.at(moment);
  const { w } = paced;
  const where = `${replay.label} at ${moment.toFixed(2)}`;
  const worked = traceOfWorked(replay.data, w);
  assert.deepEqual([now.beatIndex, now.beat, now.caption, now.finished], [paced.index, paced.kind, paced.caption, paced.finished], where);
  assert.deepEqual([now.prompts, now.runs, now.cache, now.calls, now.practice], [replay.data.prompts, worked.runs, worked.cache, worked.calls, worked.practice], where);
  assert.deepEqual([now.old, now.fresh, now.staleRows, now.models, now.instructions], [w.before, w.after, w.stale, [w.first, w.second], ['old', 'new']], where);
  assert.deepEqual(now.asked, paced.asked, `${where}: the prompts each run asks for`);
  assert.deepEqual([now.firstShipped, now.firstRun, now.ruleRun, now.notes].map((list) => list.map(micro)), [paced.firstShipped, paced.firstRun, paced.ruleRun, paced.notes].map((list) => list.map(micro)),
    `${where}: every label and note on its way`);
  assert.deepEqual(now.cursors.map(([x, place]) => [x, micro(place)]), paced.cursors.map(([x, place]) => [x, micro(place)]), `${where}: the cursors`);
  assert.deepEqual([now.listed, now.filled, now.looked, now.marked, now.swap, now.second, now.answered].map(micro),
    [paced.listed, paced.filled, paced.looked, paced.marked, paced.swap, paced.second, paced.answered].map(micro), `${where}: how far each part has come`);
  assert.deepEqual([now.firstLine, now.shippedLine, now.ruleLine, now.cacheLine, now.practiceLine].map(micro), paced.lines.map(micro), `${where}: the lines under the table`);
  assert.deepEqual([...now.bars, now.merge, now.listing].map(micro), [...paced.bars, paced.merge, paced.listing].map(micro), `${where}: the totals and the practice`);
  assert.deepEqual([now.counts, now.lastCalls, now.repeat], [paced.counts, 0, 0], where);
  return paced;
};
// Every text the figure writes at a moment: [text, x, y, colour, alpha, align, size].
const textsAt = (replay, paced) => {
  const { w } = paced;
  const out = [];
  const say = (alpha, text, x, y, color, size = 10.5) => { if (alpha > 0) out.push([text, x, y, color, alpha, 'left', size]); };
  say(1, TITLE, 28, 30, INK_COLOR, 13);
  say(1, 'as shipped: key = prompt', CELLS.shipped, 56, RED_COLOR, 12);
  say(1, 'with the rule: key = teacher, instruction, prompt', CELLS.first, 56, GREEN_COLOR, 12);
  say(1, 'one label', CELLS.shipped, 78, DIM_COLOR);
  say(1, 'for a prompt', CELLS.shipped, 92, DIM_COLOR);
  say(1, w.first, CELLS.first, 78, DIM_COLOR);
  say(1, 'old instruction', CELLS.first, 92, DIM_COLOR);
  say(paced.second, w.second, CELLS.second, 78, DIM_COLOR);
  say(paced.second, 'new instruction', CELLS.second, 92, DIM_COLOR);
  say(1, 'the teacher', BOX_AT.x + 8, BOX_AT.y + 42, DIM_COLOR);
  const swap = easeOf(paced.swap);
  say(1 - swap, w.first, BOX_AT.x + 8 - 16 * swap, BOX_AT.y + 58, INK_COLOR);
  say(swap, w.second, BOX_AT.x + 24 - 16 * swap, BOX_AT.y + 58, INK_COLOR);
  replay.data.prompts.forEach((prompt, place) => {
    const shown = clampOf(paced.listed - place);
    say(shown, prompt, 28 - 24 * (1 - easeOf(shown)), rowAt(place) + 13, INK_COLOR);
  });
  // Each cell writes its label 8 px in and 11 px down, whether at rest or on its way.
  const chip = (p, x, place, text) => {
    if (p <= 0) return;
    const spot = p >= 1 ? { x, y: rowAt(place) + 2 } : labelWay(x, place, p);
    say(1, text, spot.x + 8, spot.y + 11, INK_COLOR);
  };
  for (const place of paced.places) {
    chip(paced.firstShipped[place], CELLS.shipped, place, w.before[place]);
    chip(paced.firstRun[place], CELLS.first, place, w.before[place]);
    chip(paced.ruleRun[place], CELLS.second, place, w.after[place]);
  }
  w.stale.forEach((place, turn) => {
    if (paced.notes[turn] <= 0) return;
    const spot = noteAlong(place, paced.notes[turn]);
    say(1, `now: ${w.after[place]}`, spot.x, spot.y, RED_COLOR);
  });
  TOTALS.forEach(([title, key, y], bar) => {
    const p = paced.bars[bar];
    if (p <= 0) return;
    say(Math.min(1, p * 3), title, 774, y, DIM_COLOR);
    paced.counts[key].forEach((value, side) => say(1, String(value), 774 + value * 4 * easeOf(p) + 4, y + 6 + side * 14 + 9, side === 0 ? RED_COLOR : GREEN_COLOR));
  });
  if (paced.merge > 0) {
    const close = easeOf(paced.merge);
    PARTS.forEach((parts, row) => {
      let x = 774;
      parts.forEach((part, index) => { say(1, part, x + index * 12 * (1 - close), 268 + row * 18, close >= 1 ? RED_COLOR : AMBER_COLOR); x += part.length * 6.3; });
    });
    PARTS.forEach((parts, row) => say(paced.listing, `[${parts.map((part) => `"${part}"`).join(', ')}]`, 774, 308 + row * 16, AMBER_COLOR));
  }
  linesUnder(w).forEach((text, place) => say(paced.lines[place], text, 28, LINE_PLACES[place][0], LINE_PLACES[place][1]));
  for (const [x, , text] of KEY_PARTS) say(1, text, x + 26, 464, DIM_COLOR);
  return out;
};
// Every rectangle after the background, in the order the figure draws them: [x, y, width, height, colour, alpha]. The
// cells at rest come first, with their outlines, then the cursors, then every label on its way, over them.
const rectsAt = (replay, paced) => {
  const { w } = paced;
  const out = [[BOX_AT.x, BOX_AT.y, BOX_AT.w, BOX_AT.h, BOX_COLOR, 1]];
  const travelling = [];
  const chip = (p, x, place, fill, outline = 0) => {
    if (p <= 0) return;
    if (p < 1) { travelling.push([p, x, place, fill]); return; }
    out.push([x, rowAt(place) + 2, 104, 15, fill, 1]);
    if (outline > 0) out.push([x, rowAt(place) + 2, 104, 1, INK_COLOR, outline], [x, rowAt(place) + 16, 104, 1, INK_COLOR, outline]);
  };
  for (const place of paced.places) {
    const turn = w.stale.indexOf(place);
    const stale = turn >= 0 && paced.notes[turn] >= 1;
    chip(paced.firstShipped[place], CELLS.shipped, place, stale ? STALE_COLOR : CELL_COLOR, paced.marked > 0 ? 0 : clampOf(paced.looked - place));
    chip(paced.firstRun[place], CELLS.first, place, CELL_COLOR);
    chip(paced.ruleRun[place], CELLS.second, place, FRESH_COLOR);
  }
  for (const [x, place] of paced.cursors) out.push([x - 6, rowAt(place) + 2, 3, 15, INK_COLOR, 1]);
  for (const [p, x, place, fill] of travelling) { const spot = labelWay(x, place, p); out.push([spot.x, spot.y, 104, 15, fill, 1]); }
  TOTALS.forEach(([, key, y], bar) => {
    const p = paced.bars[bar];
    if (p <= 0) return;
    paced.counts[key].forEach((value, side) => { const wide = value * 4 * easeOf(p); if (wide > 0) out.push([774, y + 6 + side * 14, wide, 10, side === 0 ? RED_COLOR : GREEN_COLOR, 1]); });
  });
  for (const [x, color] of KEY_PARTS) out.push([x, 453, 18, 12, color, 1]);
  return out;
};

const fontSize = (font) => Number(/([0-9.]+)px/.exec(font)[1]);
// A text's box as the audits measure it: 0.6 em a character, from 0.78 of its size above the baseline to 0.22 below.
const drawnBox = (item) => {
  const across = item.text.length * 0.6 * fontSize(item.font);
  return { text: item.text, left: item.x, right: item.x + across, top: item.y - 0.78 * fontSize(item.font), bottom: item.y + 0.22 * fontSize(item.font) };
};
const clear = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const inside = (a, b) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
const onCanvas = (box) => box.left >= 0 && box.right <= W && box.top >= 0 && box.bottom <= H;
// At the moments given, every text keeps on the canvas, and no two texts touch; a text stands inside at most one cell,
// swatch or box, its own, and keeps clear of every other one, and of every outline, cursor and bar. That holds where the
// figure rests, at the end of each step.
const keepsApart = (replay, what, moments) => {
  for (const moment of moments) {
    const drawn = drawnFor(replay, moment);
    const boxes = drawn.texts.filter((item) => item.alpha > 0).map(drawnBox);
    const solids = drawn.rects.slice(1).filter((rect) => rect.alpha > 0).map((rect) => ({ left: rect.x, right: rect.x + rect.w, top: rect.y, bottom: rect.y + rect.h }));
    for (const box of boxes) if (!onCanvas(box)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" on the canvas`);
    boxes.forEach((one, index) => boxes.slice(index + 1).forEach((other) => { if (!clear(one, other)) assert.fail(`${what} at ${moment.toFixed(2)}: "${one.text}" and "${other.text}" touch`); }));
    for (const box of boxes) {
      const holders = solids.filter((solid) => inside(box, solid) && solid.bottom - solid.top > 1);
      assert.ok(holders.length <= 1, `${what} at ${moment.toFixed(2)}: "${box.text}" stands inside one rectangle at most`);
      for (const solid of solids) if (!holders.includes(solid) && !clear(box, solid)) assert.fail(`${what} at ${moment.toFixed(2)}: "${box.text}" keeps clear of the rectangle at ${micro(solid.left)}, ${micro(solid.top)}`);
    }
  }
};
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
const byTexts = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]);
// What drawScene wrote at a moment is what textsAt works out: each text, where it stands, in its colour, as solid,
// aligned and sized as the lesson writes it.
const textsHold = (replay, moment, paced) => {
  const drawn = drawnFor(replay, moment);
  const got = drawn.texts.filter((item) => item.alpha > 0).map((item) => [item.text, micro(item.x), micro(item.y), item.color, micro(item.alpha), item.align, fontSize(item.font)]).sort(byTexts);
  const want = textsAt(replay, paced).map(([text, x, y, color, alpha, align, size]) => [text, micro(x), micro(y), color, micro(alpha), align, size]).sort(byTexts);
  assert.deepEqual(got, want, `${replay.label} at ${moment.toFixed(2)}: the texts`);
};
const rectsHold = (replay, moment, paced) => {
  const drawn = drawnFor(replay, moment);
  assert.deepEqual(drawn.rects.slice(0, 1).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), [[0, 0, W, H, BG_COLOR]], `${replay.label} at ${moment.toFixed(2)}: the background`);
  const got = drawn.rects.slice(1).filter((rect) => rect.alpha > 0).map((rect) => [micro(rect.x), micro(rect.y), micro(rect.w), micro(rect.h), rect.color, micro(rect.alpha)]);
  const want = rectsAt(replay, paced).filter((rect) => rect[5] > 0).map(([x, y, wide, high, color, alpha]) => [micro(x), micro(y), micro(wide), micro(high), color, micro(alpha)]);
  assert.deepEqual(got, want, `${replay.label} at ${moment.toFixed(2)}: the rectangles`);
};

const PUBLISHED = [
  "12 prompts to label. A cache keeps every label, so that a run that is repeated does not pay for the same labels twice.",
  "Run 1 asks teacher-v1 for all 12 labels, both ways. Run 2 asks for 0: every label comes out of the cache.",
  "Then the teacher becomes teacher-v2, with a new instruction. As shipped the key is the prompt alone, so all 12 are found, and run 3 makes 0 calls.",
  "Asked directly, the new teacher gives another label for 5 of the 12. Those 5 labels in the new set are the old teacher's.",
  "With the rule the key holds the teacher and the instruction too. Nothing is found under the new ones, so run 3 makes 12 calls, and run 4 makes 0.",
  "In all: 12 calls and 5 stale labels as shipped, 24 calls and 0 stale labels with the rule. The cache holds 12 labels, or 24.",
  "Practice variation: a key of text for a cache in a file. Written one after another, two requests share the key mabc; as a JSON list, 24 requests have 24 keys.",
];
const PUBLISHED_TEXTS = [
  ["twelve prompts, two teachers, and what each cache gives back",28,30,"#e9edf6"],
  ["as shipped: key = prompt",262,56,"#e2606c"],
  ["with the rule: key = teacher, instruction, prompt",500,56,"#62d98a"],
  ["one label",262,78,"#9aa5bd"],
  ["for a prompt",262,92,"#9aa5bd"],
  ["teacher-v1",500,78,"#9aa5bd"],
  ["old instruction",500,92,"#9aa5bd"],
  ["teacher-v2",640,78,"#9aa5bd"],
  ["new instruction",640,92,"#9aa5bd"],
  ["the teacher",778,386,"#9aa5bd"],
  ["teacher-v2",778,402,"#e9edf6"],
  ["refund for a double charge",28,113,"#e9edf6"],
  ["the invoice shows the wrong tax",28,132,"#e9edf6"],
  ["dashboard is down since noon",28,151,"#e9edf6"],
  ["cannot log in after the update",28,170,"#e9edf6"],
  ["change the email on my profile",28,189,"#e9edf6"],
  ["refund the unused seats",28,208,"#e9edf6"],
  ["error 502 on every page",28,227,"#e9edf6"],
  ["charge appeared twice this month",28,246,"#e9edf6"],
  ["log in loop on the mobile app",28,265,"#e9edf6"],
  ["where is my refund",28,284,"#e9edf6"],
  ["add a teammate to the workspace",28,303,"#e9edf6"],
  ["export is down for one region",28,322,"#e9edf6"],
  ["billing",270,113,"#e9edf6"],
  ["billing",508,113,"#e9edf6"],
  ["refund",648,113,"#e9edf6"],
  ["billing",270,132,"#e9edf6"],
  ["billing",508,132,"#e9edf6"],
  ["billing",648,132,"#e9edf6"],
  ["outage",270,151,"#e9edf6"],
  ["outage",508,151,"#e9edf6"],
  ["outage",648,151,"#e9edf6"],
  ["outage",270,170,"#e9edf6"],
  ["outage",508,170,"#e9edf6"],
  ["account",648,170,"#e9edf6"],
  ["account",270,189,"#e9edf6"],
  ["account",508,189,"#e9edf6"],
  ["account",648,189,"#e9edf6"],
  ["billing",270,208,"#e9edf6"],
  ["billing",508,208,"#e9edf6"],
  ["refund",648,208,"#e9edf6"],
  ["outage",270,227,"#e9edf6"],
  ["outage",508,227,"#e9edf6"],
  ["outage",648,227,"#e9edf6"],
  ["billing",270,246,"#e9edf6"],
  ["billing",508,246,"#e9edf6"],
  ["billing",648,246,"#e9edf6"],
  ["outage",270,265,"#e9edf6"],
  ["outage",508,265,"#e9edf6"],
  ["account",648,265,"#e9edf6"],
  ["billing",270,284,"#e9edf6"],
  ["billing",508,284,"#e9edf6"],
  ["refund",648,284,"#e9edf6"],
  ["account",270,303,"#e9edf6"],
  ["account",508,303,"#e9edf6"],
  ["account",648,303,"#e9edf6"],
  ["outage",270,322,"#e9edf6"],
  ["outage",508,322,"#e9edf6"],
  ["outage",648,322,"#e9edf6"],
  ["now: refund",374,113,"#e2606c"],
  ["now: account",374,170,"#e2606c"],
  ["now: refund",374,208,"#e2606c"],
  ["now: account",374,265,"#e2606c"],
  ["now: refund",374,284,"#e2606c"],
  ["calls",774,112,"#9aa5bd"],
  ["12",826,127,"#e2606c"],
  ["24",874,141,"#62d98a"],
  ["stale labels",774,164,"#9aa5bd"],
  ["5",798,179,"#e2606c"],
  ["0",778,193,"#62d98a"],
  ["labels kept",774,216,"#9aa5bd"],
  ["12",826,231,"#e2606c"],
  ["24",874,245,"#62d98a"],
  ["m",774,268,"#e2606c"],
  ["ab",780.3,268,"#e2606c"],
  ["c",792.9,268,"#e2606c"],
  ["m",774,286,"#e2606c"],
  ["a",780.3,286,"#e2606c"],
  ["bc",786.6,286,"#e2606c"],
  ["[\"m\", \"ab\", \"c\"]",774,308,"#f0b94b"],
  ["[\"m\", \"a\", \"bc\"]",774,324,"#f0b94b"],
  ["runs 1 and 2, teacher-v1: 12 calls and then 0, both ways",28,352,"#e9edf6"],
  ["run 3 as shipped, teacher-v2 and a new instruction: 0 calls, and 5 of 12 labels are stale",28,370,"#e2606c"],
  ["run 3 with the rule: 12 calls and 0 stale labels; run 4: 0 calls",28,388,"#62d98a"],
  ["in all 12 calls as shipped and 24 with the rule; the cache holds 12 labels, or 24",28,406,"#e9edf6"],
  ["practice: as text, two requests shared the key mabc; as a JSON list, 24 requests have 24 keys",28,424,"#f0b94b"],
  ["a label in the cache",54,464,"#9aa5bd"],
  ["a label the new teacher would not give",254,464,"#9aa5bd"],
  ["a label from the new teacher",570,464,"#9aa5bd"],
];
const PUBLISHED_DIGEST = '57eaf9fbb91b27cff7e475f3aedc92c11dde6c03c451cff39bf0c9ff442787e4';
const FURTHER_CAPTIONS = [
  [
    "12 prompts to label. A cache keeps every label, so that a run that is repeated does not pay for the same labels twice.",
    "Run 1 asks teacher-v1 for all 12 labels, both ways. Run 2 asks for 0: every label comes out of the cache.",
    "Then the teacher becomes teacher-v2, with a new instruction. As shipped the key is the prompt alone, so all 12 are found, and run 3 makes 0 calls.",
    "Asked directly, the new teacher gives another label for 4 of the 12. Those 4 labels in the new set are the old teacher's.",
    "With the rule the key holds the teacher and the instruction too. Nothing is found under the new ones, so run 3 makes 12 calls, and run 4 makes 0.",
    "In all: 12 calls and 4 stale labels as shipped, 24 calls and 0 stale labels with the rule. The cache holds 12 labels, or 24.",
    "Practice variation: a key of text for a cache in a file. Written one after another, two requests share the key mabc; as a JSON list, 24 requests have 24 keys.",
  ],
  [
    "12 prompts to label. A cache keeps every label, so that a run that is repeated does not pay for the same labels twice.",
    "Run 1 asks teacher-v1 for all 12 labels, both ways. Run 2 asks for 0: every label comes out of the cache.",
    "Then the teacher becomes teacher-v2, with a new instruction. As shipped the key is the prompt alone, so all 12 are found, and run 3 makes 0 calls.",
    "Asked directly, the new teacher gives another label for 2 of the 12. Those 2 labels in the new set are the old teacher's.",
    "With the rule the key holds the teacher and the instruction too. Nothing is found under the new ones, so run 3 makes 12 calls, and run 4 makes 0.",
    "In all: 12 calls and 2 stale labels as shipped, 24 calls and 0 stale labels with the rule. The cache holds 12 labels, or 24.",
    "Practice variation: a key of text for a cache in a file. Written one after another, two requests share the key mabc; as a JSON list, 24 requests have 24 keys.",
  ],
];
test('the further inputs replay what the Python solution traces, worked out again apart from the model', () => {
  assert.equal(ALTERNATES.length, 2);
  traceHolds(lessonReplay.trace, data, "the lesson's prompts");
  for (const input of [data, ...ALTERNATES]) {
    assert.deepEqual(input.prompts.map((prompt) => ruledLabel(input.runs[0][0], input.old, prompt)), input.prompts.map((prompt) => teacher(input.runs[0][0], input.old, prompt, [])), 'the rules written here are the teacher\'s');
    assert.deepEqual(input.prompts.map((prompt) => ruledLabel(input.runs[2][0], input.new, prompt)), input.prompts.map((prompt) => teacher(input.runs[2][0], input.new, prompt, [])), 'the rules written here are the teacher\'s');
  }
  for (const replay of further()) {
    assert.deepEqual(Object.keys(replay.data), FIELDS, replay.label);
    assert.deepEqual(replay.trace, replay.stored, `${replay.label}: the trace is the one the Python suite derives`);
    traceHolds(replay.trace, replay.data, replay.label);
    assert.deepEqual([replay.data.old, replay.data.new, replay.data.runs], [data.old, data.new, data.runs], `${replay.label}: the same two teachers and instructions`);
  }
  // Which labels are stale, what shipped for them and what the new teacher gives: the lesson's five, the shop's four
  // refunds, and the school's two log-ins.
  assert.deepEqual([lessonReplay, ...further()].map(({ trace: built }) => [built.runs[2].shipped.stale, built.runs[2].shipped.stale.map((place) => built.runs[0].shipped.labels[place]),
    built.runs[2].shipped.stale.map((place) => built.runs[2].rule.labels[place])]), [
    [[0, 3, 5, 8, 9], ['billing', 'outage', 'billing', 'outage', 'billing'], ['refund', 'account', 'refund', 'account', 'refund']],
    [[2, 5, 8, 10], ['billing', 'billing', 'billing', 'billing'], ['refund', 'refund', 'refund', 'refund']],
    [[1, 6], ['outage', 'outage'], ['account', 'account']],
  ]);
  assert.deepEqual([lessonReplay, ...further()].map(({ trace: built }) => [built.cache, built.calls, built.practice, built.runs.map((row) => [row.shipped.calls, row.rule.calls, row.rule.stale.length])]),
    Array(3).fill([{ shipped: 12, rule: 24 }, { shipped: 12, rule: 24 }, { shared: 'mabc', keys: 24 }, [[12, 12, 0], [0, 0, 0], [0, 12, 0], [0, 0, 0]]]));
  // The prompts of each further set, as the figure writes them.
  assert.deepEqual(ALTERNATES.map((input) => input.prompts), [
    ['checkout page is down', 'charged twice for one order', 'refund for a jacket that never came', 'change my delivery address', 'invoice for my company', 'refund to the old card',
      'error when applying a coupon', 'where do I track my parcel', 'partial refund for a broken lid', 'payment error at checkout', 'cancel my order and refund it', 'add a gift note to my order'],
    ['projector in room 12 is down', 'cannot log in to the grade book', 'new laptop for a teacher', 'printer error on the second floor', 'invoice from the software vendor', 'wifi is down in the gym',
      'log in fails on the library PCs', 'reset a student email account', 'charge for the lost tablet', 'add a class to the timetable', 'error 404 on the school website', 'order more headphones'],
  ]);
});

test("the further inputs leave the lesson's own figure exactly as published", () => {
  assert.deepEqual(lessonReplay.timeline.beats.map((beat) => beat.caption), PUBLISHED);
  assert.equal(digestOf(lessonReplay), PUBLISHED_DIGEST, "every frame of the lesson's own figure, every 0.1 s");
  const end = drawnFor(lessonReplay, lessonReplay.timeline.duration);
  assert.deepEqual(end.texts.map((item) => [item.text, Math.round(item.x * 100) / 100, item.y, item.color]), PUBLISHED_TEXTS);
});

test("each further input is another set of prompts than the lesson's, and its captions' claims hold", () => {
  const all = [lessonReplay, ...further()];
  for (const replay of all) claimsHold(replay.data, replay.label);
  const features = all.map(({ data: input, trace: built }) => [input.prompts[0], built.runs[2].shipped.stale[0], built.runs[2].shipped.stale.length,
    [...new Set(built.runs[2].shipped.stale.map((place) => built.runs[2].rule.labels[place]))].sort().join(' ')]);
  for (let one = 0; one < all.length; one += 1) {
    for (let other = one + 1; other < all.length; other += 1) {
      features[one].forEach((value, which) => assert.notEqual(value, features[other][which], `each further input is another set than the lesson's: ${all[one].label}, ${all[other].label}, ${which}`));
      assert.deepEqual(all[one].data.prompts.filter((prompt) => all[other].data.prompts.includes(prompt)), [], `no prompt is in two sets: ${all[one].label}, ${all[other].label}`);
    }
  }
});

test('each further input states what was found in its captions, at a reading pace, and keeps the published steps and their lengths', () => {
  assert.deepEqual(further().map((replay) => replay.timeline.beats.map((beat) => beat.caption)), FURTHER_CAPTIONS);
  for (const replay of [lessonReplay, ...further()]) {
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(replay.data), `${replay.label}: the captions, written from what the caches give back`);
    assert.deepEqual(replay.timeline.beats.map((beat) => [beat.kind, beat.duration]), KINDS.map((kind) => [kind, SECONDS[kind]]), replay.label);
    assert.deepEqual(replay.timeline.markers, lessonReplay.timeline.markers, replay.label);
    for (const beat of replay.timeline.beats) {
      assert.ok(beat.caption.length / beat.duration <= 60, `${replay.label}, ${beat.kind}: ${(beat.caption.length / beat.duration).toFixed(1)} characters a second`);
      assert.ok(!/[\u2014\u2013]/.test(beat.caption), `${replay.label}, ${beat.kind}: no dashes`);
    }
  }
});

test("each further input moves at the lesson's pace: every prompt, label, cursor, note, bar and line as far at every moment as the published steps put it", () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.05) sceneHolds(replay, t);
    for (const moment of stepEnds(replay)) sceneHolds(replay, moment);
  }
});

test('each further input: each text is written where its part of the picture stands, as solid as that part, aligned and sized as the lesson writes it', () => {
  for (const replay of [lessonReplay, ...further()]) {
    // Every 0.1 s, and 0.02 s later, where a text that comes on over half a second is at 0.04 of its full alpha.
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.02]) textsHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) textsHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input: every cell, outline, cursor, bar and swatch is drawn where its part of the picture stands, and as solid', () => {
  for (const replay of [lessonReplay, ...further()]) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.1) for (const moment of [t, t + 0.02]) rectsHold(replay, moment, pacedOf(replay, moment));
    for (const moment of stepEnds(replay)) rectsHold(replay, moment, pacedOf(replay, moment));
  }
});

test('each further input ends on the picture its prompts give, and keeps every text on the canvas and apart where it rests', () => {
  for (const replay of [lessonReplay, ...further()]) {
    const end = replay.at(replay.timeline.duration);
    const w = workedOut(replay.data);
    assert.equal(end.finished, true, replay.label);
    assert.deepEqual([end.firstLine, end.shippedLine, end.ruleLine, end.cacheLine, end.practiceLine, end.second, end.swap, end.merge, end.listing, ...end.bars], Array(12).fill(1), replay.label);
    assert.deepEqual([end.listed, end.filled, end.looked, end.marked, end.answered, end.cursors], [12, 12, 12, w.stale.length, 12, []], replay.label);
    const drawn = drawnFor(replay, replay.timeline.duration);
    // Each column, read back from its cells: what shipped holds the old teacher's labels, red where the new teacher
    // would give another; the first column of the rule the old teacher's; the second the new teacher's.
    const cellsOf = (x) => drawn.rects.filter((rect) => rect.x === x && rect.w === 104 && rect.h === 15)
      .map((rect) => [(rect.y - 102) / 19, rect.color, drawn.texts.find((item) => item.x === x + 8 && item.y === rect.y + 11)?.text]);
    assert.deepEqual(cellsOf(CELLS.shipped), w.before.map((text, place) => [place, w.stale.includes(place) ? STALE_COLOR : CELL_COLOR, text]), `${replay.label}: what shipped`);
    assert.deepEqual(cellsOf(CELLS.first), w.before.map((text, place) => [place, CELL_COLOR, text]), `${replay.label}: the old teacher's column`);
    assert.deepEqual(cellsOf(CELLS.second), w.after.map((text, place) => [place, FRESH_COLOR, text]), `${replay.label}: the new teacher's column`);
    assert.deepEqual(drawn.texts.filter((item) => item.color === RED_COLOR && item.text.startsWith('now: ')).map((item) => [item.text, item.x, item.y]),
      w.stale.map((place) => [`now: ${w.after[place]}`, CELLS.note, rowAt(place) + 13]), `${replay.label}: beside every stale label, what the new teacher gives`);
    assert.deepEqual(drawn.texts.filter((item) => item.y === BOX_AT.y + 58).map((item) => [item.text, item.x]), [[w.second, BOX_AT.x + 8]], `${replay.label}: the teacher box names the new teacher`);
    const texts = drawn.texts.map((item) => item.text);
    for (const text of [...linesUnder(w), ...replay.data.prompts, w.first, w.second]) assert.ok(texts.includes(text), `${replay.label}: "${text}" in the finished picture`);
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
});

// Inputs at the edges of the limits: the same list, under the same names, as the Python suite's. Each is the lesson's
// prompts, the shop's or the school's with changes, a path and a value each (GONE takes the name away), or a whole
// input. Each is drawn (key null), or refused at the first limit it breaks, with the reason below.
const GONE = '@gone@';
const LIMIT_CASES = [
  {"name": "an input without old", "base": "lesson", "changes": [[["old"], "@gone@"]], "key": "fields"},
  {"name": "an input without new", "base": "lesson", "changes": [[["new"], "@gone@"]], "key": "fields"},
  {"name": "an input without runs", "base": "lesson", "changes": [[["runs"], "@gone@"]], "key": "fields"},
  {"name": "an input without prompts", "base": "lesson", "changes": [[["prompts"], "@gone@"]], "key": "fields"},
  {"name": "an input with a fifth field, the file of the cache", "base": "lesson", "changes": [[["cache"], "labels.json"]], "key": "fields"},
  {"name": "an input with instruction for new", "base": "lesson", "changes": [[["new"], "@gone@"], [["instruction"], "Label the ticket as billing, refund, outage, or account."]], "key": "fields"},
  {"name": "an input that is a list of the four values", "base": null, "input": ["Label the ticket as billing, outage, or account.", "Label the ticket as billing, refund, outage, or account.", [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]], ["refund for a double charge", "the invoice shows the wrong tax", "dashboard is down since noon", "cannot log in after the update", "change the email on my profile", "refund the unused seats", "error 502 on every page", "charge appeared twice this month", "log in loop on the mobile app", "where is my refund", "add a teammate to the workspace", "export is down for one region"]], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input that is a text", "base": null, "input": "twelve prompts", "key": "fields"},
  {"name": "an input with a fifth field named __proto__", "base": null, "input": {"old": "Label the ticket as billing, outage, or account.", "new": "Label the ticket as billing, refund, outage, or account.", "runs": [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]], "prompts": ["refund for a double charge", "the invoice shows the wrong tax", "dashboard is down since noon", "cannot log in after the update", "change the email on my profile", "refund the unused seats", "error 502 on every page", "charge appeared twice this month", "log in loop on the mobile app", "where is my refund", "add a teammate to the workspace", "export is down for one region"], ["__proto__"]: {"old": "Label the ticket as billing, refund, outage, or account."}}, "key": "fields"},
  {"name": "an old instruction that is the new one", "base": "lesson", "changes": [[["old"], "Label the ticket as billing, refund, outage, or account."]], "key": "instructions"},
  {"name": "an old instruction that is a number", "base": "lesson", "changes": [[["old"], 1]], "key": "instructions"},
  {"name": "a new instruction that is null", "base": "lesson", "changes": [[["new"], null]], "key": "instructions"},
  {"name": "a new instruction that is true", "base": "lesson", "changes": [[["new"], true]], "key": "instructions"},
  {"name": "an old instruction that is a list of its words", "base": "lesson", "changes": [[["old"], ["Label", "the", "ticket", "as", "billing,", "outage,", "or", "account."]]], "key": "instructions"},
  {"name": "two instructions that are both empty", "base": "lesson", "changes": [[["old"], ""], [["new"], ""]], "key": "instructions"},
  {"name": "an old instruction that is empty and a new one of one letter, which are never drawn", "base": "lesson", "changes": [[["old"], ""], [["new"], "x"], [["runs"], [["teacher-v1", ""], ["teacher-v1", ""], ["teacher-v2", "x"], ["teacher-v2", "x"]]]], "key": null},
  {"name": "a new instruction that ends in a letter past ASCII, which is never drawn", "base": "lesson", "changes": [[["new"], "Label the ticket as billing, refund, outage, or account. é"], [["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account. é"], ["teacher-v2", "Label the ticket as billing, refund, outage, or account. é"]]]], "key": null},
  {"name": "a new instruction that ends in a lone surrogate, which is never drawn", "base": "lesson", "changes": [[["new"], "Label the ticket as billing, refund, outage, or account.\ud800"], [["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account.\ud800"], ["teacher-v2", "Label the ticket as billing, refund, outage, or account.\ud800"]]]], "key": null},
  {"name": "instructions that differ in a capital letter alone", "base": "lesson", "changes": [[["new"], "label the ticket as billing, outage, or account."], [["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "label the ticket as billing, outage, or account."], ["teacher-v2", "label the ticket as billing, outage, or account."]]]], "key": null},
  {"name": "three runs", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "runs"},
  {"name": "five runs", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "runs"},
  {"name": "no runs", "base": "lesson", "changes": [[["runs"], []]], "key": "runs"},
  {"name": "runs that are an object", "base": "lesson", "changes": [[["runs"], {"1": ["teacher-v1", "Label the ticket as billing, outage, or account."]}]], "key": "runs"},
  {"name": "runs that are a text", "base": "lesson", "changes": [[["runs"], "four runs"]], "key": "runs"},
  {"name": "runs that are a text of four letters", "base": "lesson", "changes": [[["runs"], "abcd"]], "key": "runs"},
  {"name": "a run of three parts, with a temperature", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account.", 0], ["teacher-v1", "Label the ticket as billing, outage, or account.", 0], ["teacher-v2", "Label the ticket as billing, refund, outage, or account.", 0], ["teacher-v2", "Label the ticket as billing, refund, outage, or account.", 0]]]], "key": "runs"},
  {"name": "a run of three texts, with a temperature written out", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account.", "t=0"], ["teacher-v1", "Label the ticket as billing, outage, or account.", "t=0"], ["teacher-v2", "Label the ticket as billing, refund, outage, or account.", "t=0"], ["teacher-v2", "Label the ticket as billing, refund, outage, or account.", "t=0"]]]], "key": "runs"},
  {"name": "a run of the teacher alone", "base": "lesson", "changes": [[["runs", 1], ["teacher-v1"]]], "key": "runs"},
  {"name": "a run whose instruction is a number", "base": "lesson", "changes": [[["runs", 3], ["teacher-v2", 2]]], "key": "runs"},
  {"name": "runs whose teacher is a number", "base": "lesson", "changes": [[["runs"], [[1, "Label the ticket as billing, outage, or account."], [1, "Label the ticket as billing, outage, or account."], [2, "Label the ticket as billing, refund, outage, or account."], [2, "Label the ticket as billing, refund, outage, or account."]]]], "key": "runs"},
  {"name": "runs whose teacher is true", "base": "lesson", "changes": [[["runs"], [[true, "Label the ticket as billing, outage, or account."], [true, "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "runs"},
  {"name": "run 2 with the new instruction, not run 1 again", "base": "lesson", "changes": [[["runs", 1], ["teacher-v1", "Label the ticket as billing, refund, outage, or account."]]], "key": "runs"},
  {"name": "run 4 with the old teacher, not run 3 again", "base": "lesson", "changes": [[["runs", 3], ["teacher-v1", "Label the ticket as billing, refund, outage, or account."]]], "key": "runs"},
  {"name": "run 2 with the new teacher, not run 1 again", "base": "lesson", "changes": [[["runs", 1], ["teacher-v2", "Label the ticket as billing, outage, or account."]]], "key": "runs"},
  {"name": "runs 1 and 2 with the new instruction", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, refund, outage, or account."], ["teacher-v1", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "runs"},
  {"name": "runs 3 and 4 with the old instruction", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, outage, or account."]]]], "key": "runs"},
  {"name": "the runs in the other order, the new teacher first", "base": "lesson", "changes": [[["runs"], [["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."]]]], "key": "runs"},
  {"name": "runs with instructions that are neither of the two", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "a"], ["teacher-v1", "a"], ["teacher-v2", "b"], ["teacher-v2", "b"]]]], "key": "runs"},
  {"name": "the same teacher both times, with a new instruction", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, refund, outage, or account."], ["teacher-v1", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "an old teacher of 16 characters, the most", "base": "lesson", "changes": [[["runs"], [["teacher-v1-large", "Label the ticket as billing, outage, or account."], ["teacher-v1-large", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "an old teacher of 17 characters", "base": "lesson", "changes": [[["runs"], [["teacher-v1-larger", "Label the ticket as billing, outage, or account."], ["teacher-v1-larger", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "a new teacher of 13 characters, the most", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2-xl", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2-xl", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "a new teacher of 14 characters", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2-xxl", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2-xxl", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "a new teacher of 16 characters, which fits where the old one stands", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2-large", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2-large", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "an old teacher of one letter", "base": "lesson", "changes": [[["runs"], [["a", "Label the ticket as billing, outage, or account."], ["a", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "an old teacher named by one space", "base": "lesson", "changes": [[["runs"], [[" ", "Label the ticket as billing, outage, or account."], [" ", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "an old teacher that is empty", "base": "lesson", "changes": [[["runs"], [["", "Label the ticket as billing, outage, or account."], ["", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "a new teacher that is empty", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["", "Label the ticket as billing, refund, outage, or account."], ["", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "a new teacher with a tab", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher\tv2", "Label the ticket as billing, refund, outage, or account."], ["teacher\tv2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "an old teacher with the character past the tilde", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "an old teacher with a letter past ASCII", "base": "lesson", "changes": [[["runs"], [["léa-v1", "Label the ticket as billing, outage, or account."], ["léa-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "a new teacher with a character beyond the basic plane", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["v2😀", "Label the ticket as billing, refund, outage, or account."], ["v2😀", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "teachers whose names differ in a capital letter alone", "base": "lesson", "changes": [[["runs"], [["teacher-v2", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, outage, or account."], ["Teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["Teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "teachers with quotes and a backslash in their names, so that only the refunds are stale", "base": "lesson", "changes": [[["runs"], [["\"v1\"\\", "Label the ticket as billing, outage, or account."], ["\"v1\"\\", "Label the ticket as billing, outage, or account."], ["\"v2\"\\", "Label the ticket as billing, refund, outage, or account."], ["\"v2\"\\", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "eleven prompts", "base": "lesson", "changes": [[["prompts"], ["refund for a double charge", "the invoice shows the wrong tax", "dashboard is down since noon", "cannot log in after the update", "change the email on my profile", "refund the unused seats", "error 502 on every page", "charge appeared twice this month", "log in loop on the mobile app", "where is my refund", "add a teammate to the workspace"]]], "key": "prompts"},
  {"name": "thirteen prompts", "base": "lesson", "changes": [[["prompts"], ["refund for a double charge", "the invoice shows the wrong tax", "dashboard is down since noon", "cannot log in after the update", "change the email on my profile", "refund the unused seats", "error 502 on every page", "charge appeared twice this month", "log in loop on the mobile app", "where is my refund", "add a teammate to the workspace", "export is down for one region", "reset my password"]]], "key": "prompts"},
  {"name": "no prompts", "base": "lesson", "changes": [[["prompts"], []]], "key": "prompts"},
  {"name": "prompts that are a text", "base": "lesson", "changes": [[["prompts"], "twelve prompts"]], "key": "prompts"},
  {"name": "prompts that are a text of twelve letters", "base": "lesson", "changes": [[["prompts"], "abcdefghijkl"]], "key": "prompts"},
  {"name": "prompts that are an object", "base": "lesson", "changes": [[["prompts"], {"0": "refund for a double charge", "1": "the invoice shows the wrong tax", "2": "dashboard is down since noon", "3": "cannot log in after the update", "4": "change the email on my profile", "5": "refund the unused seats", "6": "error 502 on every page", "7": "charge appeared twice this month", "8": "log in loop on the mobile app", "9": "where is my refund", "10": "add a teammate to the workspace", "11": "export is down for one region"}]], "key": "prompts"},
  {"name": "prompts that are null", "base": "lesson", "changes": [[["prompts"], null]], "key": "prompts"},
  {"name": "thirteen prompts, the last of 40 characters", "base": "lesson", "changes": [[["prompts"], ["refund for a double charge", "the invoice shows the wrong tax", "dashboard is down since noon", "cannot log in after the update", "change the email on my profile", "refund the unused seats", "error 502 on every page", "charge appeared twice this month", "log in loop on the mobile app", "where is my refund", "add a teammate to the workspace", "export is down for one region", "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"]]], "key": "prompts"},
  {"name": "a prompt of 36 characters, the most", "base": "lesson", "changes": [[["prompts", 4], "change the email on my profile today"]], "key": null},
  {"name": "a prompt of 37 characters", "base": "lesson", "changes": [[["prompts", 4], "change the email on my profile, today"]], "key": "prompt"},
  {"name": "a refund of 36 characters in the shop", "base": "shop", "changes": [[["prompts", 2], "refund for a jacket that never comes"]], "key": null},
  {"name": "a prompt of one letter", "base": "lesson", "changes": [[["prompts", 10], "a"]], "key": null},
  {"name": "a prompt of one space", "base": "lesson", "changes": [[["prompts", 10], " "]], "key": null},
  {"name": "an empty prompt", "base": "lesson", "changes": [[["prompts", 0], ""]], "key": "prompt"},
  {"name": "a prompt that is a number", "base": "lesson", "changes": [[["prompts", 11], 502]], "key": "prompt"},
  {"name": "a prompt that is null", "base": "lesson", "changes": [[["prompts", 2], null]], "key": "prompt"},
  {"name": "a prompt that is true", "base": "lesson", "changes": [[["prompts", 2], true]], "key": "prompt"},
  {"name": "a prompt that is a list of its words", "base": "lesson", "changes": [[["prompts", 8], ["log", "in", "loop", "on", "the", "mobile", "app"]]], "key": "prompt"},
  {"name": "a prompt with a tab", "base": "lesson", "changes": [[["prompts", 6], "error 502\ton every page"]], "key": "prompt"},
  {"name": "a prompt with a line break", "base": "lesson", "changes": [[["prompts", 6], "error 502\non every page"]], "key": "prompt"},
  {"name": "a prompt with a letter past ASCII", "base": "lesson", "changes": [[["prompts", 1], "the invoice shows the wrong tax région"]], "key": "prompt"},
  {"name": "a prompt with the character past the tilde", "base": "lesson", "changes": [[["prompts", 1], "the invoice"]], "key": "prompt"},
  {"name": "a prompt with a character below the space", "base": "lesson", "changes": [[["prompts", 1], "the invoice\u001f"]], "key": "prompt"},
  {"name": "a prompt with a lone surrogate", "base": "lesson", "changes": [[["prompts", 3], "cannot log in\ud800"]], "key": "prompt"},
  {"name": "a prompt with a character beyond the basic plane", "base": "lesson", "changes": [[["prompts", 3], "cannot log in 😀"]], "key": "prompt"},
  {"name": "a prompt with quotes and a backslash", "base": "lesson", "changes": [[["prompts", 9], "where is my \"refund\" \\ now"]], "key": null},
  {"name": "a prompt with a tilde", "base": "lesson", "changes": [[["prompts", 10], "add a teammate ~ to the workspace"]], "key": null},
  {"name": "a long prompt first, and then a prompt that comes twice", "base": "lesson", "changes": [[["prompts", 2], "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"], [["prompts", 11], "refund for a double charge"]], "key": "prompt"},
  {"name": "prompt 12 is prompt 1 again", "base": "lesson", "changes": [[["prompts", 11], "refund for a double charge"]], "key": "repeated"},
  {"name": "prompt 7 is prompt 6 again", "base": "lesson", "changes": [[["prompts", 6], "refund the unused seats"]], "key": "repeated"},
  {"name": "prompt 2 is prompt 1 again in the school", "base": "school", "changes": [[["prompts", 1], "projector in room 12 is down"]], "key": "repeated"},
  {"name": "two prompts that differ in a capital letter alone", "base": "lesson", "changes": [[["prompts", 10], "Export is down for one region"]], "key": null},
  {"name": "two prompts that differ in a space at the end", "base": "lesson", "changes": [[["prompts", 10], "export is down for one region "]], "key": null},
  {"name": "a sixth stale label, a refund where a teammate was", "base": "lesson", "changes": [[["prompts", 10], "refund for a late order"]], "key": "stale"},
  {"name": "a fifth stale label in the shop", "base": "shop", "changes": [[["prompts", 11], "refund my gift card"]], "key": null},
  {"name": "a sixth stale label in the shop", "base": "shop", "changes": [[["prompts", 11], "refund my gift card"], [["prompts", 7], "refund the shipping fee"]], "key": "stale"},
  {"name": "one stale label in the school", "base": "school", "changes": [[["prompts", 6], "screen fails on the library PCs"]], "key": "stale"},
  {"name": "no stale label in the school", "base": "school", "changes": [[["prompts", 6], "screen fails on the library PCs"], [["prompts", 1], "cannot find the grade book"]], "key": "stale"},
  {"name": "twelve stale labels, every prompt a refund", "base": "lesson", "changes": [[["prompts"], ["refund 1", "refund 2", "refund 3", "refund 4", "refund 5", "refund 6", "refund 7", "refund 8", "refund 9", "refund 10", "refund 11", "refund 12"]]], "key": "stale"},
  {"name": "a new instruction without refund, so that only the log-ins are stale", "base": "lesson", "changes": [[["new"], "Label the ticket as billing, outage, account, or login."], [["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, outage, account, or login."], ["teacher-v2", "Label the ticket as billing, outage, account, or login."]]]], "key": null},
  {"name": "a new instruction without refund and a teacher that is not teacher-v2, so that none is stale", "base": "lesson", "changes": [[["new"], "Label the ticket as billing, outage, account, or login."], [["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v3", "Label the ticket as billing, outage, account, or login."], ["teacher-v3", "Label the ticket as billing, outage, account, or login."]]]], "key": "stale"},
  {"name": "an old instruction that names refund too, so that only the log-ins are stale", "base": "lesson", "changes": [[["old"], "Label the ticket as refund, billing, outage, or account."], [["runs"], [["teacher-v1", "Label the ticket as refund, billing, outage, or account."], ["teacher-v1", "Label the ticket as refund, billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "the old teacher called teacher-v2, with the new instruction apart", "base": "lesson", "changes": [[["runs"], [["teacher-v2", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, refund, outage, or account."], ["teacher-v1", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "a new teacher that is not teacher-v2, so that only the refunds are stale", "base": "shop", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v3", "Label the ticket as billing, refund, outage, or account."], ["teacher-v3", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "the school with a new teacher that is not teacher-v2, so that none is stale", "base": "school", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v3", "Label the ticket as billing, refund, outage, or account."], ["teacher-v3", "Label the ticket as billing, refund, outage, or account."]]]], "key": "stale"},
];
const BASES = { lesson: data, shop: ALTERNATES[0], school: ALTERNATES[1] };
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
  "an input without old": "the input holds exactly old, new, runs and prompts",
  "an input without new": "the input holds exactly old, new, runs and prompts",
  "an input without runs": "the input holds exactly old, new, runs and prompts",
  "an input without prompts": "the input holds exactly old, new, runs and prompts",
  "an input with a fifth field, the file of the cache": "the input holds exactly old, new, runs and prompts",
  "an input with instruction for new": "the input holds exactly old, new, runs and prompts",
  "an input that is a list of the four values": "the input holds exactly old, new, runs and prompts",
  "an input that is null": "the input holds exactly old, new, runs and prompts",
  "an input that is a text": "the input holds exactly old, new, runs and prompts",
  "an input with a fifth field named __proto__": "the input holds exactly old, new, runs and prompts",
  "an old instruction that is the new one": "the instructions are \"Label the ticket as billing, refund, outage, or account.\" and \"Label the ticket as billing, refund, outage, or account.\": two different texts, as the caption says that the new teacher comes with a new instruction",
  "an old instruction that is a number": "the instructions are 1 and \"Label the ticket as billing, refund, outage, or account.\": two different texts, as the caption says that the new teacher comes with a new instruction",
  "a new instruction that is null": "the instructions are \"Label the ticket as billing, outage, or account.\" and null: two different texts, as the caption says that the new teacher comes with a new instruction",
  "a new instruction that is true": "the instructions are \"Label the ticket as billing, outage, or account.\" and true: two different texts, as the caption says that the new teacher comes with a new instruction",
  "an old instruction that is a list of its words": "the instructions are [\"Label\",\"the\",\"ticket\",\"as\",\"billing,\",\"outage,\",\"or\",\"account.\"] and \"Label the ticket as billing, refund, outage, or account.\": two different texts, as the caption says that the new teacher comes with a new instruction",
  "two instructions that are both empty": "the instructions are \"\" and \"\": two different texts, as the caption says that the new teacher comes with a new instruction",
  "three runs": "the runs are [[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "five runs": "the runs are [[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "no runs": "the runs are []: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "runs that are an object": "the runs are {\"1\":[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"]}: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "runs that are a text": "the runs are \"four runs\": four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "runs that are a text of four letters": "the runs are \"abcd\": four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "a run of three parts, with a temperature": "the runs are [[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\",0],[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\",0],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\",0],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\",0]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "a run of three texts, with a temperature written out": "the runs are [[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\",\"t=0\"],[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\",\"t=0\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\",\"t=0\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\",\"t=0\"]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "a run of the teacher alone": "the runs are [[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v1\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "a run whose instruction is a number": "the runs are [[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"],[\"teacher-v2\",2]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "runs whose teacher is a number": "the runs are [[1,\"Label the ticket as billing, outage, or account.\"],[1,\"Label the ticket as billing, outage, or account.\"],[2,\"Label the ticket as billing, refund, outage, or account.\"],[2,\"Label the ticket as billing, refund, outage, or account.\"]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "runs whose teacher is true": "the runs are [[true,\"Label the ticket as billing, outage, or account.\"],[true,\"Label the ticket as billing, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "run 2 with the new instruction, not run 1 again": "the runs are [[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v1\",\"Label the ticket as billing, refund, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "run 4 with the old teacher, not run 3 again": "the runs are [[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"],[\"teacher-v1\",\"Label the ticket as billing, refund, outage, or account.\"]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "run 2 with the new teacher, not run 1 again": "the runs are [[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "runs 1 and 2 with the new instruction": "the runs are [[\"teacher-v1\",\"Label the ticket as billing, refund, outage, or account.\"],[\"teacher-v1\",\"Label the ticket as billing, refund, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "runs 3 and 4 with the old instruction": "the runs are [[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, outage, or account.\"]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "the runs in the other order, the new teacher first": "the runs are [[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"],[\"teacher-v2\",\"Label the ticket as billing, refund, outage, or account.\"],[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"],[\"teacher-v1\",\"Label the ticket as billing, outage, or account.\"]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "runs with instructions that are neither of the two": "the runs are [[\"teacher-v1\",\"a\"],[\"teacher-v1\",\"a\"],[\"teacher-v2\",\"b\"],[\"teacher-v2\",\"b\"]]: four, each a teacher and an instruction, run 1 with the old instruction and run 3 with the new one, and run 2 and run 4 the runs before them again, as the captions tell run 2 as run 1 repeated and run 4 as run 3 repeated, and the columns name the instruction of run 1 old and that of run 3 new",
  "the same teacher both times, with a new instruction": "the teachers are \"teacher-v1\" and \"teacher-v1\": two different names of printable ASCII characters, from the space to the tilde, the first of at most 16 and the second of at most 13, as the caption says that the teacher becomes the second, and the teacher box writes each name from 8 px into it, the second sliding in from 24 px, so that 16 and 13 characters end at 878.8 and 875.9 px, inside its right edge at 882",
  "an old teacher of 17 characters": "the teachers are \"teacher-v1-larger\" and \"teacher-v2\": two different names of printable ASCII characters, from the space to the tilde, the first of at most 16 and the second of at most 13, as the caption says that the teacher becomes the second, and the teacher box writes each name from 8 px into it, the second sliding in from 24 px, so that 16 and 13 characters end at 878.8 and 875.9 px, inside its right edge at 882",
  "a new teacher of 14 characters": "the teachers are \"teacher-v1\" and \"teacher-v2-xxl\": two different names of printable ASCII characters, from the space to the tilde, the first of at most 16 and the second of at most 13, as the caption says that the teacher becomes the second, and the teacher box writes each name from 8 px into it, the second sliding in from 24 px, so that 16 and 13 characters end at 878.8 and 875.9 px, inside its right edge at 882",
  "a new teacher of 16 characters, which fits where the old one stands": "the teachers are \"teacher-v1\" and \"teacher-v2-large\": two different names of printable ASCII characters, from the space to the tilde, the first of at most 16 and the second of at most 13, as the caption says that the teacher becomes the second, and the teacher box writes each name from 8 px into it, the second sliding in from 24 px, so that 16 and 13 characters end at 878.8 and 875.9 px, inside its right edge at 882",
  "an old teacher that is empty": "the teachers are \"\" and \"teacher-v2\": two different names of printable ASCII characters, from the space to the tilde, the first of at most 16 and the second of at most 13, as the caption says that the teacher becomes the second, and the teacher box writes each name from 8 px into it, the second sliding in from 24 px, so that 16 and 13 characters end at 878.8 and 875.9 px, inside its right edge at 882",
  "a new teacher that is empty": "the teachers are \"teacher-v1\" and \"\": two different names of printable ASCII characters, from the space to the tilde, the first of at most 16 and the second of at most 13, as the caption says that the teacher becomes the second, and the teacher box writes each name from 8 px into it, the second sliding in from 24 px, so that 16 and 13 characters end at 878.8 and 875.9 px, inside its right edge at 882",
  "a new teacher with a tab": "the teachers are \"teacher-v1\" and \"teacher\\tv2\": two different names of printable ASCII characters, from the space to the tilde, the first of at most 16 and the second of at most 13, as the caption says that the teacher becomes the second, and the teacher box writes each name from 8 px into it, the second sliding in from 24 px, so that 16 and 13 characters end at 878.8 and 875.9 px, inside its right edge at 882",
  "an old teacher with the character past the tilde": "the teachers are \"teacher-v1\" and \"teacher-v2\": two different names of printable ASCII characters, from the space to the tilde, the first of at most 16 and the second of at most 13, as the caption says that the teacher becomes the second, and the teacher box writes each name from 8 px into it, the second sliding in from 24 px, so that 16 and 13 characters end at 878.8 and 875.9 px, inside its right edge at 882",
  "an old teacher with a letter past ASCII": "the teachers are \"léa-v1\" and \"teacher-v2\": two different names of printable ASCII characters, from the space to the tilde, the first of at most 16 and the second of at most 13, as the caption says that the teacher becomes the second, and the teacher box writes each name from 8 px into it, the second sliding in from 24 px, so that 16 and 13 characters end at 878.8 and 875.9 px, inside its right edge at 882",
  "a new teacher with a character beyond the basic plane": "the teachers are \"teacher-v1\" and \"v2😀\": two different names of printable ASCII characters, from the space to the tilde, the first of at most 16 and the second of at most 13, as the caption says that the teacher becomes the second, and the teacher box writes each name from 8 px into it, the second sliding in from 24 px, so that 16 and 13 characters end at 878.8 and 875.9 px, inside its right edge at 882",
  "eleven prompts": "the prompts are a list of 11: a list of 12, as the title counts twelve prompts",
  "thirteen prompts": "the prompts are a list of 13: a list of 12, as the title counts twelve prompts",
  "no prompts": "the prompts are a list of 0: a list of 12, as the title counts twelve prompts",
  "prompts that are a text": "the prompts are \"twelve prompts\": a list of 12, as the title counts twelve prompts",
  "prompts that are a text of twelve letters": "the prompts are \"abcdefghijkl\": a list of 12, as the title counts twelve prompts",
  "prompts that are an object": "the prompts are {\"0\":\"refund for a double charge\",\"1\":\"the invoice shows the wrong tax\",\"2\":\"dashboard is down since noon\",\"3\":\"cannot log in after the update\",\"4\":\"change the email on my profile\",\"5\":\"refund the unused seats\",\"6\":\"error 502 on every page\",\"7\":\"charge appeared twice this month\",\"8\":\"log in loop on the mobile app\",\"9\":\"where is my refund\",\"10\":\"add a teammate to the workspace\",\"11\":\"export is down for one region\"}: a list of 12, as the title counts twelve prompts",
  "prompts that are null": "the prompts are null: a list of 12, as the title counts twelve prompts",
  "thirteen prompts, the last of 40 characters": "the prompts are a list of 13: a list of 12, as the title counts twelve prompts",
  "a prompt of 37 characters": "prompt 5 is \"change the email on my profile, today\": a text of 1 to 36 printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and 36 characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256",
  "an empty prompt": "prompt 1 is \"\": a text of 1 to 36 printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and 36 characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256",
  "a prompt that is a number": "prompt 12 is 502: a text of 1 to 36 printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and 36 characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256",
  "a prompt that is null": "prompt 3 is null: a text of 1 to 36 printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and 36 characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256",
  "a prompt that is true": "prompt 3 is true: a text of 1 to 36 printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and 36 characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256",
  "a prompt that is a list of its words": "prompt 9 is [\"log\",\"in\",\"loop\",\"on\",\"the\",\"mobile\",\"app\"]: a text of 1 to 36 printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and 36 characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256",
  "a prompt with a tab": "prompt 7 is \"error 502\\ton every page\": a text of 1 to 36 printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and 36 characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256",
  "a prompt with a line break": "prompt 7 is \"error 502\\non every page\": a text of 1 to 36 printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and 36 characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256",
  "a prompt with a letter past ASCII": "prompt 2 is \"the invoice shows the wrong tax région\": a text of 1 to 36 printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and 36 characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256",
  "a prompt with the character past the tilde": "prompt 2 is \"the invoice\": a text of 1 to 36 printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and 36 characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256",
  "a prompt with a character below the space": "prompt 2 is \"the invoice\\u001f\": a text of 1 to 36 printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and 36 characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256",
  "a prompt with a lone surrogate": "prompt 4 is \"cannot log in\\ud800\": a text of 1 to 36 printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and 36 characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256",
  "a prompt with a character beyond the basic plane": "prompt 4 is \"cannot log in 😀\": a text of 1 to 36 printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and 36 characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256",
  "a long prompt first, and then a prompt that comes twice": "prompt 3 is \"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\": a text of 1 to 36 printable ASCII characters, from the space to the tilde, as a prompt is written in one line from 28 px, and 36 characters end at 254.8 px, 1.2 px short of the cursor that walks down the column of what shipped, at 256",
  "prompt 12 is prompt 1 again": "prompt 12 is prompt 1 again: 12 different prompts, as the caption says that run 1 asks for all 12 labels, and a prompt that came twice would be found in the cache the second time",
  "prompt 7 is prompt 6 again": "prompt 7 is prompt 6 again: 12 different prompts, as the caption says that run 1 asks for all 12 labels, and a prompt that came twice would be found in the cache the second time",
  "prompt 2 is prompt 1 again in the school": "prompt 2 is prompt 1 again: 12 different prompts, as the caption says that run 1 asks for all 12 labels, and a prompt that came twice would be found in the cache the second time",
  "a sixth stale label, a refund where a teammate was": "the new teacher gives another label for 6 of the 12: 2 to 5, as the captions count the stale labels as several, and the note of each comes 0.4 s after the one before from 0.6 s into its step and travels for 0.8 s, so that the fifth arrives at 3.0 s, before the line as shipped begins at 3.2 s, and a sixth would arrive at 3.4 s",
  "a sixth stale label in the shop": "the new teacher gives another label for 6 of the 12: 2 to 5, as the captions count the stale labels as several, and the note of each comes 0.4 s after the one before from 0.6 s into its step and travels for 0.8 s, so that the fifth arrives at 3.0 s, before the line as shipped begins at 3.2 s, and a sixth would arrive at 3.4 s",
  "one stale label in the school": "the new teacher gives another label for 1 of the 12: 2 to 5, as the captions count the stale labels as several, and the note of each comes 0.4 s after the one before from 0.6 s into its step and travels for 0.8 s, so that the fifth arrives at 3.0 s, before the line as shipped begins at 3.2 s, and a sixth would arrive at 3.4 s",
  "no stale label in the school": "the new teacher gives another label for 0 of the 12: 2 to 5, as the captions count the stale labels as several, and the note of each comes 0.4 s after the one before from 0.6 s into its step and travels for 0.8 s, so that the fifth arrives at 3.0 s, before the line as shipped begins at 3.2 s, and a sixth would arrive at 3.4 s",
  "twelve stale labels, every prompt a refund": "the new teacher gives another label for 12 of the 12: 2 to 5, as the captions count the stale labels as several, and the note of each comes 0.4 s after the one before from 0.6 s into its step and travels for 0.8 s, so that the fifth arrives at 3.0 s, before the line as shipped begins at 3.2 s, and a sixth would arrive at 3.4 s",
  "a new instruction without refund and a teacher that is not teacher-v2, so that none is stale": "the new teacher gives another label for 0 of the 12: 2 to 5, as the captions count the stale labels as several, and the note of each comes 0.4 s after the one before from 0.6 s into its step and travels for 0.8 s, so that the fifth arrives at 3.0 s, before the line as shipped begins at 3.2 s, and a sixth would arrive at 3.4 s",
  "the school with a new teacher that is not teacher-v2, so that none is stale": "the new teacher gives another label for 0 of the 12: 2 to 5, as the captions count the stale labels as several, and the note of each comes 0.4 s after the one before from 0.6 s into its step and travels for 0.8 s, so that the fifth arrives at 3.0 s, before the line as shipped begins at 3.2 s, and a sixth would arrive at 3.4 s",
};
const KEYS = [
  ['fields', /^the input holds exactly /],
  ['instructions', /^the instructions are /],
  ['runs', /^the runs are /],
  ['teachers', /^the teachers are /],
  ['prompts', /^the prompts are /],
  ['prompt', /^prompt \d+ is (?!prompt \d+ again: )/],
  ['repeated', /^prompt \d+ is prompt \d+ again: /],
  ['stale', /^the new teacher gives another label for /],
];
const keyOf = (message) => {
  const keys = KEYS.filter(([, pattern]) => pattern.test(message)).map(([key]) => key);
  assert.equal(keys.length, 1, `one limit names "${message}"`);
  return keys[0];
};

test('the further inputs are drawn only within the limits: each input at an edge is drawn, or refused with its reason', () => {
  assert.deepEqual(KEYS.map(([key]) => key), ['fields', 'instructions', 'runs', 'teachers', 'prompts', 'prompt', 'repeated', 'stale']);
  assert.equal(PREFIX, 'these prompts cannot be drawn truthfully: ');
  assert.deepEqual(FIELDS, ['old', 'new', 'runs', 'prompts']);
  assert.deepEqual([LIMIT_CASES.length, new Set(LIMIT_CASES.map(({ name }) => name)).size], [100, 100]);
  const refused = {};
  const drawn = [];
  for (const entry of LIMIT_CASES) {
    const input = inputOf(entry);
    if (entry.key === null) {
      assert.ok(drawable(input), `${entry.name}: every condition holds`);
      const replay = replayOf(input, null, entry.name);
      traceHolds(replay.trace, input, entry.name);
      claimsHold(input, entry.name);
      assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), entry.name);
      drawn.push(replay);
      continue;
    }
    assert.ok(!drawable(input), `${entry.name}: a condition fails`);
    let message = null;
    assert.throws(() => buildTrace(input), (error) => {
      message = error.message;
      return error instanceof RangeError && error.message.startsWith(PREFIX);
    }, `${entry.name}: refused`);
    const reason = message.slice(PREFIX.length);
    assert.equal(keyOf(reason), entry.key, `${entry.name}: refused at ${entry.key}`);
    refused[entry.name] = reason;
  }
  assert.deepEqual(refused, REFUSALS);
  assert.equal(drawn.length, 23, 'Twenty-three inputs at an edge are drawn');
  assert.deepEqual(new Set(Object.values(refused).map(keyOf)), new Set(KEYS.map(([key]) => key)), 'every limit refuses an input first');
  for (const replay of drawn) {
    for (let t = 0; t <= replay.timeline.duration + 1e-9; t += 0.25) {
      const paced = sceneHolds(replay, t);
      textsHold(replay, t, paced);
      rectsHold(replay, t, paced);
    }
    keepsApart(replay, replay.label, [...stepEnds(replay), replay.timeline.duration]);
  }
  // Where the two languages part, the limits refuse the input in both, or both draw it alike: an instruction, which is
  // never drawn, may be any text, a lone surrogate too, and a character beyond the basic plane is two in JavaScript.
  const byName = Object.fromEntries(LIMIT_CASES.map((entry) => [entry.name, inputOf(entry)]));
  assert.deepEqual(buildTrace(byName['a new instruction that ends in a lone surrogate, which is never drawn']), expected, "a new instruction that is never drawn leaves the lesson's trace");
  assert.equal('\u{1f600}'.length, 2);
  // A prompt starts at 28 px, 6.3 px a character: 36 end at 254.8, 1.2 px short of the cursor at 256, and 37 at 261.1.
  // The teacher box ends at 882: the old teacher's name, from 778, ends at 878.8 with 16 characters and at 885.1 with 17,
  // and the new one's, from 794, at 875.9 with 13 and at 882.2 with 14. The note of the fifth stale label arrives 3.0 s
  // into its step, and of a sixth 3.4 s, after the line as shipped begins at 3.2 s.
  assert.deepEqual([COUNT, SEVERAL, MOST_STALE, LONGEST, NAMES, CHAR], [12, 2, 5, 36, [16, 13], 6.3]);
  assert.deepEqual([36, 37].map((length) => micro(28 + length * CHAR)), [254.8, 261.1]);
  assert.deepEqual([micro(778 + 16 * CHAR), micro(778 + 17 * CHAR), micro(794 + 13 * CHAR), micro(794 + 14 * CHAR)], [878.8, 885.1, 875.9, 882.2]);
  assert.deepEqual([5, 6].map((stale) => micro(0.6 + 0.4 * (stale - 1) + 0.8)), [3, 3.4]);
  assert.deepEqual([promptFits('x'.repeat(36)), promptFits('x'.repeat(37)), nameFits('x'.repeat(16), 8), nameFits('x'.repeat(17), 8), nameFits('x'.repeat(13), 24), nameFits('x'.repeat(14), 24),
    notesInTime(5), notesInTime(6)], [true, false, true, false, true, false, true, false]);
});

// The sweep of the count tests, the same in both suites: the lesson's first 0 to 15 prompts, with three more after its
// twelve; the lesson's prompt 5 of 1 to 40 letters; its prompt 11 an a and then each character from 30 to 128; twelve
// prompts of which the first 0 to 12 ask for a refund; the shop's prompts with the first 0 to 8 of those that keep
// their label turned into log-ins; the old teacher's name of 1 to 20 letters, and the new teacher's; and the lesson's
// prompt 12 made prompt 1 to 12.
const SWEEP_MORE = ['reset my password', 'add a second admin', 'rename the workspace'];
const sweepLetters = (count, from) => Array.from({ length: count }, (_, place) => String.fromCharCode(from + (place % 26))).join('');
const sweepInput = (base, change) => { const input = structuredClone(base); change(input); return input; };
const sweepTeachers = (input, first, second) => { input.runs = [[first, input.old], [first, input.old], [second, input.new], [second, input.new]]; };
const SWEEP = [];
for (let count = 0; count <= 15; count += 1) {
  SWEEP.push(['counts', `the lesson's first ${count} prompts`, sweepInput(data, (input) => { input.prompts = [...input.prompts, ...SWEEP_MORE].slice(0, count); })]);
}
for (let length = 1; length <= 40; length += 1) {
  SWEEP.push(['lengths', `prompt 5 of ${length} letters`, sweepInput(data, (input) => { input.prompts[4] = sweepLetters(length, 97); })]);
}
for (let code = 30; code <= 128; code += 1) {
  SWEEP.push(['characters', `prompt 11 an a and the character ${code}`, sweepInput(data, (input) => { input.prompts[10] = `a${String.fromCharCode(code)}`; })]);
}
for (let refunds = 0; refunds <= 12; refunds += 1) {
  SWEEP.push(['refunds', `twelve prompts, the first ${refunds} of them refunds`, sweepInput(data, (input) => { input.prompts = Array.from({ length: 12 }, (_, place) => (place < refunds ? `refund ${place + 1}` : `note ${place + 1}`)); })]);
}
for (let logins = 0; logins <= 8; logins += 1) {
  SWEEP.push(['logins', `the shop with ${logins} log-ins`, sweepInput(ALTERNATES[0], (input) => { [0, 1, 3, 4, 6, 7, 9, 11].slice(0, logins).forEach((place) => { input.prompts[place] = `log in ${place + 1}`; }); })]);
}
for (let length = 1; length <= 20; length += 1) {
  SWEEP.push(['old names', `the old teacher's name of ${length} letters`, sweepInput(data, (input) => sweepTeachers(input, sweepLetters(length, 65), 'teacher-v2'))]);
}
for (let length = 1; length <= 20; length += 1) {
  SWEEP.push(['new names', `the new teacher's name of ${length} letters`, sweepInput(data, (input) => sweepTeachers(input, 'teacher-v1', sweepLetters(length, 65)))]);
}
for (let place = 1; place <= 12; place += 1) {
  SWEEP.push(['repeats', `prompt 12 made prompt ${place}`, sweepInput(data, (input) => { input.prompts[11] = input.prompts[place - 1]; })]);
}
// The lesson's first 0 to 15 prompts, with three more after its twelve; its prompt 5 of 1 to 40 letters; its prompt 11 an
// a and then each character from 30 to 128; twelve prompts of which the first 0 to 12 ask for a refund; the shop's
// prompts with the first 0 to 8 of those that keep their label turned into log-ins; the old teacher's name of 1 to 20
// letters, and the new teacher's; and the lesson's prompt 12 made prompt 1 to 12: the model draws exactly those every
// condition holds of, worked out here, and refuses every other. Every caption is read at 60 characters a second at
// most, and the picture keeps every text on the canvas and apart where it rests.
test('the further inputs: every set of prompts the limits allow is drawn at a reading pace and fits the canvas, and every other is refused', () => {
  const KINDS_SWEPT = ['counts', 'lengths', 'characters', 'refunds', 'logins', 'old names', 'new names', 'repeats'];
  const swept = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  const allowed = Object.fromEntries(KINDS_SWEPT.map((kind) => [kind, 0]));
  let fastest = 0;
  let longest = 0;
  for (const [kind, what, input] of SWEEP) {
    swept[kind] += 1;
    if (!drawable(input)) {
      assert.throws(() => buildTrace(input), (error) => error instanceof RangeError && error.message.startsWith(PREFIX), `${what}: refused`);
      continue;
    }
    allowed[kind] += 1;
    const replay = replayOf(input, null, what);
    traceHolds(replay.trace, input, what);
    claimsHold(input, what);
    assert.deepEqual(replay.timeline.beats.map((beat) => beat.caption), captionsFor(input), what);
    for (const beat of replay.timeline.beats) fastest = Math.max(fastest, beat.caption.length / beat.duration);
    for (const line of linesUnder(workedOut(input))) longest = Math.max(longest, line.length);
    keepsApart(replay, what, [...stepEnds(replay), replay.timeline.duration]);
  }
  assert.deepEqual(swept, {"counts": 16, "lengths": 40, "characters": 99, "refunds": 13, "logins": 9, "old names": 20, "new names": 20, "repeats": 12});
  assert.deepEqual(allowed, {"counts": 1, "lengths": 36, "characters": 95, "refunds": 4, "logins": 2, "old names": 16, "new names": 13, "repeats": 1}, 'the counts allowed');
  assert.equal(longest, 93, 'the longest line under the table in the sweep');
  assert.ok(fastest <= 60, `the fastest caption is read at ${fastest.toFixed(2)} characters a second`);
});
