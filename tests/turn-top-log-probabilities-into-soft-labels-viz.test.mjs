// The lesson animation must replay the real labels: its trace is compared
// with the fixture the Python suite derives from solution.py,
// practice_answer.py, and starter.py, its timeline must be a reading pace,
// and its scenes must stay consistent at every sampled moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene, labelOf, labelOfBeginning, asShipped, held, softLabel, topLabel, focusOf, two, three, listOf, quoted, CERTAIN,
  X_NOTE, TOKEN_TOP, TOKEN_GAP, X_LOG, X_BAR, BAR_WIDE, X_FORM, BAR, X_LABEL, X_LABEL_BAR, LABEL_WIDE, SHIPPED_TOP, RULE_TOP, LABEL_GAP,
  TABLE_TOP, TABLE_ROW, X_T_SHIPPED, X_T_SHIPPED_P, X_T_RULE, X_T_RULE_P, X_T_SHARE, PRACTICE_Y, W, H } from '../scenarios/turn-top-log-probabilities-into-soft-labels/visuals/softLabelsModel.js';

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
// A context that writes down what is drawn: texts, filled bars, and outlined boxes, with their color.
function recorder() {
  const calls = new Set();
  const written = [];
  const rects = [];
  const boxes = [];
  const state = { globalAlpha: 1 };
  const ctx = new Proxy({}, {
    get: (target, name) => (name === 'canvas' ? { width: W, height: H } : (...args) => {
      calls.add(String(name));
      if (name === 'fillText') written.push({ text: String(args[0]), x: args[1], y: args[2], color: state.fillStyle, alpha: state.globalAlpha, align: state.textAlign });
      if (name === 'fillRect' && state.fillStyle !== BG) rects.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.fillStyle, alpha: state.globalAlpha });
      if (name === 'strokeRect') boxes.push({ x: args[0], y: args[1], w: args[2], h: args[3], color: state.strokeStyle, width: state.lineWidth, alpha: state.globalAlpha });
      return undefined;
    }),
    set: (target, name, value) => { state[name] = value; return true; },
  });
  return { ctx, calls, written, rects, boxes };
}
const drawn = (seconds) => { const out = recorder(); drawScene(out.ctx, scene(seconds)); return out; };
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
  for (let t = 0; t <= timeline.duration; t += 0.7) drawScene(ctx, scene(t));
  written.length = 0;
  drawScene(ctx, scene(timeline.duration));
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
