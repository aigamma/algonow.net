// The lesson animation must replay the real functions: its trace is compared
// with the fixture the Python suite derives from solution.py and the practice
// files, its timeline must be a reading pace, and its scenes must stay
// consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, model, asShipped, byTheRule, counting, serve, those, cuts, several, all, counted, ERROR, X_NOTE, BAND, STEPS, TEXT, W, H, DROP, CLOSE_IN }
  from '../scenarios/give-the-slot-back-when-a-call-fails/visuals/slotBackModel.js';
import { near as within, frame } from './helpers/lesson-motion.mjs';

const from = (relative) => new URL(`../scenarios/give-the-slot-back-when-a-call-fails/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(from('requests.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(from('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(from('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(from('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
// The same moment without its motion: every part that the scene shows, in its place. A check of where the parts of a
// step stand, made in the middle of the step, reads this picture; the motion has its own checks, at the end.
const still = (seconds) => ({ ...scene(seconds), motion: undefined });
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const REQUESTS = expected.requests, LIMIT = expected.limit;
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000 + 0.5) / 10000; };
}
// A context that writes down what is drawn: texts and filled boxes.
function recorder() {
  const calls = new Set();
  const written = [], rects = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects };
}
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// Places in the picture, worked out here. A band stands at 96 for what shipped and at 176 for the rule. The column
// of request number n begins at 190 + 66 n: its name 12 over the band, what became of it 4 under, and its slots as
// boxes of 12 by 12, 16 apart, from 12 under the band. A call that failed and gave its slot back has a mark of 12
// by 3 under its first box. The name of the band and the count of slots stand at the left, at 28.
const TOP = { shipped: 96, rule: 176 }, TITLE = { shipped: 'as shipped', rule: 'with the rule' };
const xOf = (place) => 190 + place * 66;
function wantedBand(name, now, version = expected.versions[name], requests = REQUESTS, limit = LIMIT) {
  const y = TOP[name], { done, live } = now[name], out = { texts: [], boxes: [], marks: [] };
  if (now.names > 0) {
    const taken = live >= 0 ? version.during[live] : (done > 0 ? version.taken[done - 1] : 0);
    out.texts.push([TITLE[name], 28, y + 4, INK], [`slots taken: ${taken}`, 28, y + 22, live < 0 && taken > 0 ? RED : DIM]);
  }
  requests.forEach((request, place) => {
    const x = xOf(place);
    if (now.names > 0) out.texts.push([request, x, y - 12, DIM]);
    if (place >= done && place !== live) return;
    const running = place === live, outcome = version.log[place][1];
    out.texts.push([running ? 'calling' : outcome, x, y + 4, running ? INK : (outcome === 'refused' ? RED : (outcome === 'failed' ? INK : DIM))]);
    const taken = running ? version.during[place] : version.taken[place];
    for (let slot = 0; slot < limit; slot += 1) out.boxes.push([x + slot * 16, y + 12, (running ? slot < taken - 1 : slot < taken) ? RED : (running && slot === taken - 1 ? INK : TRACK)]);
    if (!running && outcome === 'failed' && version.taken[place] === (place ? version.taken[place - 1] : 0)) out.marks.push([x, y + 28, GREEN]);
  });
  return out;
}
function bandOf(picture, name) {
  const y = TOP[name];
  return { texts: picture.written.filter((entry) => entry.y >= y - 12 && entry.y <= y + 22).map((entry) => [entry.text, entry.x, entry.y, entry.color]).sort(),
    boxes: picture.rects.filter((rect) => rect.w === 12 && rect.h === 12 && rect.y === y + 12).map((rect) => [rect.x, rect.y, rect.color]),
    marks: picture.rects.filter((rect) => rect.w === 12 && rect.h === 3 && rect.y === y + 28).map((rect) => [rect.x, rect.y, rect.color]) };
}
const sameBand = (picture, name, now, message) => { const wanted = wantedBand(name, now); wanted.texts.sort(); assert.deepEqual(bandOf(picture, name), wanted, message); };
const onLine = (picture, y) => picture.written.filter((entry) => entry.y === y).map((entry) => [entry.text, entry.x, entry.color]);
const stepsOf = (picture) => picture.written.filter((entry) => entry.y >= 258 && entry.y <= 326).map((entry) => [entry.text, entry.x, entry.y, entry.color]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const other = (changes) => { const given = { ...data, ...changes }; const traced = buildTrace(given); const line = buildTimeline(traced); return { given, traced, line, words: line.beats.map((beat) => beat.caption).join(' '), of: (seconds) => sceneAt(line, traced, given, seconds) }; };

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  const { shipped, rule } = trace.versions;
  assert.deepEqual([shipped.taken, shipped.during, rule.taken, rule.during, those(shipped.log, 'refused'), those(rule.log, 'failed'), those(shipped.log, 'failed'), trace.practice],
    [[0, 1, 1, 1, 2, 2, 3, 3, 3, 3], [1, 1, 2, 2, 2, 3, 3, null, null, null], Array(10).fill(0), Array(10).fill(1), ['r08', 'r09', 'r10'], ['r02', 'r05', 'r07'], ['r02', 'r05', 'r07'], { counts: { answered: 7, failed: 3, refused: 0 }, timeouts: 2, taken: 0, shipped: 0 }]);
  // The parts of the port, on seeded requests: what shipped and the rule against a plain count that has no errors
  // in it, and the practice count against a count of the names.
  const next = seeded(1341);
  for (let round = 0; round < 300; round += 1) {
    const names = Array.from({ length: Math.floor(next() * 30) }, (unused, place) => `q${place}`);
    const fails = {};
    for (const name of names) if (next() < 0.25) fails[name] = next() < 0.5 ? 'timeout' : 'reset';
    const limit = Math.floor(next() * 6), call = (request) => model(fails, request);
    let lost = 0;
    const log = [], taken = [], during = [];
    for (const name of names) {
      if (lost >= limit) { log.push([name, 'refused']); during.push(null); } else { during.push(lost + 1); if (fails[name]) { lost += 1; log.push([name, 'failed']); } else log.push([name, 'answered']); }
      taken.push(lost);
    }
    assert.deepEqual(serve(asShipped, names, call, limit), { log, during, taken }, `as shipped, round ${round}`);
    assert.deepEqual(serve(byTheRule, names, call, limit), { log: names.map((name) => [name, limit === 0 ? 'refused' : (fails[name] ? 'failed' : 'answered')]), during: names.map(() => (limit === 0 ? null : 1)), taken: names.map(() => 0) }, `the rule, round ${round}`);
    const traced = buildTrace({ limit, requests: names, fails });
    assert.deepEqual([traced.practice.timeouts, traced.practice.taken, traced.practice.counts.failed], [limit === 0 ? 0 : names.filter((name) => fails[name] === 'timeout').length, 0, limit === 0 ? 0 : names.filter((name) => fails[name]).length], `practice, round ${round}`);
  }
  const call = (request) => model(data.fails, request);
  const thrown = (run) => { try { run(); return 'nothing'; } catch (error) { return [error.name, error.message]; } };
  const store = { limit: 3, taken: 0, timeouts: 0 };
  assert.deepEqual([model(data.fails, 'r01'), thrown(() => model(data.fails, 'r02')), thrown(() => model(data.fails, 'r05')), thrown(() => asShipped(store, 'r02', call)), store.taken, thrown(() => byTheRule(store, 'r05', call)), store.taken,
    thrown(() => counting(store, 'r07', call)), thrown(() => counting(store, 'r05', call)), store, byTheRule({ limit: 1, taken: 1 }, 'r01', call), asShipped({ limit: 1, taken: 1 }, 'r01', call), byTheRule({ limit: 1, taken: 0 }, 'r01', call),
    thrown(() => serve(byTheRule, ['r01'], () => { throw new Error('another kind'); }, 3)), ERROR, several(1, 'slot', 'slots'), several(0, 'slot', 'slots'), all(['r08']), all(['r08', 'r09']), all(['r08', 'r09', 'r10']), cuts(trace),
    counted({ counts: { failed: 3 }, timeouts: 2 }), counted({ counts: { failed: 1 }, timeouts: 0 }), counted({ counts: { failed: 0 }, timeouts: 0 })],
    ['answer to r01', ['TimeoutError', 'r02: no answer in time'], ['ConnectionError', 'r05: the connection was closed'], ['TimeoutError', 'r02: no answer in time'], 1, ['ConnectionError', 'r05: the connection was closed'], 1,
      ['TimeoutError', 'r07: no answer in time'], ['ConnectionError', 'r05: the connection was closed'], { limit: 3, taken: 1, timeouts: 1 }, null, null, 'answer to r01', ['Error', 'another kind'],
      { timeout: 'TimeoutError', reset: 'ConnectionError' }, '1 slot', '0 slots', 'r08', 'r08 and r09', 'r08, r09, and r10', { first: 2, rest: 7 }, '2 of 3 failed calls ran out of time', '0 of 1 failed call ran out of time', 'no call failed, so no timeout is counted']);
  // Other inputs, on which the words fall another way.
  const none = other({ fails: {} }), one = other({ fails: { r04: 'reset' } }), single = other({ limit: 1 }), five = other({ limit: 5 }), every = other({ fails: Object.fromEntries(data.requests.map((request) => [request, 'timeout'])) });
  const last = other({ fails: { r08: 'timeout', r09: 'reset', r10: 'timeout' } }), zero = other({ limit: 0 }), pair = other({ limit: 2, fails: { r02: 'timeout', r03: 'reset', r09: 'timeout' } }), empty = other({ requests: [], fails: {} });
  const end = (some) => drawn(999, some.of);
  assert.deepEqual([none.words.includes('No call fails. As shipped, a request takes a slot before its call and gives it back on the line after the call. Every call here answers, so every slot comes back. No slot is lost, because no call fails. No request is refused here: no slot was lost.'),
    none.words.includes('given back in finally. Every slot comes back: 10 answered, 0 failed, 0 refused.'), none.words.includes('Practice variation: count the calls that run out of time, in an except block beside finally, and raise the error again. No call failed, so no timeout is counted.'),
    results(end(none)).map((entry) => entry.text), stepsOf(end(none)), bandOf(end(none), 'shipped').boxes.filter((box) => box[2] === RED).length, bandOf(end(none), 'rule').marks],
    [true, true, true, ['as shipped: 10 answered, 0 failed, 0 refused; 0 slots still taken, with no call running', 'with the rule: 10 answered, 0 failed, 0 refused; 0 slots still taken', 'practice: no call failed, so no timeout is counted; 0 slots still taken'], [], 0, []],
    'when no call fails the two versions do the same, and the words say so; there is no call to walk through');
  assert.deepEqual([one.words.includes('The call of r04 fails.'), one.words.includes('The call of r04 raises ConnectionError, so the line after it is never reached'), one.words.includes('After r10, 1 of the 3 slots is taken, and no call is running.'),
    one.words.includes('No request is refused here: 2 slots are still free. The next calls that fail take those as well.'), one.words.includes('The same 1 call fails, the caller still gets each error, and every slot comes back: 9 answered, 1 failed, 0 refused.'),
    one.words.includes('0 of 1 failed call ran out of time.'), results(end(one))[0].text, stepsOf(end(one)).slice(0, 3), bandOf(end(one), 'rule').marks, five.words.includes('After r10, 3 of the 5 slots are taken'), five.words.includes('2 slots are still free'), results(end(five))[0].text],
    [true, true, true, true, true, true, 'as shipped: 9 answered, 1 failed, 0 refused; 1 slot still taken, with no call running', [['r04 as shipped', 28, 258, INK], ['1  take a slot: 0 to 1', 28, 275, DIM], ['2  the call raises ConnectionError', 28, 292, DIM]],
      [[xOf(3), 204, GREEN]], true, true, 'as shipped: 7 answered, 3 failed, 0 refused; 3 slots still taken, with no call running'],
    'one call that fails costs one slot and no request; with five slots three are lost and nothing is refused yet');
  assert.deepEqual([single.words.includes('After r02, the one slot is taken, and no call is running.'), single.words.includes('The gateway refuses r03, r04, r05, r06, r07, r08, r09, and r10: the count says that it is full.'),
    single.words.includes('given back in finally. 3 calls fail, the caller still gets each error'), single.words.includes('The same'), results(end(single))[0].text, pair.words.includes('After r03, both slots are taken'), pair.traced.versions.shipped.taken,
    every.words.includes('After r03, all 3 slots are taken'), every.words.includes('given back in finally. 10 calls fail, the caller still gets each error, and every slot comes back: 0 answered, 10 failed, 0 refused.'), every.words.includes('10 of 10 failed calls ran out of time.'), results(end(every))[0].text],
    [true, true, true, false, 'as shipped: 1 answered, 1 failed, 8 refused; 1 slot still taken, with no call running', true, [0, 1, 2, 2, 2, 2, 2, 2, 2, 2], true, true, true, 'as shipped: 0 answered, 3 failed, 7 refused; 3 slots still taken, with no call running'],
    'when what shipped refuses a request whose call would have failed, the rule has more failed calls, and they are not called the same');
  assert.deepEqual([last.words.includes('After r10, all 3 slots are taken, and no call is running. No request is refused here, only because none comes after r10: the next one would be.'), cuts(last.traced),
    zero.words.includes('No request gets a slot here, so no call is made. No slot is lost, because no call fails. The gateway refuses r01, r02, r03, r04, r05, r06, r07, r08, r09, and r10, because the limit is 0.'), stepsOf(end(zero)), bandOf(end(zero), 'rule').boxes,
    results(end(zero))[1].text, empty.words.includes('0 requests come one after another. No call fails.'), bandOf(end(empty), 'shipped').texts, results(end(empty)).length, cuts(empty.traced)],
    [true, { first: 8, rest: 10 }, true, [], [], 'with the rule: 0 answered, 0 failed, 10 refused; 0 slots still taken', true, [['as shipped', 28, 100, INK], ['slots taken: 0', 28, 118, DIM]], 3, { first: 0, rest: 0 }],
    'a last slot that is lost by the last request, a limit of 0, and no request at all');
  for (const some of [none, one, single, five, every, last, zero, pair, empty]) {
    assert.ok(!/undefined|null|NaN/.test(some.words), some.words);
    for (let t = 0; t <= some.line.duration; t += 0.7) assert.ok(drawn(t, some.of).written.every((entry) => !/undefined|null|NaN|-1/.test(entry.text)));
  }
  assert.deepEqual(data, { limit: 3, requests: REQUESTS, fails: { r02: 'timeout', r05: 'reset', r07: 'timeout' } }, 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'first', 'rest', 'after', 'rule', 'order', 'practice']);
});

test('captions state the measured results, in the numbers the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["Orbit's gateway lets at most 3 calls to the model run at once, and counts the slots that are taken. 10 requests come one after another. The calls of r02, r05, and r07 fail.",
    'The call of r02 raises TimeoutError, so the line after it is never reached: the slot stays taken, with no call running.', 'Every call that fails costs one more slot. After r07, all 3 slots are taken, and no call is running.',
    'The gateway refuses r08, r09, and r10: the count says that it is full. It stays that way until the process is started again.', 'The same 3 calls fail, the caller still gets each error, and every slot comes back: 7 answered, 3 failed, 0 refused.',
    'As shipped the next line is skipped, and with it the slot. A finally block runs on the way out, whether the call returned or raised.', 'count the calls that run out of time, in an except block beside finally, and raise the error again. 2 of 3 failed calls ran out of time.']) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['3 slots, 10 requests one after another; the calls of r02, r05, r07 fail', 'as shipped\n  slots taken after each request: 0 1 1 1 2 2 3 3 3 3\n  answered 4, failed 3 (r02 r05 r07), refused 3 (r08 r09 r10)\n  slots taken at the end, with no call running: 3',
    'with the rule\n  slots taken after each request: 0 0 0 0 0 0 0 0 0 0\n  answered 7, failed 3 (r02 r05 r07), refused 0\n  slots taken at the end, with no call running: 0\nOK']) assert.ok(output.includes(printed), printed);
  assert.equal(practiceOutput, 'answered 7, failed 3, refused 0; 2 of the failed calls ran out of time\nslots taken at the end: 0\nOK\n');
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('as shipped a call that fails leaves its slot taken, and after the third the requests are refused', () => {
  const names = drawn(endOf('start'));
  sameBand(names, 'shipped', scene(endOf('start')), 'at first only the names stand');
  assert.deepEqual([bandOf(names, 'shipped').boxes, bandOf(names, 'shipped').texts.length, bandOf(drawn(0.2), 'shipped').texts], [[], 12, []]);
  // The first request: its slot is bright while the call runs, and free after it.
  const calling = beatOf('first').start + 0.4 + 0.5, answered = beatOf('first').start + 0.4 + 1.1;
  sameBand(drawn(calling), 'shipped', scene(calling), 'while the first call runs');
  assert.deepEqual([scene(calling).shipped, bandOf(drawn(calling), 'shipped').boxes, bandOf(drawn(calling), 'shipped').texts.filter((entry) => entry[1] === 28 || entry[0] === 'calling'), scene(answered).shipped, bandOf(drawn(answered), 'shipped').boxes],
    [{ done: 0, live: 0 }, [[190, 108, INK], [206, 108, TRACK], [222, 108, TRACK]], [['as shipped', 28, 100, INK], ['calling', 190, 100, INK], ['slots taken: 1', 28, 118, DIM]], { done: 1, live: -1 }, [[190, 108, TRACK], [206, 108, TRACK], [222, 108, TRACK]]]);
  // The second request: its call fails, and its slot stays red.
  const first = drawn(endOf('first'));
  sameBand(first, 'shipped', scene(endOf('first')));
  assert.deepEqual([scene(endOf('first')).shipped, bandOf(first, 'shipped').boxes.slice(3), bandOf(first, 'shipped').texts.filter((entry) => entry[1] === xOf(1) || entry[0].startsWith('slots')), bandOf(first, 'shipped').marks, results(first).length],
    [{ done: 2, live: -1 }, [[256, 108, RED], [272, 108, TRACK], [288, 108, TRACK]], [['failed', 256, 100, INK], ['r02', 256, 84, DIM], ['slots taken: 1', 28, 118, RED]], [], 0], 'after the call of r02 one slot is taken with no call running');
  const third = beatOf('rest').start + 0.4 + 0.2;
  assert.deepEqual([scene(third).shipped, bandOf(drawn(third, still), 'shipped').boxes.slice(6)], [{ done: 2, live: 2 }, [[322, 108, RED], [338, 108, INK], [354, 108, TRACK]]], 'the next call runs in the second slot: the first is still lost');
  const rest = drawn(endOf('rest'));
  sameBand(rest, 'shipped', scene(endOf('rest')));
  assert.deepEqual([scene(endOf('rest')).shipped, bandOf(rest, 'shipped').boxes.slice(-3), bandOf(rest, 'shipped').boxes.filter((box) => box[2] === RED).length, bandOf(rest, 'shipped').texts.filter((entry) => entry[0].startsWith('slots'))],
    [{ done: 7, live: -1 }, [[586, 108, RED], [602, 108, RED], [618, 108, RED]], 1 + 1 + 1 + 2 + 2 + 3, [['slots taken: 3', 28, 118, RED]]], 'after r07 all three slots are lost');
  const after = drawn(endOf('after'));
  sameBand(after, 'shipped', scene(endOf('after')));
  assert.deepEqual([scene(endOf('after')).shipped, bandOf(after, 'shipped').texts.filter((entry) => entry[0] === 'refused'), bandOf(after, 'shipped').boxes.slice(-3), results(after).map((entry) => [entry.text, entry.color]), results(drawn(beatOf('after').start + 2.6)).length,
    bandOf(after, 'rule').boxes],
    [{ done: 10, live: -1 }, [['refused', 652, 100, RED], ['refused', 718, 100, RED], ['refused', 784, 100, RED]], [[784, 108, RED], [800, 108, RED], [816, 108, RED]],
      [['as shipped: 4 answered, 3 failed, 3 refused; 3 slots still taken, with no call running', RED]], 0, []], 'the last three requests are refused, and no call of theirs is shown');
  assert.deepEqual([BAND, 190 + 9 * 66 + 2 * 16 + 12 < W, 28 + 14 * 6.3 * 1.1 < 190, 8 * 6.3 * 1.1 < 66, TOP.shipped + 28 + 3 < TOP.rule - 12 - 12], [{ left: 190, pitch: 66, shipped: 96, rule: 176, box: 12, gap: 16 }, true, true, true, true]);
});

test('with the rule every slot is free again after every request, and the calls that failed are marked', () => {
  const some = beatOf('rule').start + 0.4 + 0.3 + 0.1;
  sameBand(drawn(some, still), 'rule', scene(some), 'the second request under the rule, while its call runs');
  assert.deepEqual([scene(some).rule, bandOf(drawn(some, still), 'rule').boxes, bandOf(drawn(some, still), 'rule').marks], [{ done: 1, live: 1 }, [[190, 188, TRACK], [206, 188, TRACK], [222, 188, TRACK], [256, 188, INK], [272, 188, TRACK], [288, 188, TRACK]], []]);
  const done = beatOf('rule').start + 0.4 + 0.3 + 0.25;
  assert.deepEqual([scene(done).rule, bandOf(drawn(done, still), 'rule').boxes.slice(3), bandOf(drawn(done, still), 'rule').marks, bandOf(drawn(done, still), 'rule').texts.filter((entry) => entry[1] === xOf(1) || entry[0].startsWith('slots'))],
    [{ done: 2, live: -1 }, [[256, 188, TRACK], [272, 188, TRACK], [288, 188, TRACK]], [[256, 204, GREEN]], [['failed', 256, 180, INK], ['r02', 256, 164, DIM], ['slots taken: 0', 28, 198, DIM]]], 'the call of r02 fails here too, and its slot is free again');
  const rule = drawn(endOf('rule'));
  sameBand(rule, 'rule', scene(endOf('rule')));
  sameBand(rule, 'shipped', scene(endOf('rule')), 'the band of what shipped stays as it was');
  assert.deepEqual([scene(endOf('rule')).rule, bandOf(rule, 'rule').boxes.length, bandOf(rule, 'rule').boxes.filter((box) => box[2] !== TRACK), bandOf(rule, 'rule').marks, bandOf(rule, 'rule').texts.filter((entry) => entry[0] === 'refused'), bandOf(rule, 'shipped').marks,
    results(rule).map((entry) => [entry.text, entry.color])[1], results(drawn(beatOf('rule').start + 3.6)).length],
    [{ done: 10, live: -1 }, 30, [], [[256, 204, GREEN], [454, 204, GREEN], [586, 204, GREEN]], [], [], ['with the rule: 7 answered, 3 failed, 0 refused; 0 slots still taken', GREEN], 1],
    'thirty free boxes, a mark under r02, r05, and r07, and no request refused');
});

test('four lines for each version walk through the call that fails, and the practice variation follows', () => {
  assert.deepEqual(stepsOf(drawn(endOf('rule'))), []);
  const two = beatOf('order').start + 0.4 + 0.9;
  assert.deepEqual([scene(two).steps, stepsOf(drawn(two, still))], [2, [['r02 as shipped', 28, 258, INK], ['1  take a slot: 0 to 1', 28, 275, DIM], ['2  the call raises TimeoutError', 28, 292, DIM], ['r02 with the rule', 470, 258, INK], ['1  take a slot: 0 to 1', 470, 275, DIM], ['2  try: the call raises TimeoutError', 470, 292, DIM]]],
    'the lines come one after another, the same step of both versions together');
  assert.deepEqual([stepsOf(drawn(endOf('order'))).slice(3, 5), stepsOf(drawn(endOf('order'))).slice(8), stepsOf(drawn(endOf('order'))).length, onLine(drawn(endOf('order')), 364), onLine(drawn(endOf('practice')), 364),
    results(drawn(endOf('practice'))).map((entry) => [entry.text, entry.color])[2], results(drawn(beatOf('practice').start + 2.4)).length, STEPS, TEXT],
    [[['3  the line that gives the slot back is skipped', 28, 309, RED], ['4  the error goes on; the slot stays taken', 28, 326, DIM]], [['3  finally: give the slot back, 1 to 0', 470, 309, GREEN], ['4  the error goes on to the caller', 470, 326, DIM]], 10, [],
      [['practice: count the calls that run out of time, in except beside finally, and raise the error again', 28, AMBER]], ['practice: 2 of 3 failed calls ran out of time; 0 slots still taken', AMBER], 2, { top: 258, row: 17, shipped: 28, rule: 470 }, { call: 364 }],
    'the two versions part at the third line: skipped as shipped, and run by finally with the rule');
  assert.ok(28 + 47 * 6.3 * 1.1 < 470 && 470 + 39 * 6.3 * 1.1 < W && 326 + 20 < 364);
});

test('the steps come in order: the names, what shipped request by request, the rule, the call that fails, and the practice variation', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    for (const name of ['shipped', 'rule']) {
      const { done, live } = now[name];
      assert.ok(Number.isInteger(done) && done >= 0 && done <= 10 && (live === -1 || live === done), where);
      if (live >= 0) assert.ok(expected.versions[name].during[live] !== null, `${where}: a request that is refused has no call`);
      if (done > 0 || live >= 0) assert.equal(now.names, 1, where);
    }
    if (now.rule.done > 0 || now.rule.live >= 0) assert.deepEqual([now.shipped, now.shippedLine], [{ done: 10, live: -1 }, 1], where);
    if (now.shippedLine > 0) assert.deepEqual(now.shipped, { done: 10, live: -1 }, where);
    if (now.ruleLine > 0) assert.deepEqual(now.rule, { done: 10, live: -1 }, where);
    if (now.steps > 0) assert.equal(now.ruleLine, 1, where);
    if (now.practice > 0) assert.equal(now.steps, 4, where);
    if (now.practiceLine > 0) assert.equal(now.practice, 1, where);
    assert.ok(Number.isInteger(now.steps) && now.steps >= 0 && now.steps <= 4, where);
  }
  // At every moment the picture agrees with itself: both bands show what the fixture of the Python run says for
  // the requests that the scene has reached, and each line of text stands with its step.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t, still);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    for (const name of ['shipped', 'rule']) sameBand(picture, name, now, where);
    assert.deepEqual([stepsOf(picture).length, onLine(picture, 364).length, results(picture).length],
      [now.steps > 0 ? 2 * (now.steps + 1) : 0, now.practice > 0 ? 1 : 0, (now.shippedLine > 0 ? 1 : 0) + (now.ruleLine > 0 ? 1 : 0) + (now.practiceLine > 0 ? 1 : 0)], where);
  }
});

test('the final scene holds both bands, the eight lines, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  const fields = (now) => [now.names, now.shipped.done, now.shippedLine, now.rule.done, now.ruleLine, now.steps, now.practice, now.practiceLine];
  assert.deepEqual([fields(end), end.shipped.live, end.rule.live], [[1, 10, 1, 10, 1, 4, 1, 1], -1, -1]);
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
  for (const text of ['3 slots, 10 requests one after another: what does a call that fails cost?', 'a column for each request: what became of it, and the slots that are taken after it', 'as shipped: 4 answered, 3 failed, 3 refused; 3 slots still taken, with no call running',
    'with the rule: 7 answered, 3 failed, 0 refused; 0 slots still taken', 'practice: 2 of 3 failed calls ran out of time; 0 slots still taken', 'a free slot', 'the slot of a running call', 'a lost slot, a refused request', 'given back in finally', 'practice']) assert.ok(said.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 430).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[29, 442, 10, 10, TRACK], [139, 442, 10, 10, INK], [356, 442, 10, 10, RED], [604, 446, 12, 3, GREEN], [778, 444, 18, 6, AMBER]],
      [['a free slot', 46, DIM], ['the slot of a running call', 156, DIM], ['a lost slot, a refused request', 373, DIM], ['given back in finally', 623, DIM], ['practice', 803, DIM]]], 'the key');
  assert.deepEqual([last.written.filter((entry) => entry.y < 60).map((entry) => [entry.x, entry.y, entry.color]), last.written.every((entry) => entry.alpha === 1), 803 + 8 * 6.3 * 1.1 < W, 623 + 21 * 6.3 * 1.1 < 778, 373 + 30 * 6.3 * 1.1 < 604, 156 + 26 * 6.3 * 1.1 < 356, 46 + 11 * 6.3 * 1.1 < 139],
    [[[28, 30, INK], [28, 50, DIM]], true, true, true, true, true, true]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ---------------------------------------------------------------- motion

const when = (kind, seconds) => beatOf(kind).start + seconds;
const drawnAt = (seconds, of = scene) => frame(W, H, of, drawScene, seconds);
const restingAt = (seconds, of = scene) => frame(W, H, (moment) => ({ ...of(moment), motion: undefined }), drawScene, seconds);
// Every 0.02 s of a step, and its very last moment.
const framesOf = (beat, of = scene) => {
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
// One part through the frames of a step: when it is drawn, and where.
const track = (frames, pick) => frames.map(([t, picture]) => [t, pick(picture)]).filter(([, item]) => item);
// A part that drops (or, with `below`, rises) DROP px into its place and settles there within `soon` seconds of coming in, fading in as it comes; gives when it was first drawn.
const settlesOn = (items, rest, what, below = false, soon = 0.5) => {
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
const textOf = (text, x, y, below) => (picture) => picture.texts.find((item) => item.alpha > 0 && item.text === text && within(item.x, x, 1e-6) && (below ? item.y >= y && item.y <= y + DROP : item.y <= y && item.y >= y - DROP));
// The word of a column, whatever it says ('calling', and then what became of the request), the first slot of the
// column, and the mark under it, each anywhere from DROP px under its place.
const wordAt = (place, top) => (picture) => picture.texts.find((item) => item.alpha > 0 && within(item.x, xOf(place), 1e-6) && item.y >= top + 4 && item.y <= top + 4 + DROP);
const slotAt = (place, top, slot = 0) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.w === 12 && rect.h === 12 && within(rect.x, xOf(place) + slot * 16) && rect.y >= top + 12 && rect.y <= top + 12 + DROP);
const markOf = (place, top) => (picture) => picture.rects.find((rect) => rect.alpha > 0 && rect.h === 3 && within(rect.x, xOf(place)) && rect.y >= top + 28 && rect.y <= top + 28 + DROP);
// A ring that closes in on a box from CLOSE_IN px out, in its colour, and fades once it has closed; gives when it was first drawn.
const closesOn = (frames, color, box, what) => {
  const own = (picture) => picture.paths.find((item) => item.kind === 'stroke' && item.color === color && item.alpha > 0 && within((item.box[0] + item.box[2]) / 2, box[0] + box[2] / 2, 1e-6)
    && within((item.box[1] + item.box[3]) / 2, box[1] + box[3] / 2, 1e-6) && within(item.box[3] - item.box[1] - (item.box[2] - item.box[0]), box[3] - box[2], 1e-6));
  const items = frames.map(([t, picture]) => [t, own(picture)]).filter(([, item]) => item);
  const widths = items.map(([, item]) => item.box[2] - item.box[0]);
  assert.ok(widths.length > 0, `${what} is ringed`);
  oneWay(widths.map((w) => -w), `the ring on ${what}`);
  assert.ok(howMany(widths) >= 5 && within(widths[0], box[2] + 2 * CLOSE_IN, 0.6) && within(widths.at(-1), box[2], 1e-6), `the ring on ${what} is seen closing in`);
  assert.ok(items.find(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6))[0] - items[0][0] <= 0.35, `the ring on ${what} has closed within 0.35 seconds of coming in`);
  const alphas = items.filter(([, item]) => within(item.box[2] - item.box[0], box[2], 1e-6)).map(([, item]) => item.alpha);
  oneWay(alphas.map((alpha) => -alpha), `the ring on ${what}, fading`);
  assert.ok(alphas[0] === 1 && alphas.at(-1) < 0.1, `the ring on ${what} fades once it has closed`);
  return items[0][0];
};
// The rings drawn in a step, each once, by colour and centre: a centre within half a pixel of one already found is the
// same ring, whatever the rounding of its sides.
const ringsOf = (frames) => {
  const seen = [];
  for (const [, picture] of frames) {
    for (const item of picture.paths) {
      if (item.kind !== 'stroke' || item.alpha <= 0) continue;
      const x = (item.box[0] + item.box[2]) / 2, y = (item.box[1] + item.box[3]) / 2;
      if (!seen.some((one) => one.color === item.color && Math.abs(one.x - x) < 0.5 && Math.abs(one.y - y) < 0.5)) seen.push({ color: item.color, x, y });
    }
  }
  return seen;
};
// Worked out here, where the canvas cannot measure and a sign is 6.3 px wide: the box of a part of a line of text,
// `pad` px out; of a slot, 3 px out; and of the first slot of a column with the mark under it.
const partBox = (x, y, before, text, pad) => [x + before.length * 6.3 - pad, y - 11, text.length * 6.3 + 2 * pad, 15];
const slotBox = (place, top, slot) => [xOf(place) + slot * 16 - 3, top + 9, 18, 18];
const markBox = (place, top) => [xOf(place) - 3, top + 9, 18, 25];
// In every frame, the columns of a band before `place` stand where they rest.
const standing = (frames, top, before) => frames.every(([, picture]) => picture.rects.filter((rect) => rect.w === 12 && rect.h === 12 && rect.x < xOf(before) && rect.y > top && rect.y < top + 40).every((rect) => within(rect.y, top + 12)));

test('in motion the names drop into their places as they fade in; then a white ring closes on the count of slots of each band, and a red ring on the name of each request whose call fails, in turn', () => {
  const frames = framesOf(beatOf('start'));
  const came = [];
  for (const name of ['shipped', 'rule']) {
    const top = TOP[name];
    came.push(settlesOn(track(frames, textOf(TITLE[name], 28, top + 4)), top + 4, `the name ${TITLE[name]}`, false, 0.7));
    came.push(settlesOn(track(frames, textOf('slots taken: 0', 28, top + 22)), top + 22, `the count of ${TITLE[name]}`, false, 0.7));
    REQUESTS.forEach((request, place) => came.push(settlesOn(track(frames, textOf(request, xOf(place), top - 12)), top - 12, `the name ${request} in ${TITLE[name]}`, false, 0.7)));
  }
  assert.ok(came.every((t) => within(t, came[0])) && within(came[0], when('start', 0.3), 0.03), 'every name together, as the step begins to fill');
  const counts = ['shipped', 'rule'].map((name) => closesOn(frames, INK, partBox(28, TOP[name] + 22, '', 'slots taken: 0', 2), `the count of ${TITLE[name]}`));
  assert.ok(within(counts[0], counts[1]) && counts[0] > came[0] + 0.6, 'both counts together, once the names stand');
  const failing = ['r02', 'r05', 'r07'].map((request) => closesOn(frames, RED, partBox(xOf(REQUESTS.indexOf(request)), TOP.shipped - 12, '', request, 2), `the name ${request}`));
  oneWay(failing, 'the failing requests, from the left');
  assert.ok(howMany(failing) === 3 && failing[0] > counts[0] + 0.4 && within(failing[1] - failing[0], 0.3, 0.03), 'then the failing requests, one after another');
  assert.equal(ringsOf(frames).length, 5, 'five rings in this step');
});

test('in motion the column of each of the first two requests rises into its place as it fades in, its word and its slots together, as its call starts; when the call of r02 raises, a red ring closes on the slot that it leaves taken', () => {
  const frames = framesOf(beatOf('first'));
  const top = TOP.shipped;
  const came = [0, 1].map((place) => {
    const own = settlesOn(track(frames, wordAt(place, top)), top + 4, `the word of ${REQUESTS[place]}`, true, 0.3);
    assert.ok(within(settlesOn(track(frames, slotAt(place, top)), top + 12, `the first slot of ${REQUESTS[place]}`, true, 0.3), own), 'its slots with it');
    return own;
  });
  assert.ok(within(came[0], when('first', 0.4), 0.03) && within(came[1] - came[0], 1.4, 0.03), 'one request, and the next 1.4 seconds later');
  const lost = closesOn(frames, RED, slotBox(1, top, 0), 'the slot that r02 leaves taken');
  assert.ok(lost - came[1] > 0.84 && lost - came[1] < 0.95, 'as the call of r02 ends');
  assert.equal(ringsOf(frames).length, 1, 'one ring in this step');
});

test('in motion the columns of r03 to r07 rise in one after another, and as the calls of r05 and r07 raise, a red ring closes on each slot that they leave taken, while the first columns stand still', () => {
  const frames = framesOf(beatOf('rest'));
  const top = TOP.shipped;
  const came = [2, 3, 4, 5, 6].map((place) => {
    const own = settlesOn(track(frames, wordAt(place, top)), top + 4, `the word of ${REQUESTS[place]}`, true, 0.3);
    assert.ok(within(settlesOn(track(frames, slotAt(place, top)), top + 12, `the first slot of ${REQUESTS[place]}`, true, 0.3), own), 'its slots with it');
    return own;
  });
  assert.ok(came.every((own, k) => within(own, when('rest', 0.4 + 0.6 * k), 0.03)), 'one column every 0.6 seconds');
  for (const [place, slot] of [[4, 1], [6, 2]]) {
    const ring = closesOn(frames, RED, slotBox(place, top, slot), `the slot that ${REQUESTS[place]} leaves taken`);
    assert.ok(ring - came[place - 2] > 0.36 && ring - came[place - 2] < 0.45, `as the call of ${REQUESTS[place]} ends`);
  }
  assert.ok(standing(frames, top, 2), 'the first two columns stand still');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('in motion the columns of the refused requests rise in one after another, and a red ring closes on each word refused once its column stands; then the line as shipped rises in, and a red ring closes on the slots that it says are still taken', () => {
  const frames = framesOf(beatOf('after'));
  const top = TOP.shipped;
  const came = [7, 8, 9].map((place) => {
    const own = settlesOn(track(frames, wordAt(place, top)), top + 4, `the word of ${REQUESTS[place]}`, true, 0.3);
    assert.equal(track(frames, wordAt(place, top))[0][1].text, 'refused', `${REQUESTS[place]} is refused`);
    assert.ok(within(settlesOn(track(frames, slotAt(place, top)), top + 12, `the first slot of ${REQUESTS[place]}`, true, 0.3), own), 'its slots with it');
    const ring = closesOn(frames, RED, partBox(xOf(place), top + 4, '', 'refused', 2), `the word of ${REQUESTS[place]}`);
    assert.ok(ring - own > 0.25 && ring - own < 0.35, `${REQUESTS[place]} is ringed once its column stands`);
    return own;
  });
  assert.ok(came.every((own, k) => within(own, when('after', 0.4 + 0.6 * (k + 0.6)), 0.03)), 'each at 0.6 of its time');
  const text = 'as shipped: 4 answered, 3 failed, 3 refused; 3 slots still taken, with no call running';
  const line = settlesOn(track(frames, textOf(text, 28, 386, true)), 386, 'the line as shipped', true, 0.6);
  const said = closesOn(frames, RED, partBox(28, 386, 'as shipped: 4 answered, 3 failed, 3 refused; ', '3 slots still taken, with no call running', 2), 'what the line says is still taken');
  assert.ok(line > came[2] + 0.3 && said > line + 0.5, 'the columns, the line, and then its ring');
  assert.ok(standing(frames, top, 7), 'the earlier columns stand still');
  assert.equal(ringsOf(frames).length, 4, 'four rings in this step');
});

test('in motion each column of the rule rises in as its call starts; the mark of each failed call grows from its left as the call ends, and a green ring closes on its slot and its mark; then a green ring closes on the count of the band, and the line of the rule rises in', () => {
  const frames = framesOf(beatOf('rule'));
  const top = TOP.rule;
  const came = REQUESTS.map((request, place) => {
    const own = settlesOn(track(frames, wordAt(place, top)), top + 4, `the word of ${request} with the rule`, true, 0.3);
    assert.ok(within(settlesOn(track(frames, slotAt(place, top)), top + 12, `the first slot of ${request} with the rule`, true, 0.3), own), 'its slots with it');
    return own;
  });
  assert.ok(came.every((own, place) => within(own, when('rule', 0.4 + 0.3 * place), 0.03)), 'one column every 0.3 seconds');
  for (const request of ['r02', 'r05', 'r07']) {
    const place = REQUESTS.indexOf(request);
    const items = track(frames, markOf(place, top)), widths = items.map(([, rect]) => rect.w);
    oneWay(widths, `the mark of ${request}, growing`);
    assert.ok(howMany(widths) >= 5 && widths[0] < 3 && within(widths.at(-1), 12) && items.every(([, rect]) => within(rect.x, xOf(place))), `the mark of ${request} grows from its left`);
    smooth(widths, `the mark of ${request}`);
    const ring = closesOn(frames, GREEN, markBox(place, top), `the slot and the mark of ${request}`);
    assert.ok(within(items[0][0], came[place] + 0.18, 0.03) && ring - items[0][0] > 0.03 && ring - items[0][0] < 0.08, `as the call of ${request} ends`);
  }
  const count = closesOn(frames, GREEN, partBox(28, top + 22, '', 'slots taken: 0', 2), 'the count of the rule');
  const line = settlesOn(track(frames, textOf('with the rule: 7 answered, 3 failed, 0 refused; 0 slots still taken', 28, 404, true)), 404, 'the line of the rule', true, 0.6);
  assert.ok(count > came[9] + 0.3 && line > count, 'the count once every call has ended, and then the line');
  assert.ok(standing(frames, TOP.shipped, 10), 'the band of what shipped stands still');
  assert.equal(ringsOf(frames).length, 4, 'four rings in this step');
});

test('in motion each line of the walk rises into its place as it fades in, the same step of both versions together and the name of the call with the first; then a red ring closes on the third line as shipped and a green ring on the third line with the rule, and white rings on where the error goes', () => {
  const frames = framesOf(beatOf('order'));
  const lines = { shipped: ['r02 as shipped', '1  take a slot: 0 to 1', '2  the call raises TimeoutError', '3  the line that gives the slot back is skipped', '4  the error goes on; the slot stays taken'],
    rule: ['r02 with the rule', '1  take a slot: 0 to 1', '2  try: the call raises TimeoutError', '3  finally: give the slot back, 1 to 0', '4  the error goes on to the caller'] };
  const came = { shipped: [], rule: [] };
  for (const name of ['shipped', 'rule']) {
    lines[name].forEach((text, row) => came[name].push(settlesOn(track(frames, textOf(text, STEPS[name], 258 + row * 17, true)), 258 + row * 17, `line ${row} ${TITLE[name]}`, true, 0.4)));
  }
  assert.deepEqual(came.shipped.map((t, row) => within(t, came.rule[row])), [true, true, true, true, true], 'both versions together');
  assert.ok(within(came.shipped[0], came.shipped[1]) && [1, 2, 3, 4].every((row) => within(came.shipped[row], when('order', 0.4 + 0.6 * (row - 1)), 0.03)), 'the name with the first step, and a step every 0.6 seconds');
  const skipped = closesOn(frames, RED, partBox(28, 309, '3  ', 'the line that gives the slot back is skipped', 2), 'the third line as shipped');
  const given = closesOn(frames, GREEN, partBox(470, 309, '3  ', 'finally: give the slot back, 1 to 0', 2), 'the third line with the rule');
  const goes = ['shipped', 'rule'].map((name) => closesOn(frames, INK, partBox(STEPS[name], 326, '4  ', 'the error goes on', 2), `where the error goes ${TITLE[name]}`));
  assert.ok(within(skipped, given) && skipped > came.shipped[3] + 0.35 && within(goes[0], goes[1]) && goes[0] > came.shipped[4] + 0.35 && goes[0] > skipped + 0.8, 'the third lines once they stand, and then where the error goes');
  assert.equal(ringsOf(frames).length, 4, 'four rings in this step');
});

test('in motion the line of the practice rises in, and an amber ring closes on where the count goes; then the line of what it counts rises in, and an amber ring closes on what it counts', () => {
  const frames = framesOf(beatOf('practice'));
  const call = settlesOn(track(frames, textOf('practice: count the calls that run out of time, in except beside finally, and raise the error again', 28, 364, true)), 364, 'the line of the practice', true, 0.6);
  const where = closesOn(frames, AMBER, partBox(28, 364, 'practice: count the calls that run out of time, ', 'in except beside finally', 2), 'where the count goes');
  const line = settlesOn(track(frames, textOf('practice: 2 of 3 failed calls ran out of time; 0 slots still taken', 28, 422, true)), 422, 'the line of what it counts', true, 0.6);
  const what = closesOn(frames, AMBER, partBox(28, 422, 'practice: ', '2 of 3 failed calls ran out of time', 2), 'what it counts');
  assert.ok(where > call + 0.5 && line > where && what > line + 0.5, 'the line, where the count goes, the line of what it counts, and then what it counts');
  assert.equal(ringsOf(frames).length, 2, 'two rings in this step');
});

test('every step ends on the picture at rest: no ring is left, every part is either not there yet or in place, and the frame is the one drawn without motion', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  for (const beat of timeline.beats) {
    const end = beat.start + beat.duration - 1e-6;
    const { motion } = scene(end);
    assert.deepEqual(motion.rings, [], `${beat.kind}: no ring`);
    const values = [...motion.cols.shipped, ...motion.cols.rule, ...motion.marks.shipped, ...motion.marks.rule, ...motion.steps, ...Object.values(motion.texts)];
    assert.ok(values.length === 10 * 4 + 4 + 5 && values.every((value) => value === 0 || value === 1), `${beat.kind}: every part is either not there yet or in place`);
    assert.equal(picture(drawnAt(end)), picture(restingAt(end)), `${beat.kind}: the moving picture ends on the picture at rest`);
  }
});

test('for other requests too every step ends on the picture at rest; one call that fails leaves one ringed slot, one slot refuses eight requests, each ringed, and with no slot at all nothing is lost and there is no walk', () => {
  const picture = (out) => JSON.stringify([out.rects, out.strokes, out.texts, out.paths]);
  const none = other({ fails: {} }), one = other({ fails: { r04: 'reset' } }), single = other({ limit: 1 }), zero = other({ limit: 0 }), empty = other({ requests: [], fails: {} });
  for (const some of [none, one, single, zero, empty]) {
    for (const beat of some.line.beats) {
      const end = beat.start + beat.duration - 1e-6;
      assert.deepEqual(some.of(end).motion.rings, [], `${beat.kind}: no ring`);
      assert.equal(picture(drawnAt(end, some.of)), picture(restingAt(end, some.of)), `${beat.kind}: the picture at rest`);
    }
  }
  const framesIn = (some, kind) => framesOf(some.line.beats.find((beat) => beat.kind === kind), some.of);
  const first = framesIn(one, 'first');
  closesOn(first, RED, slotBox(3, TOP.shipped, 0), 'the slot that r04 leaves taken');
  assert.equal(ringsOf(first).length, 1);
  closesOn(framesIn(one, 'after'), RED, partBox(28, 386, 'as shipped: 9 answered, 1 failed, 0 refused; ', '1 slot still taken, with no call running', 2), 'the one slot still taken');
  const after = framesIn(single, 'after');
  REQUESTS.slice(2).forEach((request, k) => closesOn(after, RED, partBox(xOf(k + 2), TOP.shipped + 4, '', 'refused', 2), `the word of ${request}`));
  assert.equal(ringsOf(after).length, 8 + 1, 'eight refused requests, and the line');
  const nothing = framesIn(zero, 'first');
  for (const place of [0, 1]) closesOn(nothing, RED, partBox(xOf(place), TOP.shipped + 4, '', 'refused', 2), `the word of ${REQUESTS[place]}`);
  assert.deepEqual([ringsOf(nothing).length, ringsOf(framesIn(zero, 'order')).length, ringsOf(framesIn(none, 'after')).length, ringsOf(framesIn(none, 'start')).length], [2, 0, 0, 2],
    'no slot: only the refused words, and no walk; no call that fails: nothing still taken, and no name ringed red');
});
