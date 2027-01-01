// The lesson animation must replay the real labels: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, labelOf, labelOfBeginning, asShipped, held, softLabel, topLabel, focusOf, two, three, listOf, quoted, CERTAIN,
  X_NOTE, TOKEN_TOP, TOKEN_GAP, X_LOG, X_BAR, BAR_WIDE, X_FORM, BAR, X_LABEL, X_LABEL_BAR, LABEL_WIDE, SHIPPED_TOP, RULE_TOP, LABEL_GAP,
  TABLE_TOP, TABLE_ROW, X_T_SHIPPED, X_T_SHIPPED_P, X_T_RULE, X_T_RULE_P, X_T_SHARE, PRACTICE_Y, W, H, CHAR, widthOf } from '../scenarios/turn-top-log-probabilities-into-soft-labels/visuals/softLabelsModel.js';
import { DROP, CLOSE_IN, ease } from '../src/viz/lessonMotion.js';

const at = (relative) => new URL(`../scenarios/turn-top-log-probabilities-into-soft-labels/python/fixtures/${relative}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(at('answers.json'), 'utf8'));
const expected = JSON.parse(fs.readFileSync(at('expected-trace.json'), 'utf8'));
const output = fs.readFileSync(at('expected-output.txt'), 'utf8');
const practiceOutput = fs.readFileSync(at('expected-practice-output.txt'), 'utf8');
const trace = buildTrace(data);
const timeline = buildTimeline(trace);
const kinds = timeline.beats.map((beat) => beat.kind);
const scene = (seconds) => sceneAt(timeline, trace, data, seconds);
const beatOf = (kind) => timeline.beats.find((beat) => beat.kind === kind);
const endOf = (kind) => beatOf(kind).start + beatOf(kind).duration - 0.01;
const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const LABELS = data.labels;
const near = (first, second, by = 1e-9) => Math.abs(first - second) < by;
const fine = (value) => Math.round(value * 1000) / 1000;
// The soft label another way: a probability is e to the power of its log, a token is compared after its spaces are cut
// off at each end and its case is folded for the locale, and the sums are made in one pass over the tokens for each label.
function softAnother(top, labels, least) {
  const chances = top.map(([token, logprob]) => [token.trimStart().trimEnd().toLocaleLowerCase('en'), Math.E ** logprob]);
  const seen = chances.reduce((sum, [, chance]) => sum + chance, 0);
  const byLabel = labels.map((label) => chances.filter(([name]) => name === label).reduce((sum, [, chance]) => sum + chance, 0));
  const total = byLabel.reduce((sum, value) => sum + value, 0);
  if (seen === 0) return [null, 0];
  if (total === 0 || total / seen < least) return [null, total / seen];
  return [byLabel.map((value) => value / total), total / seen];
}
const FORMS = [' billing', 'billing', 'Billing', ' Billing', ' access', 'access', 'Access', ' bug', 'bug', 'Bug', 'BUG', 'I', ' Sorry', 'The', ' account', 'bug.', ' refund'];
function seeded(seed) {
  let state = seed;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return (Math.floor(state / 65536) % 10000) / 10000; };
  const top = () => {
    const count = 1 + Math.floor(next() * 6);
    const tokens = [];
    while (tokens.length < count) { const token = FORMS[Math.floor(next() * FORMS.length)]; if (!tokens.includes(token)) tokens.push(token); }
    const weights = tokens.map(() => next() + 0.01);
    const whole = 0.5 + next() * 0.5;
    const sum = weights.reduce((total, weight) => total + weight, 0);
    const chances = weights.map((weight) => whole * weight / sum).sort((first, second) => second - first);
    return tokens.map((token, place) => [token, Math.log(chances[place])]);
  };
  return { next, top };
}
// A context that writes down what is drawn: texts with their font, filled bars, outlined boxes, and rings around boxes,
// with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const boxes = [];
  const strokes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign, font: state.font });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      if (name === 'rect') strokes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, alpha: state.globalAlpha, width: state.lineWidth });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, boxes, strokes };
}
// The picture at rest, which the tests above read: the scene without its motion, as a reader with motion off sees it
// at every moment; and the picture in motion.
const resting = (seconds, of = scene) => ({ ...of(seconds), motion: undefined });
const drawn = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, resting(seconds, of)); return out; };
const moving = (seconds, of = scene) => { const out = recorder(); drawScene(out.ctx, of(seconds)); return out; };
// The answer that the picture looks at: t2, the first one whose most likely token names another label than the sums do.
const FOCUS = expected.tickets[1];
const TOKEN_Y = (place) => 100 + place * 24;
const SHIPPED_Y = (place) => 100 + (place + 1) * 22;
const RULE_Y = (place) => 206 + (place + 1) * 22;
const ROW_Y = (place) => 238 + 18 + place * 14;
const bars = (picture, color, low, high) => picture.rects.filter((rect) => rect.color === color && rect.y > low && rect.y < high).map((rect) => [fine(rect.x), rect.y, fine(rect.w), rect.h]);
const at_ = (picture, x, low = 60, high = 376) => picture.written.filter((entry) => entry.x === x && entry.y > low && entry.y < high).map((entry) => [entry.text, entry.y, entry.color, entry.align]);
const results = (picture) => picture.written.filter((entry) => entry.y > 376 && entry.y < 430);
const shown = (local, from, span, count) => Math.ceil(Math.max(0, Math.min(1, (local - from) / span)) * count);

test('the animation replays exactly the trace the Python solution produces', () => {
  assert.deepEqual(trace, expected);
  assert.deepEqual([trace.tickets.map((ticket) => ticket.shippedLabel), trace.tickets.map((ticket) => ticket.softLabel), trace.shipped, trace.rule, trace.practice.tokens, focusOf(trace).name],
    [['billing', 'billing', 'bug', null, 'billing', 'access'], ['billing', 'billing', 'bug', 'access', null, 'bug'], { labels: 5, certain: 4, none: 1 }, { labels: 5, certain: 0, aside: 1 },
      [[' bill', 'billing'], [' acc', null], [' bug', 'bug'], ['Access', 'access'], [' account', 'account']], 't2']);
  const draw = seeded(113);
  const seen = { kept: 0, aside: 0 };
  for (let round = 0; round < 600; round += 1) {
    const top = draw.top();
    const least = [0, 0.5, 0.9][Math.floor(draw.next() * 3)];
    const [probs, share] = softLabel(top, LABELS, least);
    const [other, otherShare] = softAnother(top, LABELS, least);
    assert.equal(probs === null, other === null, JSON.stringify(top));
    assert.ok(near(share, otherShare), 'the share of what is seen');
    const [sums, all] = held(top, LABELS);
    assert.ok(near(all, top.reduce((sum, [, logprob]) => sum + Math.exp(logprob), 0)) && LABELS.reduce((sum, label) => sum + sums[label], 0) <= all + 1e-12, 'the labels hold no more than what is seen');
    if (probs === null) { seen.aside += 1; continue; }
    seen.kept += 1;
    assert.ok(near(LABELS.reduce((sum, label) => sum + probs[label], 0), 1) && LABELS.every((label, place) => near(probs[label], other[place])), 'the labels add up to one, and are the ones made another way');
    assert.equal(topLabel(probs), topLabel(sums), 'scaling does not change which label is the largest');
    const shipped = asShipped(top, LABELS);
    const exact = top.filter(([token]) => LABELS.includes(token));
    assert.equal(shipped === null, exact.length === 0);
    if (shipped !== null) assert.ok(near(LABELS.reduce((sum, label) => sum + shipped[label], 0), 1) && LABELS.every((label) => (shipped[label] > 0) === exact.some(([token]) => token === label)), 'as shipped only the exact tokens hold anything');
  }
  assert.ok(seen.kept > 200 && seen.aside > 100, JSON.stringify(seen));
  assert.deepEqual([[' billing', 'Billing', ' Billing', 'BUG', '\nbug', ' access '].map((token) => labelOf(token, LABELS)), [' account', 'I', '', ' ', 'bugs', 'bug.', ' bill'].map((token) => labelOf(token, LABELS))], [['billing', 'billing', 'billing', 'bug', 'bug', 'access'], [null, null, null, null, null, null, null]]);
  const four = data.practice.labels;
  assert.deepEqual([[' bill', ' acc', ' ', '', ' Bug', ' billings', ' b', 'bi', 'ing', 'ACCO'].map((token) => labelOfBeginning(token, four)), labelOfBeginning(' ', ['bug']), labelOfBeginning('b', ['bug']), labelOfBeginning('access', ['access', 'accessory'])],
    [['billing', null, null, null, 'bug', null, null, 'billing', null, 'account'], null, 'bug', null], 'the beginning of one label counts for it; of two labels, of none, or nothing at all counts for no label');
  assert.deepEqual([softLabel([], LABELS, 0), softLabel([['I', -0.2]], LABELS, 0), softLabel([['bug', -9999]], LABELS, 0.9), softLabel([[' bug', Math.log(0.89)], ['I', Math.log(0.11)]], LABELS, 0.9)[0], softLabel([[' bug', Math.log(0.91)], ['I', Math.log(0.09)]], LABELS, 0.9)[0].bug,
    topLabel({ billing: 0.4, access: 0.4, bug: 0.2 }), topLabel({}), asShipped([[' bug', -0.1]], LABELS), CERTAIN, two(0.5408), three(-0.916), listOf(['a', 'b', 'c']), listOf(['a', 'b']), quoted(' acc')],
    [[null, 0], [null, 0], [null, 0], null, 1, 'billing', null, null, 0.995, '0.54', '-0.916', 'a, b, and c', 'a and b', "' acc'"], 'the edges: no token, no label, a token that is very unlikely, and a share just under and just over the least');
  // Other answers, on which the words fall another way: no token that is exactly a label, two that are, and an answer that is set aside.
  const none = buildTrace({ ...data, top: { u1: [[' access', -0.6], ['Access', -1.2], [' bug', -2.5]] } });
  const pair = buildTrace({ ...data, top: { u2: [['access', -1.05], ['bug', -1.109], [' bug', -1.966], [' access', -2.12], ['Bug', -3.219]] } });
  const aside = buildTrace({ ...data, top: { u3: [['I', -0.734], [' Sorry', -1.427], [' billing', -1.966]] }, practice: { labels: ['bug'], cut: [[' bug', -0.1]] } });
  const wordsOf = (other) => buildTimeline(other).beats.map((beat) => beat.caption).join(' ');
  assert.ok(wordsOf(none).includes('Here no token is, so the answer has no label.') && wordsOf(none).includes('2 of the 3 tokens are forms of access and 1 is a form of bug.') && wordsOf(none).includes('The one answer. As shipped, 0 of 0 labels are certain, and u1 has no label.'), wordsOf(none));
  assert.ok(wordsOf(pair).includes("Here that is 2 tokens, 'access' with 0.35 and 'bug' with 0.33. Scaled to one: billing 0.00, access 0.51, bug 0.49.") && wordsOf(pair).includes('The most likely token alone said access.') && wordsOf(pair).includes('With the rule, none is.'), wordsOf(pair));
  assert.ok(wordsOf(aside).includes('That is 0.16 of what is seen, under the least share of 0.90: the answer is set aside.') && wordsOf(aside).includes('and u3 is set aside: the labels hold 0.16 of what is seen') && wordsOf(aside).endsWith('Practice variation: a tokenizer that cuts a label in two.'), wordsOf(aside));
  for (const other of [none, pair, aside]) assert.ok(!/undefined|null|NaN/.test(wordsOf(other)), wordsOf(other));
  // A share that is exactly the least is kept; a piece of a label is no form of it in the worked example; an answer with a word
  // that is no label is scaled by what the labels hold, and not by what is seen; and without an answer to look at closely, the first one is taken.
  const piece = buildTrace({ ...data, top: { u4: [[' bill', -0.3], [' bug', -1.5]] } });
  const word = buildTrace({ ...data, top: { u5: data.top.t4 } });
  const plain = buildTrace({ ...data, top: { v1: data.top.t1, v2: data.top.t3 } });
  assert.deepEqual([softLabel([[' bug', Math.log(0.3)], ['I', Math.log(0.3)]], LABELS, 0.5)[0].bug, softLabel([[' bug', Math.log(0.3)], ['I', Math.log(0.3)]], LABELS, 0.5)[1], piece.tickets[0].tokens.map((token) => token.label), piece.tickets[0].soft, focusOf(plain).name, focusOf(word).name],
    [1, 0.5, [null, 'bug'], null, 'v1', 'u5']);
  assert.ok(wordsOf(word).includes('The forms of a label are added up: billing 0.04, access 0.85, bug 0.08. Divided by their total, 0.97, they add up to one: billing 0.04, access 0.88, bug 0.08.') && !wordsOf(word).includes('The most likely token alone'), wordsOf(word));
  const drawnWord = recorder();
  drawScene(drawnWord.ctx, sceneAt(buildTimeline(word), word, data, 999));
  assert.ok(drawnWord.written.some((entry) => entry.text === 'on labels: 0.98 of what is seen') && drawnWord.written.some((entry) => entry.text === 'no label' && entry.x === X_FORM && entry.color === DIM) && drawnWord.written.filter((entry) => entry.x === X_FORM && entry.color === GREEN).length === 4, 'a word that is no label counts for no label, and is written dim');
  const drawnNone = recorder();
  drawScene(drawnNone.ctx, sceneAt(buildTimeline(none), none, data, 999));
  const drawnAside = recorder();
  drawScene(drawnAside.ctx, sceneAt(buildTimeline(aside), aside, data, 999));
  assert.ok(drawnNone.written.some((entry) => entry.text === 'no token is a label: no label' && entry.color === RED) && drawnNone.boxes.every((box) => box.y > 400) && drawnNone.rects.every((rect) => rect.color !== RED || rect.y > 400), 'an answer without an exact token has no red bar and no red box');
  assert.ok(drawnAside.written.some((entry) => entry.text === 'on labels: 0.16 of what is seen: set aside') && drawnAside.written.some((entry) => entry.text === 'set aside' && entry.color === DIM) && drawnAside.written.some((entry) => entry.text === "' bug' bug" && entry.color === AMBER));
  assert.deepEqual([Object.keys(data.top), data.top.t2.map(([token]) => token), data.least, data.labels, data.practice.labels], [['t1', 't2', 't3', 't4', 't5', 't6'], [' access', ' billing', 'Billing', 'billing', ' bug'], 0.9, ['billing', 'access', 'bug'], ['billing', 'access', 'account', 'bug']], 'the input is not changed');
});

test('the timeline is a reading pace and complete: no beat under three seconds, about thirty seconds in all', () => {
  assert.ok(timeline.duration >= 25 && timeline.duration <= 45, `duration ${timeline.duration}`);
  for (let index = 1; index < timeline.markers.length; index += 1) assert.ok(timeline.markers[index] > timeline.markers[index - 1]);
  for (const beat of timeline.beats) assert.ok(beat.duration >= 3 && beat.duration <= 5, `${beat.kind} lasts ${beat.duration} seconds`);
  assert.deepEqual(kinds, ['start', 'shipped', 'forms', 'sums', 'all', 'totals', 'practice']);
});

test('captions state the measured results, in the names the Python output prints', () => {
  const captions = timeline.beats.map((beat) => beat.caption).join(' ');
  for (const phrase of ["The teacher's answer to ticket t2: the 5 most likely tokens where the answer begins, each with its log probability. exp turns -0.916 into 0.40.",
    "Here that is one token, 'billing' with 0.08. Scaled to one, the teacher looks certain: billing 1.00.", 'Then 3 of the 5 tokens are forms of billing, 1 is a form of access, and 1 is a form of bug.',
    'The forms of a label are added up: billing 0.53, access 0.40, bug 0.05. Divided by their total, 0.98, they add up to one: billing 0.54, access 0.41, bug 0.05. The most likely token alone said access.',
    'All 6 answers. As shipped, 4 of 5 labels are certain, and t4 has no label. With the rule, none is, and t5 is set aside: the labels hold 0.18 of what is seen.',
    'As shipped: 5 labels, 4 of them certain. With the rule: 5 labels, 0 of them certain, and 1 set aside.', "' bill' begins one label, and counts for billing. ' acc' begins access and account, and counts for neither."]) {
    assert.ok(captions.includes(phrase), phrase);
  }
  for (const printed of ['3 labels, the top tokens of 6 answers, and at least 0.90 of what is seen on labels', 't2         1.00     0.00     0.00  billing', 't4            -        -        -  none', 't6         0.00     0.51     0.49  access',
    't2         0.54     0.41     0.05  billing         1.00', 't5            -        -        -  set aside       0.18', 't6         0.00     0.48     0.52  bug             1.00',
    'as shipped: 5 labels, 4 of them certain, and 1 ticket without a label', 'with the rule: 5 labels, 0 of them certain, and 1 ticket set aside']) assert.ok(output.includes(printed), printed);
  for (const printed of ["' bill'    counts for billing", "' acc'     counts for no label", 'billing 0.91, access 0.03, account 0.01, bug 0.04, with 0.94 of what is seen on labels']) assert.ok(practiceOutput.includes(printed), printed);
  for (const beat of timeline.beats) assert.ok(!/[\u2014\u2013]/.test(beat.caption), 'no dashes in captions');
});

test('the tokens of one answer stand with their log probability, and a bar grows for the probability of each', () => {
  const local = 0.4 + 0.5;
  const early = drawn(beatOf('start').start + local);
  assert.deepEqual([at_(early, X_NOTE, 90, 230).length, shown(local, 0.4, 1.2, 5), bars(early, TRACK, 90, 230).length], [3, 3, 0], 'the tokens come one after another, and their bars after them');
  const start = drawn(endOf('start'));
  assert.deepEqual(at_(start, X_NOTE, 90, 230), [' access', ' billing', 'Billing', 'billing', ' bug'].map((token, place) => [`'${token}'`, TOKEN_Y(place) + 4, INK, 'left']), 'each token stands in quotes, so that a space in front can be seen');
  assert.deepEqual(at_(start, X_LOG, 90, 230), ['-0.916', '-1.386', '-1.609', '-2.526', '-2.996'].map((text, place) => [text, TOKEN_Y(place) + 4, DIM, 'right']));
  assert.deepEqual(bars(start, TRACK, 90, 230), FOCUS.tokens.map((token, place) => [X_BAR, TOKEN_Y(place) - 4, fine(token.chance * 240), 8]), 'a bar of 240 units for a probability of one');
  assert.deepEqual(start.written.filter((entry) => entry.color === INK && entry.y > 90 && entry.y < 230 && entry.x > X_BAR).map((entry) => [entry.text, fine(entry.x), entry.y]), FOCUS.tokens.map((token, place) => [token.chance.toFixed(2), fine(X_BAR + token.chance * 240 + 6), TOKEN_Y(place) + 4]));
  assert.deepEqual([FOCUS.tokens.map((token) => token.chance.toFixed(2)), FOCUS.tokens.map((token) => fine(Math.exp(token.logprob)) === fine(token.chance))], [['0.40', '0.25', '0.20', '0.08', '0.05'], [true, true, true, true, true]], 'the probability is e to the power of the log');
  assert.deepEqual(start.written.filter((entry) => entry.y === TOKEN_TOP - 22).map((entry) => [entry.text, entry.x, entry.align]), [['token', X_NOTE, 'left'], ['log', X_LOG, 'right'], ['probability', X_BAR, 'left']], 'the heads of the columns; the fourth one comes with the rule');
  const half = drawn(beatOf('start').start + 2.2 + 0.5);
  assert.deepEqual(bars(half, TRACK, 90, 230).map(([, , wide]) => wide), FOCUS.tokens.map((token) => fine(token.chance * 240 * 0.5)), 'halfway, each bar has half its length');
  assert.deepEqual([start.boxes.filter((box) => box.y < 376).length, bars(start, RED, 60, 376).length, bars(start, GREEN, 60, 376).length, at_(start, X_FORM).length, at_(start, X_LABEL).length], [0, 0, 0, 0, 0], 'nothing of what shipped or of the rule is shown yet');
  assert.deepEqual([TOKEN_TOP, TOKEN_GAP, BAR_WIDE, BAR, X_FORM > X_BAR + 0.62 * 240 + 6 + 4 * 6.3 * 1.1, X_LABEL > X_FORM + 8 * 6.3 * 1.1 + 40, X_LABEL_BAR + LABEL_WIDE + 6 + 4 * 6.3 * 1.1 < W], [100, 24, 240, 8, true, true, true], 'the columns stand clear of each other');
});

test('as shipped only the token that is exactly a label counts, and scaled to one the teacher looks certain', () => {
  const box = drawn(beatOf('shipped').start + 1.2);
  assert.deepEqual([box.boxes.filter((entry) => entry.y < 376).map((entry) => [entry.x, entry.y, entry.w, entry.h, entry.color, entry.width]), bars(box, RED, 60, 376).length, at_(box, X_LABEL).map(([text, y, color]) => [text, y, color])],
    [[[X_NOTE - 6, TOKEN_Y(3) - 10, 84, 20, RED, 1.5]], 0, [['as shipped: only a token that is a label', SHIPPED_TOP - 4, RED]]], "a red box around 'billing', the fourth token, before the bars of what shipped");
  const shipped = drawn(endOf('shipped'));
  assert.deepEqual(bars(shipped, RED, 60, 376), [[X_LABEL_BAR, SHIPPED_Y(0) - 4, 220, 8]], 'one bar, as long as a probability of one: billing');
  assert.deepEqual(shipped.written.filter((entry) => entry.color === RED && entry.y > 110 && entry.y < 180 && entry.x > X_LABEL).map((entry) => [entry.text, fine(entry.x), entry.y]), [['1.00', X_LABEL_BAR + 220 + 6, SHIPPED_Y(0) + 4], ['0.00', X_LABEL_BAR + 6, SHIPPED_Y(1) + 4], ['0.00', X_LABEL_BAR + 6, SHIPPED_Y(2) + 4]]);
  assert.deepEqual(at_(shipped, X_LABEL).filter(([, , color]) => color === DIM), LABELS.map((label, place) => [label, SHIPPED_Y(place) + 4, DIM, 'left']));
  assert.deepEqual([FOCUS.shipped, FOCUS.tokens.filter((token) => token.exact).map((token) => [token.token, token.chance.toFixed(2)]), bars(shipped, GREEN, 60, 376).length, at_(shipped, X_FORM).length], [[1, 0, 0], [['billing', '0.08']], 0, 0], 'the 0.08 of one form became the whole probability');
  const half = drawn(beatOf('shipped').start + 1.4 + 0.5);
  assert.deepEqual(bars(half, RED, 60, 376), [[X_LABEL_BAR, SHIPPED_Y(0) - 4, 110, 8]]);
  assert.deepEqual([SHIPPED_TOP, LABEL_GAP, LABEL_WIDE, X_LABEL_BAR], [100, 22, 220, 590]);
});

test('with the rule each token counts for its label, the forms are added up, and the sums are scaled to one', () => {
  const local = 0.5 + 1.0;
  const part = drawn(beatOf('forms').start + local);
  assert.deepEqual([at_(part, X_FORM, 90, 230).length, shown(local, 0.5, 2.0, 5)], [3, 3]);
  const forms = drawn(endOf('forms'));
  assert.deepEqual([at_(forms, X_FORM, 90, 230), forms.written.filter((entry) => entry.y === TOKEN_TOP - 22 && entry.x === X_FORM).map((entry) => entry.text)], [['access', 'billing', 'billing', 'billing', 'bug'].map((label, place) => [label, TOKEN_Y(place) + 4, GREEN, 'left']), ['counts for']], 'three of the five tokens are a form of billing');
  assert.equal(bars(forms, GREEN, 60, 376).length, 0);
  // The sums before they are scaled: a piece of 220 units for a probability of one, less a gap of 1.5.
  const sums = drawn(beatOf('sums').start + 0.5 + 1.2 + 0.4);
  const pieces = (scale) => [[1, 2, 3], [0], [4]].map((places, row) => { let left = 590; return places.map((place) => { const wide = FOCUS.tokens[place].chance * scale * 220; const piece = [fine(left), RULE_Y(row) - 4, fine(wide - 1.5), 8]; left += wide; return piece; }); }).flat();
  assert.deepEqual(bars(sums, GREEN, 60, 376), pieces(1), 'billing is three pieces, one for each of its forms, in the order of the tokens; access and bug are one piece each');
  assert.deepEqual(sums.written.filter((entry) => entry.color === GREEN && entry.y > 215 && entry.y < 285 && entry.x > X_LABEL).map((entry) => [entry.text, entry.y]), [['0.53', RULE_Y(0) + 4], ['0.40', RULE_Y(1) + 4], ['0.05', RULE_Y(2) + 4]], 'the sums, before they are scaled');
  const total = FOCUS.held.reduce((sum, value) => sum + value, 0);
  const scaled = drawn(endOf('sums'));
  assert.deepEqual(bars(scaled, GREEN, 60, 376), pieces(1 / total), 'scaled to one, every piece is longer by the same share');
  assert.deepEqual([scaled.written.filter((entry) => entry.color === GREEN && entry.y > 215 && entry.y < 285 && entry.x > X_LABEL).map((entry) => [entry.text, fine(entry.x), entry.y]), fine(FOCUS.tokens.reduce((sum, token) => sum + token.chance / total * 220, 0)), two(total)],
    [[['0.54', fine(590 + (0.250075 + 0.200088 + 0.079977) / total * 220 + 6), RULE_Y(0) + 4], ['0.41', fine(590 + 0.400117 / total * 220 + 6), RULE_Y(1) + 4], ['0.05', fine(590 + 0.049987 / total * 220 + 6), RULE_Y(2) + 4]], 220, '0.98'],
    'together the three bars are as long as a probability of one');
  assert.deepEqual([at_(scaled, X_LABEL).filter(([, y]) => y > 190).map(([text, y, color]) => [text, y, color]), FOCUS.soft.map(two), FOCUS.softLabel, FOCUS.tokens[0].label],
    [[['with the rule: every form, added up', RULE_TOP - 4, GREEN], ['billing', RULE_Y(0) + 4, DIM], ['access', RULE_Y(1) + 4, DIM], ['bug', RULE_Y(2) + 4, DIM], ['on labels: 1.00 of what is seen', RULE_TOP + 4 * 22 + 2, DIM]], ['0.54', '0.41', '0.05'], 'billing', 'access'],
    'the label is billing, where the most likely token alone said access');
  assert.deepEqual([RULE_TOP, bars(scaled, RED, 60, 376).length, scaled.boxes.filter((box) => box.y < 376).length], [206, 1, 1], 'what shipped stays on the picture beside it');
});

test('the steps come in order: the tokens, what shipped, the forms, the sums, all the answers, and the results', () => {
  for (let t = 0; t <= timeline.duration; t += 0.05) {
    const now = scene(t);
    const where = `at ${t.toFixed(2)}`;
    for (const [count, most] of [[now.tokens, 5], [now.forms, 5], [now.rows, 6]]) assert.ok(Number.isInteger(count) && count >= 0 && count <= most, where);
    if (now.chances > 0) assert.equal(now.tokens, 5, where);
    if (now.exact > 0) assert.equal(now.chances, 1, where);
    if (now.shippedBars > 0) assert.equal(now.exact, 1, where);
    if (now.forms > 0) assert.equal(now.shippedBars, 1, where);
    if (now.sums > 0) assert.equal(now.forms, 5, where);
    if (now.scaled > 0) assert.equal(now.sums, 1, where);
    if (now.rows > 0) assert.equal(now.scaled, 1, where);
    if (now.shippedLine > 0) assert.equal(now.rows, 6, where);
    if (now.ruleLine > 0) assert.equal(now.shippedLine, 1, where);
    if (now.practiceLine > 0) assert.equal(now.ruleLine, 1, where);
  }
  // At every moment the picture agrees with itself: a bar for each token that is shown with its probability, pieces
  // of the rule only for tokens whose label is shown, and a row of the table only when the labels of the answer are scaled.
  for (let t = 0; t <= timeline.duration; t += 0.1) {
    const picture = drawn(t);
    const now = scene(t);
    const where = `at ${t.toFixed(1)}`;
    assert.equal(bars(picture, TRACK, 90, 230).length, now.chances > 0 ? now.tokens : 0, where);
    assert.equal(at_(picture, X_FORM, 90, 230).length, now.forms, where);
    const grown = FOCUS.tokens.filter((token) => token.chance * (1 + (1 / 0.980244 - 1) * now.scaled) * 220 * now.sums > 1.5).length;       // a piece is drawn once it is longer than its gap
    assert.equal(bars(picture, GREEN, 60, 376).length, grown, where);
    assert.equal(picture.written.filter((entry) => entry.x === X_NOTE && entry.y >= ROW_Y(0) && entry.y <= ROW_Y(5)).length, now.rows, where);
    assert.equal(picture.written.filter((entry) => entry.y === PRACTICE_Y).length, results(picture).some((entry) => entry.color === AMBER) ? 1 : 0, where);
    if (bars(picture, GREEN, 60, 376).length === 5) assert.ok(near(bars(picture, GREEN, 60, 376).reduce((sum, [, , wide]) => sum + wide + 1.5, 0) / 220 / now.sums, FOCUS.held.reduce((sum, value) => sum + value, 0) * (1 + (1 / 0.980244 - 1) * now.scaled), 1e-2), where);
  }
  const totals = drawn(beatOf('totals').start + 1.2);
  assert.deepEqual(results(totals).map((entry) => entry.color), [RED], 'the result as shipped comes before the result of the rule');
  assert.deepEqual([results(drawn(endOf('all'))).length, results(drawn(endOf('totals'))).map((entry) => entry.color)], [0, [RED, GREEN]], 'no result stands there before the table is full, and the practice variation waits for its own step');
  const local = 0.5 + 1.0;
  assert.deepEqual([drawn(beatOf('all').start + local).written.filter((entry) => entry.x === X_NOTE && entry.y >= ROW_Y(0) && entry.y <= ROW_Y(5)).length, shown(local, 0.5, 2.6, 6)], [3, 3], 'the answers come into the table one after another');
});

test('the final scene holds the tokens, both sets of labels, the table of all answers, and the three results, and drawScene runs against a bare 2D context at sampled moments', () => {
  const end = scene(timeline.duration);
  assert.equal(end.finished, true);
  assert.deepEqual([end.tokens, end.chances, end.exact, end.shippedBars, end.forms, end.sums, end.scaled, end.rows, end.shippedLine, end.ruleLine, end.practiceLine], [5, 1, 1, 1, 5, 1, 1, 6, 1, 1, 1]);
  let before = null;
  for (let t = 0; t <= timeline.duration; t += 0.2) {
    const now = scene(t);
    const values = [now.tokens, now.chances, now.exact, now.shippedBars, now.forms, now.sums, now.scaled, now.rows, now.shippedLine, now.ruleLine, now.practiceLine];
    if (before) values.forEach((value, index) => assert.ok(value >= before[index] - 1e-9, `nothing is taken back at ${t}`));
    assert.ok(now.caption.length > 20);
    before = values;
  }
  const { ctx, calls, written } = recorder();
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, resting(t));
  written.length = 0;
  drawScene(ctx, resting(timeline.duration));
  for (const needs of ['fillRect', 'fillText', 'strokeRect']) assert.ok(calls.has(needs), needs);
  const texts = written.map((entry) => entry.text);
  for (const text of ['a label comes in several forms: add them up before you read how sure the teacher was', 'the most likely tokens of answer t2, each with its log probability and its probability; and the labels of that answer',
    'as shipped: 5 labels, 4 of them certain, and 1 without a label', 'with the rule: 5 labels, 0 of them certain, and 1 set aside', 'practice: a token that begins one label counts for it, and one that begins two counts for neither',
    "' bill' billing   ' acc' no label   ' bug' bug   'Access' access   ' account' account", 'the probability of a token', 'exactly a label', 'as shipped', 'with the rule', 'practice: a cut label']) assert.ok(texts.includes(text), text);
  assert.deepEqual(written.filter((entry) => entry.y > 376 && entry.y < 430).map((entry) => [entry.color, entry.x, entry.y]), [[RED, X_NOTE, 386], [GREEN, X_NOTE, 404], [AMBER, X_NOTE, 422]]);
  const last = drawn(timeline.duration);
  assert.deepEqual(last.written.filter((entry) => entry.y === TABLE_TOP).map((entry) => [entry.text, entry.x, entry.color, entry.align]), [['answer', X_NOTE, DIM, 'left'], ['as shipped', X_T_SHIPPED, RED, 'left'], ['with the rule', X_T_RULE, GREEN, 'left'], ['on labels', X_T_SHARE, DIM, 'right']]);
  const rowOf = (place) => last.written.filter((entry) => entry.y === ROW_Y(place)).map((entry) => [entry.text, entry.x, entry.color, entry.align]);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(rowOf), [
    [['t1', X_NOTE, INK, 'left'], ['billing', X_T_SHIPPED, RED, 'left'], ['1.00', X_T_SHIPPED_P, RED, 'right'], ['billing', X_T_RULE, GREEN, 'left'], ['0.87', X_T_RULE_P, GREEN, 'right'], ['1.00', X_T_SHARE, DIM, 'right']],
    [['t2', X_NOTE, INK, 'left'], ['billing', X_T_SHIPPED, RED, 'left'], ['1.00', X_T_SHIPPED_P, RED, 'right'], ['billing', X_T_RULE, GREEN, 'left'], ['0.54', X_T_RULE_P, GREEN, 'right'], ['1.00', X_T_SHARE, DIM, 'right']],
    [['t3', X_NOTE, INK, 'left'], ['bug', X_T_SHIPPED, RED, 'left'], ['1.00', X_T_SHIPPED_P, RED, 'right'], ['bug', X_T_RULE, GREEN, 'left'], ['0.92', X_T_RULE_P, GREEN, 'right'], ['1.00', X_T_SHARE, DIM, 'right']],
    [['t4', X_NOTE, INK, 'left'], ['none', X_T_SHIPPED, RED, 'left'], ['access', X_T_RULE, GREEN, 'left'], ['0.88', X_T_RULE_P, GREEN, 'right'], ['0.98', X_T_SHARE, DIM, 'right']],
    [['t5', X_NOTE, INK, 'left'], ['billing', X_T_SHIPPED, RED, 'left'], ['1.00', X_T_SHIPPED_P, RED, 'right'], ['set aside', X_T_RULE, DIM, 'left'], ['0.18', X_T_SHARE, DIM, 'right']],
    [['t6', X_NOTE, INK, 'left'], ['access', X_T_SHIPPED, RED, 'left'], ['0.51', X_T_SHIPPED_P, RED, 'right'], ['bug', X_T_RULE, GREEN, 'left'], ['0.52', X_T_RULE_P, GREEN, 'right'], ['1.00', X_T_SHARE, DIM, 'right']],
  ], 'the six answers both ways: the label, its probability, and the share of what is seen that the labels hold');
  assert.deepEqual([TABLE_TOP, TABLE_ROW, ROW_Y(5) < PRACTICE_Y - 12, PRACTICE_Y < 376, X_T_SHARE < X_LABEL - 40, last.written.filter((entry) => entry.y === PRACTICE_Y).map((entry) => [entry.x, entry.color])], [238, 14, true, true, true, [[X_NOTE, AMBER]]]);
  assert.deepEqual([last.rects.filter((rect) => rect.y > 400).map((rect) => [rect.x, rect.y, rect.w, rect.h, rect.color]), last.boxes.filter((box) => box.y > 400).map((box) => [box.x, box.y, box.w, box.h, box.color, box.width]), last.written.filter((entry) => entry.y === 451).map((entry) => [entry.text, entry.x, entry.color])],
    [[[28, 443, 18, 8, TRACK], [400, 443, 18, 8, RED], [513, 443, 18, 8, GREEN], [647, 443, 18, 8, AMBER]], [[252, 440, 18, 14, RED, 1.5]], [['the probability of a token', 54, DIM], ['exactly a label', 278, DIM], ['as shipped', 426, DIM], ['with the rule', 539, DIM], ['practice: a cut label', 673, DIM]]],
    'the key names the bar of a token, the box, both sets of labels, and the practice variation');
  assert.deepEqual([bars(last, TRACK, 90, 230).length, bars(last, RED, 60, 376).length, bars(last, GREEN, 60, 376).length, last.boxes.filter((box) => box.y < 376).length, written.filter((entry) => entry.color === AMBER).length], [5, 1, 5, 1, 2]);
  const picture = (seconds) => { const out = drawn(seconds); return JSON.stringify([out.written, out.rects, out.boxes]); };
  assert.equal(picture(timeline.duration), picture(timeline.duration + 60), 'the still picture is the frame the animation rests on');
});

// ------------------------------------------------------------------ motion
// Two pictures are the same where every text, bar, box and ring is the same, numbers to a millionth. A progress within
// a billionth of its start or of its end is that start or that end; the step at t; how far a part of a step has come at
// t, at an even pace over `duration` seconds from `from_` seconds into its step; and a ring of a step at t: it closes
// from CLOSE_IN px out in 0.3 seconds, holds, and fades in 0.4 seconds from 0.35 seconds after it came.
const same = (one_, other_) => (Array.isArray(one_) ? Array.isArray(other_) && one_.length === other_.length && one_.every((each, index) => same(each, other_[index]))
  : (typeof one_ === 'number' && typeof other_ === 'number' ? Math.abs(one_ - other_) < 1e-6 : one_ === other_));
const pictureOf = (picture) => [picture.written.map((each) => [each.text, each.x, each.y, each.color, each.alpha, each.align]), picture.rects.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha]),
  picture.boxes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]), picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width])];
const snapped = (p) => (p > 1 - 1e-9 ? 1 : (p < 1e-9 ? 0 : p));
const stepAt = (line, t) => { const found = line.beats.findIndex((beat) => t < beat.start + beat.duration); return found < 0 ? line.beats.length - 1 : found; };
const comeAt = (line, t, kind, from_, duration) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind), now = stepAt(line, Math.min(t, line.duration));
  return now > of ? 1 : (now < of ? 0 : Math.max(0, Math.min(1, (Math.min(t, line.duration) - line.beats[of].start - from_) / duration)));
};
const ringAt = (line, t, kind, start, [x, top, wide, high], color) => {
  const of = line.beats.findIndex((beat) => beat.kind === kind);
  if (stepAt(line, Math.min(t, line.duration)) !== of) return [];
  const local = Math.min(t, line.duration) - line.beats[of].start, close = snapped(Math.max(0, Math.min(1, (local - start) / 0.3))), gone = snapped(Math.max(0, Math.min(1, (local - (start + 0.35)) / 0.4)));
  const out = CLOSE_IN * (1 - ease(close));
  return close > 0 && gone < 1 ? [[x - out, top - out, wide + 2 * out, high + 2 * out, color, 1 - gone, 1.5]] : [];
};
const ringsOf = (picture) => picture.strokes.map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
const awayOf = (p) => DROP * (1 - ease(p));
const inStep = (kind, seconds) => beatOf(kind).start + seconds;
const inStepOf = (c, kind, seconds) => c.line.beats.find((beat) => beat.kind === kind).start + seconds;
const sizeOf = (entry) => Number(/([\d.]+)px/.exec(entry.font)[1]);
const rightEdge = (entry) => (entry.align === 'right' ? entry.x : entry.x + [...entry.text].length * 0.6 * sizeOf(entry));
// A text where it stands, with its strength, of all texts with those words or of those at one place across; the labels
// that the tokens count for; the bars of one color above the key, where they stand and how wide they are; and the
// outlined boxes above the key.
const textAt = (picture, text, x) => picture.written.filter((each) => each.text === text && (x === undefined || each.x === x)).map((each) => [each.x, each.y, each.alpha]);
const formsAt = (picture) => picture.written.filter((each) => each.x === X_FORM && each.y > 90 && each.y < 230).map((each) => [each.text, each.y, each.alpha]);
const barsOf = (picture, color) => picture.rects.filter((each) => each.color === color && each.y < 400).map((each) => [each.x, each.y, each.w]);
const boxesOf = (picture) => picture.boxes.filter((each) => each.y < 400).map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha, each.width]);
// The runs the motion is checked on: the lesson, and three others. In the first, two answers: one with two tokens that
// are exactly a label, access and bug, of which the forms of bug weigh more, and one that is certain with the rule and
// has no label as shipped; in its practice line the token that begins two labels comes before the cut label. In the
// second, one answer with three tokens, of which the first is no label, set aside; in its practice line a whole label,
// and a token that begins no label. In the third, three answers: the first, whose most likely token is a form of the
// label the rule gives it, so that no other label is ringed beside that token; and two that are set aside, of which the
// second has no token that is a label.
const runOf = (given) => { const traced = buildTrace(given), line = buildTimeline(traced); return { given, traced, line, of: (seconds) => sceneAt(line, traced, given, seconds) }; };
const RUNS = [{ name: 'the lesson', given: data, traced: trace, line: timeline, of: scene },
  { name: 'two exact tokens', ...runOf({ labels: LABELS, least: 0.4, top: { u2: [['access', -1.05], ['bug', -1.109], [' bug', -1.966], [' access', -2.12], ['Bug', -3.219]], u6: [[' bug', -0.05]] },
    practice: { labels: ['billing', 'access', 'account', 'bug'], cut: [['acc', -0.3], ['bil', -0.4], [' bug', -3]] } }) },
  { name: 'set aside', ...runOf({ ...data, top: { u3: [['I', -0.734], [' Sorry', -1.427], [' billing', -1.966]] }, practice: { labels: ['bug'], cut: [[' bug', -0.1], [' Sorry', -4]] } }) },
  { name: 'agreeing', ...runOf({ ...data, top: { v1: data.top.t1, v2: data.top.t5, v3: [['I', -0.2], [' Sorry', -1.0]] } }) }];
const runNamed = (name) => RUNS.find((each) => each.name === name);

// An answer of a run both ways, worked out here: the label that a token is a form of, its spaces cut off at each end
// and its case folded for the locale; its probability; the shares as shipped, of the tokens that are exactly a label,
// or null; and, with the rule, what each label holds, the share of what is seen that the labels hold, and their shares,
// or null when the labels hold less than the least share; each to six places, as the trace writes them. The answer that
// the picture looks at is the first whose most likely token is a form of another label than the largest with the rule.
const six_ = (value) => Math.round(value * 1e6) / 1e6;
const formIn = (given, token) => { const name = token.trimStart().trimEnd().toLocaleLowerCase('en'); return given.labels.includes(name) ? name : null; };
const chanceOf = ([, logprob]) => six_(Math.exp(logprob));
const largest = (values) => values.indexOf(Math.max(...values));
const shippedIn = (given, tokens) => {
  const sums = given.labels.map((label) => tokens.filter(([token]) => token === label).reduce((all, [, logprob]) => all + Math.exp(logprob), 0)), all = sums.reduce((one, two_) => one + two_, 0);
  return all === 0 ? null : sums.map((value) => six_(value / all));
};
const ruleIn = (given, tokens) => {
  const sums = given.labels.map((label) => tokens.filter(([token]) => formIn(given, token) === label).reduce((all, [, logprob]) => all + Math.exp(logprob), 0));
  const onLabels = sums.reduce((one, two_) => one + two_, 0), seen = tokens.reduce((all, [, logprob]) => all + Math.exp(logprob), 0);
  return { held: sums.map(six_), share: six_(onLabels / seen), soft: onLabels === 0 || onLabels / seen < given.least ? null : sums.map((value) => six_(value / onLabels)) };
};
const focusIn = (given) => Object.keys(given.top).find((name) => {
  const tokens = given.top[name], rule = ruleIn(given, tokens), first = tokens.length ? formIn(given, tokens[0][0]) : null;
  return rule.soft !== null && first !== null && first !== given.labels[largest(rule.soft)];
}) ?? Object.keys(given.top)[0];

// Where the captions point in a run, worked out here from its answers, and sized around the texts at 6.3 px a
// character, where a canvas cannot measure: 3 px around a text, from 11 px over its foot to 3 px under it, from where
// the words before it end, or back from where it ends when it stands at the right of its place. In white around the log
// probability of the first token 1.8 seconds into the first step, and around its probability 3.3 seconds in; in white
// around the probability of each token that is exactly a label from 1.0 seconds into what shipped, the last 0.3 seconds
// after the first, and in red around the largest label as shipped, or the words that say there is none, 2.6 seconds in;
// in green around each form of the first label that the caption counts, from 2.6 seconds into the forms, the last 0.5
// seconds after the first; in green around the sum of the largest label with the rule 1.8 seconds into the sums and
// around it scaled 3.7 seconds in, and in white around the label of the most likely token 4.0 seconds in, when it is
// another, or around the words set aside 1.8 seconds in, when the answer is set aside; in red around each certain
// probability as shipped and around none, and in green around each certain probability with the rule, once the row of
// its answer stands, 0.6 + 2.6 * (k + 1) / n seconds into the table, and in white around set aside and the share of the
// answers set aside from 3.2 and 3.5 seconds, the last of each 0.3 seconds after the first; in red, green and white
// around the certain counts and the answers set aside in the results 1.1, 2.0 and 2.5 seconds in; and in the practice
// variation in amber around the cut label 1.3 seconds in and in red around the token that begins two labels 1.9 seconds
// in.
const textBox = (text, x, y, before = '') => [x + 6.3 * [...before].length - 3, y - 11, 6.3 * [...text].length + 6, 14];
const rightBox = (text, x, y) => [x - 6.3 * [...text].length - 3, y - 11, 6.3 * [...text].length + 6, 14];
function scheduleOf(c) {
  const given = c.given, { labels, top, practice } = given, answers = Object.keys(top), tokens = top[focusIn(given)], out = [];
  const tokenY = (place) => 104 + 24 * place, rowY = (place) => 256 + 14 * place, chanceBox = (token, place) => textBox(chanceOf(token).toFixed(2), 162 + chanceOf(token) * 240 + 6, tokenY(place));
  const inTurn = (list, kind, from_, spread, each) => list.forEach((item, order) => out.push([kind, from_ + (spread * order) / Math.max(1, list.length - 1), ...each(item)]));
  out.push(['start', 1.8, rightBox(tokens[0][1].toFixed(3), 150, tokenY(0)), INK], ['start', 3.3, chanceBox(tokens[0], 0), INK]);
  inTurn(tokens.flatMap(([token], place) => (labels.includes(token) ? [place] : [])), 'shipped', 1.0, 0.3, (place) => [chanceBox(tokens[place], place), INK]);
  const shipped = shippedIn(given, tokens), best_ = shipped && largest(shipped);
  out.push(['shipped', 2.6, shipped === null ? textBox('no token is a label: no label', 590, 148) : textBox(shipped[best_].toFixed(2), 590 + shipped[best_] * 220 + 6, 126 + 22 * best_), RED]);
  const counted = labels.find((label) => tokens.some(([token]) => formIn(given, token) === label));
  inTurn(tokens.flatMap(([token], place) => (formIn(given, token) === counted ? [place] : [])), 'forms', 2.6, 0.5, (place) => [textBox(counted, 350, tokenY(place)), GREEN]);
  const rule = ruleIn(given, tokens);
  if (rule.soft === null) out.push(['sums', 1.8, textBox('set aside', 520, 296, `on labels: ${rule.share.toFixed(2)} of what is seen: `), INK]);
  else {
    const best = largest(rule.soft), sum = tokens.filter(([token]) => formIn(given, token) === labels[best]).reduce((all, token) => all + chanceOf(token), 0), total = rule.held.reduce((one, two_) => one + two_, 0);
    out.push(['sums', 1.8, textBox(rule.held[best].toFixed(2), 590 + sum * 220 + 6, 232 + 22 * best), GREEN], ['sums', 3.7, textBox(rule.soft[best].toFixed(2), 590 + (sum / total) * 220 + 6, 232 + 22 * best), GREEN]);
    if (formIn(given, tokens[0][0]) !== labels[best]) out.push(['sums', 4.0, textBox(formIn(given, tokens[0][0]) ?? 'no label', 350, tokenY(0)), INK]);
  }
  answers.forEach((name, place) => {
    const stands = 0.6 + (2.6 * (place + 1)) / answers.length, as = shippedIn(given, top[name]), by = ruleIn(given, top[name]);
    if (as === null) out.push(['all', stands, textBox('none', 96, rowY(place)), RED]);
    else if (Math.max(...as) > 0.995) out.push(['all', stands, rightBox(Math.max(...as).toFixed(2), 212, rowY(place)), RED]);
    if (by.soft !== null && Math.max(...by.soft) > 0.995) out.push(['all', stands, rightBox(Math.max(...by.soft).toFixed(2), 352, rowY(place)), GREEN]);
  });
  const aside = answers.flatMap((name, place) => (ruleIn(given, top[name]).soft === null ? [place] : []));
  inTurn(aside, 'all', 3.2, 0.3, (place) => [textBox('set aside', 236, rowY(place)), INK]);
  inTurn(aside, 'all', 3.5, 0.3, (place) => [rightBox(ruleIn(given, top[answers[place]]).share.toFixed(2), 440, rowY(place)), INK]);
  const certain = (ways) => answers.filter((name) => { const shares = ways(given, top[name]); return shares !== null && Math.max(...shares) > 0.995; }).length;
  const end = drawn(c.line.duration, c.of).written, lineAt = (y) => end.find((each) => each.y === y && each.x === 28).text, words = (y, part) => textBox(part, 28, y, lineAt(y).slice(0, lineAt(y).indexOf(part)));
  out.push(['totals', 1.1, words(386, `${certain(shippedIn)} of them certain`), RED], ['totals', 2.0, words(404, `${certain((one, two_) => ruleIn(one, two_).soft)} of them certain`), GREEN],
    ['totals', 2.5, words(404, `${aside.length} set aside`), INK]);
  const entries = lineAt(346).split('   '), beginning = ([token]) => practice.labels.filter((label) => label.startsWith(token.trimStart().trimEnd().toLocaleLowerCase('en')));
  const cut = practice.cut.findIndex((token) => beginning(token).length === 1 && token[0].trim() !== '' && token[0].trim().toLowerCase() !== beginning(token)[0]), neither = practice.cut.findIndex((token) => beginning(token).length > 1);
  const entryBox = (at__) => textBox(entries[at__], 28, 346, entries.slice(0, at__).map((entry) => `${entry}   `).join(''));
  if (cut >= 0) out.push(['practice', 1.3, entryBox(cut), AMBER]);
  if (neither >= 0) out.push(['practice', 1.9, entryBox(neither), RED]);
  return out;
}
const schedules = new Map();
const scheduleFor = (c) => { if (!schedules.has(c)) schedules.set(c, scheduleOf(c)); return schedules.get(c); };

// The picture in motion at t, worked out from the picture at rest at t and from the run: a token, the label that it
// counts for, an answer of the table and the heading of the table at how far each has come, one after another, and a
// label beside its bars at how far they have grown; every text that fades in, lowered by the eased rest of its
// strength; the bars of the tokens and of what shipped grown with an ease, and the probability at the end of each with
// them; the pieces of the rule grown, and scaled, with an ease, and the sum at the end of each label with them; the red
// box closed in from CLOSE_IN px out by the eased rest of its strength; and the rings where the captions point.
function inMotion(c, t) {
  const rest = drawn(t, c.of), line = c.line, given = c.given, tokens = given.top[focusIn(given)], n = tokens.length, answers = Object.keys(given.top).length;
  const part = (p) => Math.max(0, Math.min(1, p)), coming = comeAt(line, t, 'start', 0.4, 1.2) * n, counting = comeAt(line, t, 'forms', 0.5, 2.0) * n, listing = comeAt(line, t, 'all', 0.5, 2.6) * answers;
  const chances = comeAt(line, t, 'start', 2.2, 1.0), shipping = comeAt(line, t, 'shipped', 1.4, 1.0), summing = comeAt(line, t, 'sums', 0.5, 1.2), scaling = comeAt(line, t, 'sums', 2.6, 1.0);
  const grew = (p) => ease(p) / p, tokenAt = (y) => { const place = (y - 104) / 24; return Number.isInteger(place) && place >= 0 && place < n ? place : -1; };
  const rowAt = (y) => { const place = (y - 256) / 14; return Number.isInteger(place) && place >= 0 && place < answers ? place : -1; };
  const rule = ruleIn(given, tokens), total = rule.held.reduce((one, two_) => one + two_, 0), scale = rule.soft === null || total === 0 ? 1 : 1 + (1 / total - 1) * ease(scaling);
  const pieces = [], ends = [];
  if (summing > 0) given.labels.forEach((label, row) => {
    let left = 590;
    tokens.forEach((token) => { if (formIn(given, token[0]) !== label) return; const wide = chanceOf(token) * scale * 220 * ease(summing); if (wide - 1.5 > 0) pieces.push([left, 224 + 22 * row, wide - 1.5, 8, GREEN, 1]); left += wide; });
    ends.push(left + 6);
  });
  const written = rest.written.flatMap((each) => {
    const token = tokenAt(each.y), row = rowAt(each.y), shippedRow = [126, 148, 170].includes(each.y), ruleRow = [232, 254, 276].includes(each.y);
    if ([30, 50, 451].includes(each.y) || (each.y === 78 && each.x !== X_FORM)) return [[each.text, each.x, each.y, each.color, each.alpha, each.align]];
    let alpha = each.alpha, x = each.x;
    if (token >= 0 && (each.x === 28 || each.x === 150)) alpha = part(coming - token);
    else if (token >= 0 && each.x === X_FORM) alpha = part(counting - token);
    else if (token >= 0) x = 168 + (each.x - 168) * grew(chances);
    else if (each.y === 78) alpha = part(counting);
    else if (shippedRow && each.x === 520) alpha = shipping;
    else if (shippedRow && each.x >= 596) x = 596 + (each.x - 596) * grew(shipping);
    else if (ruleRow && each.x === 520) alpha = summing;
    else if (ruleRow) x = ends[(each.y - 232) / 22];
    else if (each.y === 238) alpha = part(listing);
    else if (row >= 0) alpha = part(listing - row);
    return alpha > 0 ? [[each.text, x, each.y + awayOf(alpha), each.color, alpha, each.align]] : [];
  });
  const rects = [...rest.rects.filter((each) => each.y < 400 && each.color !== GREEN).map((each) => [each.x, each.y, each.w * grew(each.color === TRACK ? chances : shipping), each.h, each.color, each.alpha]), ...pieces,
    ...rest.rects.filter((each) => each.y > 400).map((each) => [each.x, each.y, each.w, each.h, each.color, each.alpha])];
  const boxes = rest.boxes.map((each) => { const out = each.y < 400 ? CLOSE_IN * (1 - ease(each.alpha)) : 0; return [each.x - out, each.y - out, each.w + 2 * out, each.h + 2 * out, each.color, each.alpha, each.width]; });
  return [written, rects, boxes, scheduleFor(c).flatMap(([kind, start, box, color]) => ringAt(line, t, kind, start, box, color))];
}

test('in motion the tokens fade and rise into their rows one after another, their bars grow with an ease as their probabilities rise in, and white rings close around the first token', () => {
  // 0.736 seconds in, 1.4 tokens: the first whole, and the second at 0.4 strength 8 * (1 - 4 * 0.4^3) = 5.952 px low,
  // where at rest it stands whole in its row; the third not there yet.
  const coming = inStep('start', 0.736);
  assert.ok(same([textAt(moving(coming), "' access'"), textAt(moving(coming), "' billing'"), textAt(moving(coming), '-1.386'), textAt(moving(coming), "'Billing'"), textAt(drawn(coming), "' billing'")],
    [[[28, 104, 1]], [[28, 133.952, 0.4]], [[150, 133.952, 0.4]], [], [[28, 128, 1]]]), 'the second token rising in');
  // 2.6 seconds in, the bars 0.256 of their widths, 0.400116 * 240 * 0.256 = 24.58312704 for the first, where at rest
  // 0.4 of them, 38.411136; its probability at 168 + 24.58312704 = 192.58312704, at 0.4 strength 5.952 px low, where at
  // rest at 168 + 38.411136 = 206.411136 in its row.
  const growing = inStep('start', 2.6);
  assert.ok(same([barsOf(moving(growing), TRACK)[0], barsOf(drawn(growing), TRACK)[0], textAt(moving(growing), '0.40'), textAt(drawn(growing), '0.40')],
    [[162, 96, 24.58312704], [162, 96, 38.411136], [[192.58312704, 109.952, 0.4]], [[206.411136, 104, 0.4]]]), 'the bars growing');
  // A white ring closes around -0.916 from 1.8 seconds, back from where its 6 characters end at 150: 1.89 seconds in
  // 0.3 closed, 6 * (1 - 4 * 0.3^3) = 5.352 px out; and around 0.40 from 3.3 seconds, where it stands at 162 + 0.400116
  // * 240 + 6 = 264.02784: 3.39 seconds in 0.3 closed.
  assert.ok(same([ringsOf(moving(inStep('start', 1.89))), ringsOf(moving(inStep('start', 3.39)))], [[[103.848, 87.648, 54.504, 24.704, INK, 1, 1.5]], [[255.67584, 87.648, 41.904, 24.704, INK, 1, 1.5]]]), 'the rings around the first token');
  assert.deepEqual([1.79, 2.56, 3.29, 4.06].map((seconds) => ringsOf(moving(inStep('start', seconds)))).concat([drawn(inStep('start', 1.89)).strokes]), [[], [], [], [], []],
    'none before the first comes, between the two, once the last is gone, or at rest');
});

test('the red box closes in around the token that is exactly a label, the bars as shipped grow with an ease as their labels rise in, and rings close around its 0.08 and the 1.00 of billing', () => {
  // 0.7 seconds in, the box at 0.4 strength 6 * (1 - 4 * 0.4^3) = 4.464 px out, where at rest it stands at its place at
  // the same strength; and the heading at 0.4 strength 5.952 px low.
  const boxing = inStep('shipped', 0.7);
  assert.ok(same([boxesOf(moving(boxing)), boxesOf(drawn(boxing)), textAt(moving(boxing), 'as shipped: only a token that is a label'), textAt(drawn(boxing), 'as shipped: only a token that is a label')],
    [[[17.536, 157.536, 92.928, 28.928, RED, 0.4, 1.5]], [[22, 162, 84, 20, RED, 0.4, 1.5]], [[520, 101.952, 0.4]], [[520, 96, 0.4]]]), 'the box closing in');
  // 1.8 seconds in, the bar of billing 220 * 0.256 = 56.32 long, where at rest 88; its name and 1.00 at 0.4 strength
  // 5.952 px low, 1.00 at 590 + 56.32 + 6 = 652.32, where at rest the name stands whole and 1.00 at 684.
  const growing = inStep('shipped', 1.8);
  assert.ok(same([barsOf(moving(growing), RED), barsOf(drawn(growing), RED), textAt(moving(growing), 'billing', X_LABEL), textAt(moving(growing), '1.00'), textAt(drawn(growing), 'billing', X_LABEL), textAt(drawn(growing), '1.00')],
    [[[590, 118, 56.32]], [[590, 118, 88]], [[520, 131.952, 0.4]], [[652.32, 131.952, 0.4]], [[520, 126, 1]], [[684, 126, 0.4]]]), 'the bars as shipped growing');
  // A white ring closes around 0.08 from 1.0 seconds, where it stands at 162 + 0.079978 * 240 + 6 = 187.19472 in the
  // row of the fourth token: 1.09 seconds in 0.3 closed; and a red ring around 1.00 at 816 from 2.6 seconds: 2.69
  // seconds in 0.3 closed.
  assert.ok(same([ringsOf(moving(inStep('shipped', 1.09))), ringsOf(moving(inStep('shipped', 2.69)))], [[[178.84272, 159.648, 41.904, 24.704, INK, 1, 1.5]], [[807.648, 109.648, 41.904, 24.704, RED, 1, 1.5]]]), 'the rings of what shipped');
  assert.deepEqual([0.99, 1.76, 2.59, 3.36].map((seconds) => ringsOf(moving(inStep('shipped', seconds)))).concat([drawn(inStep('shipped', 1.09)).strokes]), [[], [], [], [], []],
    'none before the first comes, between the two, once the last is gone, or at rest');
});

test('the label that each token counts for rises in, one after another, and green rings close around billing in the three rows of its forms', () => {
  // 1.06 seconds in, 1.4 labels: counts for and access whole, and billing for the second token at 0.4 strength 5.952 px
  // low, where at rest it stands whole; the third not there yet.
  const counting = inStep('forms', 1.06);
  assert.ok(same([formsAt(moving(counting)), formsAt(drawn(counting)), textAt(moving(counting), 'counts for')], [[['access', 104, 1], ['billing', 133.952, 0.4]], [['access', 104, 1], ['billing', 128, 1]], [[350, 78, 1]]]),
    'the second label rising in');
  // 0.7 seconds in, half a label: counts for and the label of the first token, access, at 0.5 strength 8 * (1 - 4 *
  // 0.5^3) = 4 px low, where at rest both stand whole.
  const starting = inStep('forms', 0.7);
  assert.ok(same([textAt(moving(starting), 'counts for'), formsAt(moving(starting)), textAt(drawn(starting), 'counts for'), formsAt(drawn(starting))],
    [[[350, 82, 0.5]], [['access', 108, 0.5]], [[350, 78, 1]], [['access', 104, 1]]]), 'the head and the first label rising in together');
  // From 2.6 seconds, 0.25 seconds apart, a green ring closes around billing in the rows of the second, third and
  // fourth tokens, 7 characters: 2.69 seconds in the first 0.3 closed; 3.19 seconds in the first 0.6 gone, the second
  // closed, and the third 0.3 closed.
  assert.ok(same([ringsOf(moving(inStep('forms', 2.69))), ringsOf(moving(inStep('forms', 3.19)))], [[[341.648, 111.648, 60.804, 24.704, GREEN, 1, 1.5]],
    [[347, 117, 50.1, 14, GREEN, 0.4, 1.5], [347, 141, 50.1, 14, GREEN, 1, 1.5], [341.648, 159.648, 60.804, 24.704, GREEN, 1, 1.5]]]), 'the rings around billing');
  assert.deepEqual([ringsOf(moving(inStep('forms', 2.59))), ringsOf(moving(inStep('forms', 3.86))), drawn(inStep('forms', 2.69)).strokes], [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('the labels of the rule rise in as their pieces grow with an ease, the sums are scaled to one with an ease, and rings close around 0.53, 0.54 and access', () => {
  // 0.98 seconds in, the labels of the rule, the heading and the share on labels at 0.4 strength 5.952 px low, billing
  // under the billing of what shipped, which stands whole; and the pieces 0.256 of their widths: billing in three
  // pieces from 590, of 0.250074, 0.200088 and 0.079978 * 220 * 0.256 each less a gap of 1.5, and its sum at 590 +
  // 0.53014 * 56.32 + 6 = 625.8574848 at 0.4 strength 5.952 px low, where at rest at 590 + 0.53014 * 88 + 6 = 642.65232
  // in its row; and the heading likewise.
  const summing = inStep('sums', 0.98);
  assert.ok(same([barsOf(moving(summing), GREEN).slice(0, 3), textAt(moving(summing), '0.53'), textAt(drawn(summing), '0.53'), textAt(moving(summing), 'with the rule: every form, added up'),
    textAt(moving(summing), 'billing', X_LABEL), textAt(moving(summing), 'on labels: 1.00 of what is seen')],
  [[[590, 224, 12.58416768], [604.08416768, 224, 9.76895616], [615.35312384, 224, 3.00436096]], [[625.8574848, 237.952, 0.4]], [[642.65232, 232, 0.4]], [[520, 207.952, 0.4]],
    [[520, 126, 1], [520, 237.952, 0.4]], [[520, 301.952, 0.4]]]), 'the pieces growing');
  // 3.0 seconds in, the sums scaled by 1 + (1 / 0.980242 - 1) * 0.256, the sum of billing at 590 + 0.53014 * 1.00516 *
  // 220 + 6 = 713.23261484, where at rest by 1 + (1 / 0.980242 - 1) * 0.4, at 713.57113569.
  const scaling = inStep('sums', 3.0);
  assert.ok(same([textAt(moving(scaling), '0.53'), textAt(drawn(scaling), '0.53')], [[[713.2326148423332, 232, 1]], [[713.5711356911456, 232, 1]]]), 'the sums scaling');
  // A green ring closes around 0.53 from 1.8 seconds, at 590 + 0.53014 * 220 + 6 = 712.6308: 1.89 seconds in 0.3
  // closed; around 0.54 from 3.7 seconds, at 590 + 0.53014 / 0.980242 * 220 + 6 = 714.98163923: 3.79 seconds in 0.3
  // closed; and a white ring around access, what the most likely token alone said, from 4.0 seconds: 4.09 seconds in
  // 0.3 closed, as the ring around 0.54 is 0.1 gone.
  assert.ok(same([ringsOf(moving(inStep('sums', 1.89))), ringsOf(moving(inStep('sums', 3.79))), ringsOf(moving(inStep('sums', 4.09)))], [[[704.2788, 215.648, 41.904, 24.704, GREEN, 1, 1.5]],
    [[706.629639, 215.648, 41.904, 24.704, GREEN, 1, 1.5]], [[711.981639, 221, 31.2, 14, GREEN, 0.9, 1.5], [341.648, 87.648, 54.504, 24.704, INK, 1, 1.5]]]), 'the rings of the rule');
  assert.deepEqual([1.79, 2.56, 3.69, 4.76].map((seconds) => ringsOf(moving(inStep('sums', seconds)))).concat([drawn(inStep('sums', 1.89)).strokes]), [[], [], [], [], []],
    'none before the first comes, between the first two, once the last is gone, or at rest');
});

test('the answers rise into the table one after another, red rings close around each certain probability as shipped and around none once its row stands, and white rings around set aside and 0.18', () => {
  // 0.5 + 2.6 * 1.4 / 6 seconds in, 1.4 answers: the heading and t1 whole, and t2 at 0.4 strength 5.952 px low, where
  // at rest it stands whole; t3 not there yet.
  const listing = inStep('all', 0.5 + (2.6 * 1.4) / 6);
  assert.ok(same([textAt(moving(listing), 'answer'), textAt(moving(listing), 't1'), textAt(moving(listing), 't2'), textAt(moving(listing), 't3'), textAt(drawn(listing), 't2')],
    [[[28, 238, 1]], [[28, 256, 1]], [[28, 275.952, 0.4]], [], [[28, 270, 1]]]), 'the second answer rising in');
  // Earlier, 0.5 + 2.6 * 0.5 / 6 seconds in, half an answer: the heading and t1 at 0.5 strength 4 px low, where at rest
  // both stand whole.
  const opening = inStep('all', 0.5 + (2.6 * 0.5) / 6);
  assert.ok(same([textAt(moving(opening), 'answer'), textAt(moving(opening), 't1'), textAt(drawn(opening), 'answer'), textAt(drawn(opening), 't1')], [[[28, 242, 0.5]], [[28, 260, 0.5]], [[28, 238, 1]], [[28, 256, 1]]]),
    'the heading rising in with the first answer');
  // From 0.6 + 2.6 * (k + 1) / 6 seconds, once the row of answer k stands: a red ring around 1.00 of t1, back from
  // where it ends at 212, 0.09 seconds later 0.3 closed; around none of t4, 0.09 seconds later 0.3 closed, as the ring
  // of t3 from 1.9 seconds is 0.4333 gone; and from 3.2 and 3.5 seconds white rings around set aside and 0.18 of t5:
  // 3.59 seconds in the first 0.1 gone and the second 0.3 closed.
  const first = 0.6 + 2.6 / 6 + 0.09, fourth = 0.6 + (2.6 * 4) / 6 + 0.09;
  assert.ok(same([ringsOf(moving(inStep('all', first))), ringsOf(moving(inStep('all', fourth))), ringsOf(moving(inStep('all', 3.59)))], [[[178.448, 239.648, 41.904, 24.704, RED, 1, 1.5]],
    [[183.8, 273, 31.2, 14, RED, 1 - (fourth - 1.9 - 0.35) / 0.4, 1.5], [87.648, 281.648, 41.904, 24.704, RED, 1, 1.5]], [[233, 301, 62.7, 14, INK, 0.9, 1.5], [406.448, 295.648, 41.904, 24.704, INK, 1, 1.5]]]),
  'the rings of the table');
  assert.deepEqual([1.03, 4.26].map((seconds) => ringsOf(moving(inStep('all', seconds)))).concat([drawn(inStep('all', 3.59)).strokes]), [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('the results rise in, and rings close around 4 of them certain in red, 0 of them certain in green and 1 set aside in white', () => {
  const shippedLine = 'as shipped: 5 labels, 4 of them certain, and 1 without a label', ruleLine = 'with the rule: 5 labels, 0 of them certain, and 1 set aside';
  assert.ok(same([textAt(moving(inStep('totals', 0.7)), shippedLine), textAt(drawn(inStep('totals', 0.7)), shippedLine), textAt(moving(inStep('totals', 1.6)), ruleLine), textAt(drawn(inStep('totals', 1.6)), ruleLine)],
    [[[28, 391.952, 0.4]], [[28, 386, 0.4]], [[28, 409.952, 0.4]], [[28, 404, 0.4]]]), 'the results rising in, one after the other');
  // A red ring closes around 4 of them certain, where the 22 characters before it end, from 1.1 seconds: 1.19 seconds
  // in 0.3 closed; a green ring around 0 of them certain, where the 25 before it end, from 2.0 seconds: 2.09 seconds in
  // 0.3 closed; and a white ring around 1 set aside, where the 48 before it end, from 2.5 seconds: 2.59 seconds in 0.3
  // closed, as the green ring is 0.6 gone.
  assert.ok(same([ringsOf(moving(inStep('totals', 1.19))), ringsOf(moving(inStep('totals', 2.09))), ringsOf(moving(inStep('totals', 2.59)))], [[[158.248, 369.648, 123.804, 24.704, RED, 1, 1.5]],
    [[177.148, 387.648, 123.804, 24.704, GREEN, 1, 1.5]], [[182.5, 393, 113.1, 14, GREEN, 0.4, 1.5], [322.048, 387.648, 86.004, 24.704, INK, 1, 1.5]]]), 'the rings around the counts');
  assert.deepEqual([1.09, 3.26].map((seconds) => ringsOf(moving(inStep('totals', seconds)))).concat([drawn(inStep('totals', 1.19)).strokes]), [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in the practice variation its lines rise in, and rings close around the cut label in amber and around the token that begins two labels in red', () => {
  const tokensLine = "' bill' billing   ' acc' no label   ' bug' bug   'Access' access   ' account' account", rule = 'practice: a token that begins one label counts for it, and one that begins two counts for neither';
  assert.ok(same([textAt(moving(inStep('practice', 0.8)), tokensLine), textAt(drawn(inStep('practice', 0.8)), tokensLine), textAt(moving(inStep('practice', 0.8)), rule)], [[[28, 351.952, 0.4]], [[28, 346, 0.4]], [[28, 427.952, 0.4]]]),
    'the lines rising in');
  // An amber ring closes around ' bill' billing, at the start of its line, from 1.3 seconds: 1.39 seconds in 0.3
  // closed; and a red ring around ' acc' no label, where the 18 characters before it end, from 1.9 seconds: 1.99
  // seconds in 0.3 closed, as the amber ring is 0.85 gone.
  assert.ok(same([ringsOf(moving(inStep('practice', 1.39))), ringsOf(moving(inStep('practice', 1.99)))], [[[19.648, 329.648, 111.204, 24.704, AMBER, 1, 1.5]],
    [[25, 335, 100.5, 14, AMBER, 0.15, 1.5], [133.048, 329.648, 111.204, 24.704, RED, 1, 1.5]]]), 'the rings of the practice variation');
  assert.deepEqual([1.29, 2.66].map((seconds) => ringsOf(moving(inStep('practice', seconds)))).concat([drawn(inStep('practice', 1.39)).strokes]), [[], [], []], 'none before the first comes, once the last is gone, or at rest');
});

test('in the other runs the rings close only where the captions point, and fewer tokens and answers come over the same time', () => {
  const ringsIn = (name, kind, seconds) => { const c = runNamed(name); return ringsOf(moving(inStepOf(c, kind, seconds), c.of)); };
  const captions = RUNS.slice(1).map((c) => c.line.beats.map((beat) => beat.caption).join(' '));
  for (const [index, phrase] of [[0, "Here that is 2 tokens, 'access' with 0.35 and 'bug' with 0.33. Scaled to one: billing 0.00, access 0.51, bug 0.49."], [0, '2 of the 5 tokens are forms of access and 3 are forms of bug.'],
    [0, 'they add up to one: billing 0.00, access 0.48, bug 0.52. The most likely token alone said access.'], [0, 'As shipped, 0 of 1 labels are certain, and u6 has no label. With the rule, 1 is.'],
    [0, "'bil' begins one label, and counts for billing. 'acc' begins access and account, and counts for neither."], [1, 'Here no token is, so the answer has no label.'], [1, 'Then 1 of the 3 tokens is a form of billing.'],
    [1, 'under the least share of 0.90: the answer is set aside.'], [1, 'and u3 is set aside: the labels hold 0.16 of what is seen.'], [2, 'they add up to one: billing 0.87, access 0.04, bug 0.09.'],
    [2, 'All 3 answers. As shipped, 2 of 2 labels are certain, and v3 has no label. With the rule, none is, and v2 and v3 are set aside: the labels hold 0.18 and 0.00 of what is seen.']]) assert.ok(captions[index].includes(phrase), phrase);
  assert.ok(!captions[2].includes('The most likely token alone'), 'where the most likely token agrees with the rule, the caption does not set it apart');
  // Two exact tokens: white rings around their probabilities, 0.35 at 162 + 0.349938 * 240 + 6 = 251.98512 and 0.33 at
  // 247.17336, 0.3 seconds apart; a red ring around the largest label as shipped, access 0.51 at 590 + 0.514746 * 220 +
  // 6 = 709.24412; green rings around access in the rows of the first and fourth tokens; a green ring around the sum of
  // bug, the largest with the rule, 0.51 at 590 + 0.5099 * 220 + 6 = 708.178, and around it scaled, 0.52; a red ring
  // around none of u6 and a green one around its 1.00 with the rule, back from 352, once its row stands, 3.2 seconds
  // in; and, where the token that begins two labels comes first, an amber ring around 'bil' billing after the 17
  // characters of 'acc' no label and three spaces, and a red ring around 'acc' no label.
  assert.ok(same([ringsIn('two exact tokens', 'shipped', 1.39), ringsIn('two exact tokens', 'shipped', 2.69), ringsIn('two exact tokens', 'forms', 3.19), ringsIn('two exact tokens', 'sums', 1.89),
    ringsIn('two exact tokens', 'sums', 3.79), ringsIn('two exact tokens', 'all', 3.29), ringsIn('two exact tokens', 'practice', 1.39), ringsIn('two exact tokens', 'practice', 1.99)],
  [[[248.98512, 93, 31.2, 14, INK, 0.9, 1.5], [238.82136, 111.648, 41.904, 24.704, INK, 1, 1.5]], [[700.89212, 131.648, 41.904, 24.704, RED, 1, 1.5]],
    [[347, 93, 43.8, 14, GREEN, 0.4, 1.5], [341.648, 159.648, 54.504, 24.704, GREEN, 1, 1.5]], [[699.826, 259.648, 41.904, 24.704, GREEN, 1, 1.5]], [[702.13065, 259.648, 41.904, 24.704, GREEN, 1, 1.5]],
    [[87.648, 253.648, 41.904, 24.704, RED, 1, 1.5], [318.448, 253.648, 41.904, 24.704, GREEN, 1, 1.5]], [[126.748, 329.648, 98.604, 24.704, AMBER, 1, 1.5]],
    [[132.1, 335, 87.9, 14, AMBER, 0.15, 1.5], [19.648, 329.648, 104.904, 24.704, RED, 1, 1.5]]]), 'the rings of two exact tokens');
  // Set aside: no ring around a probability of a token, none being exactly a label, and a red ring around the words
  // that say so; a green ring around billing in the row of the third token; a white ring around set aside in the line
  // on labels, after its 33 characters before; in the table, once its one row stands, a red ring around none and a
  // white one around set aside, 3.2 seconds in, and around its share, 0.16, 3.5 seconds in; and no ring in the practice
  // variation, whose tokens are a whole label and one that begins no label.
  assert.ok(same([ringsIn('set aside', 'shipped', 1.39), ringsIn('set aside', 'shipped', 2.69), ringsIn('set aside', 'forms', 2.69), ringsIn('set aside', 'sums', 1.89), ringsIn('set aside', 'all', 3.29),
    ringsIn('set aside', 'all', 3.59), ringsIn('set aside', 'practice', 1.39), ringsIn('set aside', 'practice', 1.99)],
  [[], [[581.648, 131.648, 199.404, 24.704, RED, 1, 1.5]], [[341.648, 135.648, 60.804, 24.704, GREEN, 1, 1.5]], [[719.548, 279.648, 73.404, 24.704, INK, 1, 1.5]],
    [[87.648, 239.648, 41.904, 24.704, RED, 1, 1.5], [227.648, 239.648, 73.404, 24.704, INK, 1, 1.5]], [[93, 245, 31.2, 14, RED, 0.9, 1.5], [233, 245, 62.7, 14, INK, 0.9, 1.5], [406.448, 239.648, 41.904, 24.704, INK, 1, 1.5]],
    [], []]), 'the rings of an answer set aside');
  // Three tokens come, and their labels, over the same 1.2 and 2.0 seconds as five: 0.96 seconds in, 1.4 tokens, the
  // second at 0.4 strength 5.952 px low, and 0.5 + 2.0 * 1.4 / 3 seconds into the forms the label of the second, no
  // label, likewise; and two answers come into the table over the same 2.6 seconds as six: 2.32 seconds in, 1.4
  // answers, u6 likewise.
  const three_ = runNamed('set aside'), two__ = runNamed('two exact tokens');
  assert.ok(same([textAt(moving(inStepOf(three_, 'start', 0.96), three_.of), "' Sorry'"), formsAt(moving(inStepOf(three_, 'forms', 0.5 + (2.0 * 1.4) / 3), three_.of)), textAt(moving(inStepOf(two__, 'all', 2.32), two__.of), 'u6')],
    [[[28, 133.952, 0.4]], [['no label', 104, 1], ['no label', 133.952, 0.4]], [[28, 275.952, 0.4]]]), 'fewer tokens and answers, over the same time');
  // Where no token is exactly a label, the words that say so rise in as the bars as shipped would grow: 1.8 seconds
  // into what shipped at 0.4 strength 5.952 px low, where at rest they stand in their place at the same strength.
  const none_ = 'no token is a label: no label';
  assert.ok(same([textAt(moving(inStepOf(three_, 'shipped', 1.8), three_.of), none_), textAt(drawn(inStepOf(three_, 'shipped', 1.8), three_.of), none_)], [[[590, 153.952, 0.4]], [[590, 148, 0.4]]]),
    'the words that say there is no label rising in');
  // Agreeing: the most likely token of v1 is a form of billing, the label the rule gives it, so 4.09 seconds into the
  // sums only the green ring around the scaled sum stands, 0.87 at 590 + 0.849948 / 0.979939 * 220 + 6 = 786.81653,
  // closed and 0.1 gone, and no white ring; and its two answers set aside are ringed 0.3 seconds apart: 3.59 seconds
  // into the table the red ring around none of v3 and the white one around set aside of v2, both from 3.2 seconds, 0.1
  // gone, and the ones around set aside of v3 and around 0.18, the share of v2, both from 3.5 seconds, 0.3 closed; and
  // 3.89 seconds in the first two 0.85 gone, the next two 0.1 gone, and the one around 0.00, the share of v3, from 3.8
  // seconds, 0.3 closed.
  assert.ok(same([ringsIn('agreeing', 'sums', 4.09), ringsIn('agreeing', 'all', 3.59), ringsIn('agreeing', 'all', 3.89)], [[[783.81653, 221, 31.2, 14, GREEN, 0.9, 1.5]],
    [[93, 273, 31.2, 14, RED, 0.9, 1.5], [233, 259, 62.7, 14, INK, 0.9, 1.5], [227.648, 267.648, 73.404, 24.704, INK, 1, 1.5], [406.448, 253.648, 41.904, 24.704, INK, 1, 1.5]],
    [[93, 273, 31.2, 14, RED, 0.15, 1.5], [233, 259, 62.7, 14, INK, 0.15, 1.5], [233, 273, 62.7, 14, INK, 0.9, 1.5], [411.8, 259, 31.2, 14, INK, 0.9, 1.5], [406.448, 267.648, 41.904, 24.704, INK, 1, 1.5]]]),
  'the rings where the most likely token agrees, and of two answers set aside');
});

test('the whole picture in motion is the picture at rest moved as the steps say, with every ring where the captions point, in every run', () => {
  // What each run is, worked out by hand: the answer the picture looks at, its number of tokens, the tokens that are
  // exactly a label, the first label that the caption counts and the places of its forms, the answers set aside, and
  // the number of rings.
  const facts = (c) => {
    const given = c.given, focus = focusIn(given), tokens = given.top[focus], counted = given.labels.find((label) => tokens.some(([token]) => formIn(given, token) === label));
    return [c.name, focus, tokens.length, tokens.flatMap(([token], place) => (given.labels.includes(token) ? [place] : [])), counted, tokens.flatMap(([token], place) => (formIn(given, token) === counted ? [place] : [])),
      Object.keys(given.top).filter((name) => ruleIn(given, given.top[name]).soft === null), scheduleFor(c).length];
  };
  assert.deepEqual(RUNS.map(facts), [['the lesson', 't2', 5, [3], 'billing', [1, 2, 3], ['t5'], 22], ['two exact tokens', 'u2', 5, [0, 1], 'access', [0, 3], [], 17], ['set aside', 'u3', 3, [], 'billing', [2], ['u3'], 11],
    ['agreeing', 'v1', 5, [4], 'billing', [0, 1, 4], ['v2', 'v3'], 21]],
    'what each run is');
  let count = 0, ringed = 0, moved = 0;
  for (const c of RUNS) {
    const every = c.name === 'the lesson' ? 0.02 : 0.05;
    for (let step = 0; step * every <= c.line.duration + 1e-9; step += 1) {
      const t = Math.min(step * every, c.line.duration), picture = moving(t, c.of), expected_ = inMotion(c, t);
      assert.ok(same(pictureOf(picture), expected_), `${c.name} at ${t.toFixed(2)}`);
      count += 1;
      if (picture.strokes.length) ringed += 1;
      if (!same(pictureOf(picture), pictureOf(drawn(t, c.of)))) moved += 1;
    }
  }
  assert.equal(count, 1551 + 3 * 621, 'every moment counted');
  assert.ok(ringed > 1160 && moved > 2160, `${ringed} moments with a ring, ${moved} in motion`);
});

test('every step starts and ends on the picture at rest, with no ring, in every run, and the picture at rest never has a ring', () => {
  const calls = new Set();
  for (const c of RUNS) {
    for (const beat of c.line.beats) {
      for (const t of [beat.start, beat.start + beat.duration - 1e-6]) {
        const picture = moving(t, c.of);
        assert.ok(same(pictureOf(picture), pictureOf(drawn(t, c.of))) && picture.strokes.length === 0, `${c.name}, the ${beat.kind} step at ${t.toFixed(2)}`);
        for (const name of picture.calls) calls.add(name);
      }
    }
    for (let t = 0; t <= c.line.duration; t += 0.05) {
      const picture = moving(t, c.of);
      assert.ok(drawn(t, c.of).strokes.length === 0 && picture.written.every((entry) => !/undefined|null|NaN/.test(entry.text) && rightEdge(entry) <= W && entry.y <= H - 4), `${c.name} at ${t.toFixed(2)}`);
      for (const name of picture.calls) calls.add(name);
    }
  }
  assert.deepEqual([...calls].sort(), ['beginPath', 'fillRect', 'fillText', 'measureText', 'rect', 'stroke', 'strokeRect'], 'the calls the picture makes');
});

test('a ring is as wide as its text measures on a canvas that can measure, in the font of the lines, from where the words before it end or back from where it ends', () => {
  // A canvas that measures 7 px a character in the 10.5 px font of the lines and 9 px in any other: the ring around
  // -0.916, 1.89 seconds in, back from where it ends at 150, starts at 150 - 7 * 6 - 3 - 5.352 = 99.648 and is
  // 7 * 6 + 6 + 10.704 = 58.704 px wide; the ring around 4 of them certain, 1.19 seconds into the results, starts at 28
  // + 7 * 22 - 3 - 5.352 = 173.648 and is 7 * 17 + 6 + 10.704 = 135.704 px wide.
  const measuring = (seconds) => {
    const out = recorder();
    let font = '';
    const ctx = new Proxy(out.ctx, { get: (target, key) => (key === 'measureText' ? (text) => ({ width: String(text).length * (font.startsWith('10.5px') ? 7 : 9) }) : target[key]),
      set: (target, key, value) => { if (key === 'font') font = value; target[key] = value; return true; } });
    drawScene(ctx, scene(seconds));
    return out;
  };
  assert.ok(same([ringsOf(measuring(inStep('start', 1.89))), ringsOf(measuring(inStep('totals', 1.19)))], [[[99.648, 87.648, 58.704, 24.704, INK, 1, 1.5]], [[173.648, 369.648, 135.704, 24.704, RED, 1, 1.5]]]), 'the rings measured');
  // Where the canvas cannot measure, 6.3 px a character, counted as a reader counts them: two faces are two characters.
  assert.deepEqual([widthOf({ measureText: (text) => ({ width: text.length * 7 }) }, 'abc'), widthOf({ measureText: () => undefined }, 'abc'), widthOf({ measureText: () => undefined }, '\u{1F600}\u{1F601}'), CHAR],
    [21, 3 * 6.3, 2 * 6.3, 6.3], 'a text is measured by the canvas where it can measure');
});
