// The lesson's animation, without a DOM: the same label_of, as_shipped,
// held, soft_label, and top_label as solution.py (and the label_of of the
// practice answer), run on the same answers (python/fixtures/answers.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into
// a drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from
// the real functions, so the picture cannot drift.

import { ease, away, ringsFor, drawRings, CLOSE_IN } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// label_of: the label that a token is a form of, or null: the token without the space around it, and in lower case.
export function labelOf(token, labels) {
  const name = token.trim().toLowerCase();
  return labels.includes(name) ? name : null;
}

// label_of of the practice answer: a token also counts for a label when the label begins with it, unless it begins
// two labels or has nothing in it.
export function labelOfBeginning(token, labels) {
  const name = token.trim().toLowerCase();
  if (name === '') return null;
  let found = null;
  for (const label of labels) {
    if (label.startsWith(name)) {
      if (found !== null) return null;
      found = label;
    }
  }
  return found;
}

// as_shipped: only a token that is exactly a label counts; scaled to add up to one, or null when no token is a label.
export function asShipped(top, labels) {
  const found = {};
  for (const [token, logprob] of top) if (labels.includes(token)) found[token] = Math.exp(logprob);
  let total = 0;
  for (const value of Object.values(found)) total += value;
  if (total === 0) return null;
  const probs = {};
  for (const label of labels) probs[label] = (found[label] ?? 0) / total;
  return probs;
}

// held: the probability that each label holds among the top tokens, all of its forms added up, and what is seen.
export function held(top, labels, labelFor = labelOf) {
  const sums = {};
  for (const label of labels) sums[label] = 0;
  let seen = 0;
  for (const [token, logprob] of top) {
    const chance = Math.exp(logprob);
    seen += chance;
    const label = labelFor(token, labels);
    if (label !== null) sums[label] += chance;
  }
  return [sums, seen];
}

// soft_label: the rule. The probabilities of the labels, adding up to one, and the share of what is seen that the
// labels hold; the probabilities are null when that share is under `least`.
export function softLabel(top, labels, least, labelFor = labelOf) {
  const [sums, seen] = held(top, labels, labelFor);
  let onLabels = 0;
  for (const label of labels) onLabels += sums[label];
  if (seen === 0) return [null, 0];
  const share = onLabels / seen;
  if (onLabels === 0 || share < least) return [null, share];
  const probs = {};
  for (const label of labels) probs[label] = sums[label] / onLabels;
  return [probs, share];
}

// top_label: the label with the largest probability; of equal ones, the first.
export function topLabel(probs) {
  let best = null;
  for (const label of Object.keys(probs)) if (best === null || probs[label] > probs[best]) best = label;
  return best;
}

const six = (value) => Math.round(value * 1e6) / 1e6;
const largest = (probs) => Math.max(...Object.values(probs));
export const CERTAIN = 0.995;

export function buildTrace(data) {
  const { labels, least } = data;
  const shippedTotals = { labels: 0, certain: 0, none: 0 };
  const ruleTotals = { labels: 0, certain: 0, aside: 0 };
  const tickets = Object.keys(data.top).map((name) => {
    const top = data.top[name];
    const shipped = asShipped(top, labels);
    const [sums, seen] = held(top, labels);
    const [probs, share] = softLabel(top, labels, least);
    if (shipped === null) shippedTotals.none += 1;
    else { shippedTotals.labels += 1; if (largest(shipped) > CERTAIN) shippedTotals.certain += 1; }
    if (probs === null) ruleTotals.aside += 1;
    else { ruleTotals.labels += 1; if (largest(probs) > CERTAIN) ruleTotals.certain += 1; }
    return { name, tokens: top.map(([token, logprob]) => ({ token, logprob, chance: six(Math.exp(logprob)), exact: labels.includes(token), label: labelOf(token, labels) })),
      shipped: shipped === null ? null : labels.map((label) => six(shipped[label])), shippedLabel: shipped === null ? null : topLabel(shipped),
      held: labels.map((label) => six(sums[label])), seen: six(seen), share: six(share),
      soft: probs === null ? null : labels.map((label) => six(probs[label])), softLabel: probs === null ? null : topLabel(probs) };
  });
  const four = data.practice.labels;
  const [probs, share] = softLabel(data.practice.cut, four, least, labelOfBeginning);
  return { labels, least, tickets, shipped: shippedTotals, rule: ruleTotals,
    practice: { labels: four, tokens: data.practice.cut.map(([token]) => [token, labelOfBeginning(token, four)]), soft: four.map((label) => six(probs[label])), share: six(share) } };
}

// The answer that the picture looks at closely: the first one whose most likely token is a form of another label
// than the one with the largest sum; the first answer when there is none.
export function focusOf(trace) {
  const found = trace.tickets.find((ticket) => ticket.softLabel !== null && ticket.tokens.length > 0 && ticket.tokens[0].label !== null && ticket.tokens[0].label !== ticket.softLabel);
  return found ?? trace.tickets[0];
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. One answer and its tokens,
// what shipped, the forms, the sums, all the answers, the two results, and
// the practice variation.
const DURATION = { start: 4.4, shipped: 4.4, forms: 4.2, sums: 4.8, all: 4.6, totals: 4.2, practice: 4.4 };
export const two = (value) => value.toFixed(2);
export const three = (value) => value.toFixed(3);
export const listOf = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')}${names.length > 2 ? ',' : ''} and ${names[names.length - 1]}`);
export const quoted = (token) => `'${token}'`;
// The places of the token of the practice variation that is a cut label and of the one that begins two labels, or -1;
// and the lines of the results and the entries of the practice line in parts, so that a ring can name the part it
// closes around and the words before it in its line.
const cutAt = (practice) => practice.tokens.findIndex(([token, label]) => label !== null && token.trim().toLowerCase() !== label);
const neitherAt = (practice) => practice.tokens.findIndex(([token, label]) => label === null && practice.labels.filter((name) => name.startsWith(token.trim().toLowerCase())).length > 1);
const shippedWords = ({ shipped }) => [`as shipped: ${shipped.labels} labels, `, `${shipped.certain} of them certain`, `, and ${shipped.none} without a label`];
const ruleWords = ({ rule }) => [`with the rule: ${rule.labels} labels, `, `${rule.certain} of them certain`, ', and ', `${rule.aside} set aside`];
const entriesOf = ({ practice }) => practice.tokens.map(([token, name]) => `${quoted(token)} ${name === null ? 'no label' : name}`);

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { labels, tickets, shipped, rule, practice } = trace;
  const focus = focusOf(trace);
  const exact = focus.tokens.filter((token) => token.exact);
  const counts = labels.map((label) => focus.tokens.filter((token) => token.label === label).length);
  const total = focus.held.reduce((sum, value) => sum + value, 0);
  const aside = tickets.filter((ticket) => ticket.soft === null);
  const without = tickets.filter((ticket) => ticket.shipped === null);
  const cut = practice.tokens[cutAt(practice)];
  const neither = practice.tokens[neitherAt(practice)];
  push('start', `The teacher's answer to ticket ${focus.name}: the ${focus.tokens.length} most likely tokens where the answer begins, each with its log probability. exp turns ${three(focus.tokens[0].logprob)} into ${two(focus.tokens[0].chance)}.`);
  push('shipped', exact.length ? `As shipped, a token counts only when it is exactly a label. Here that is ${exact.length === 1 ? 'one token' : `${exact.length} tokens`}, ${listOf(exact.map((token) => `${quoted(token.token)} with ${two(token.chance)}`))}. Scaled to one${focus.shipped && Math.max(...focus.shipped) > CERTAIN ? `, the teacher looks certain: ${focus.shippedLabel} ${two(Math.max(...focus.shipped))}` : `: ${labels.map((label, place) => `${label} ${two(focus.shipped[place])}`).join(', ')}`}.`
    : 'As shipped, a token counts only when it is exactly a label. Here no token is, so the answer has no label.');
  const parts = labels.map((label, place) => [label, counts[place]]).filter(([, count]) => count > 0).map(([label, count], place) => `${count}${place === 0 ? ` of the ${focus.tokens.length} tokens` : ''} ${count === 1 ? 'is a form' : 'are forms'} of ${label}`);
  push('forms', `With the rule, the space in front and the capital come off first. Then ${parts.length ? listOf(parts) : 'no token is a form of a label'}.`);
  push('sums', focus.soft ? `The forms of a label are added up: ${labels.map((label, place) => `${label} ${two(focus.held[place])}`).join(', ')}. Divided by their total, ${two(total)}, they add up to one: ${labels.map((label, place) => `${label} ${two(focus.soft[place])}`).join(', ')}.${focus.tokens[0].label !== focus.softLabel ? ` The most likely token alone said ${focus.tokens[0].label}.` : ''}`
    : `The forms of a label are added up: ${labels.map((label, place) => `${label} ${two(focus.held[place])}`).join(', ')}. That is ${two(focus.share)} of what is seen, under the least share of ${two(trace.least)}: the answer is set aside.`);
  push('all', `${tickets.length === 1 ? 'The one answer' : `All ${tickets.length} answers`}. As shipped, ${shipped.certain} of ${shipped.labels} labels are certain${without.length ? `, and ${listOf(without.map((ticket) => ticket.name))} ${without.length === 1 ? 'has' : 'have'} no label` : ''}. With the rule, ${rule.certain === 0 ? 'none is' : `${rule.certain} ${rule.certain === 1 ? 'is' : 'are'}`}${aside.length ? `, and ${listOf(aside.map((ticket) => ticket.name))} ${aside.length === 1 ? 'is' : 'are'} set aside: the labels hold ${listOf(aside.map((ticket) => two(ticket.share)))} of what is seen` : ''}.`);
  push('totals', `As shipped: ${shipped.labels} labels, ${shipped.certain} of them certain. With the rule: ${rule.labels} labels, ${rule.certain} of them certain, and ${rule.aside} set aside. The doubt of the teacher is what a student learns from.`);
  push('practice', `Practice variation: a tokenizer that cuts a label in two.${cut ? ` ${quoted(cut[0])} begins one label, and counts for ${cut[1]}.` : ''}${neither ? ` ${quoted(neither[0])} begins ${listOf(practice.labels.filter((name) => name.startsWith(neither[0].trim().toLowerCase())))}, and counts for neither.` : ''}`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how much of each part is drawn, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const focus = focusOf(trace);
  // Rings close where the captions point: in white around the log probability of the first token once every token
  // stands, and around its probability once the bars have grown; in white around the probability of each token that is
  // exactly a label once its red box has closed in, and in red around the largest label as shipped once its bar has
  // grown, or around the words that say there is none; in green around each form of the first label that the caption
  // counts, once every token has its label; in green around the sum of the label with the largest probability, and
  // around it scaled to one, once each stands still, and in white around what the most likely token alone said, when
  // the caption says it, or around the words set aside, when the answer is set aside; in red around each certain
  // probability as shipped and around none, and in green around each certain probability with the rule, once its row of
  // the table stands, and then in white around set aside and the share on labels of each answer that is set aside; in
  // red, green and white around the certain counts and the answers set aside in the results; and, in the practice
  // variation, in amber around the cut label and in red around the token that begins two labels. Every ring is gone
  // before its step ends. A ring names its text, where its line begins and the words before it in that line, or where
  // its text ends when it stands at the right of its place, and the drawing sizes it.
  const [rings, ring] = ringsFor(beat.kind, local);
  const around = (text, x, y, before = '', right = false) => ({ text: String(text), x, y, before, right });
  const inTurn = (list, of, from, spread, each) => list.forEach((item, order) => ring(...each(item), of, from + (spread * order) / Math.max(1, list.length - 1)));
  const { labels, tickets, practice } = trace, tokens = focus.tokens.map((token, place) => [token, place]);
  const tokenY = (place) => TOKEN_TOP + place * TOKEN_GAP + 4, labelY = (top, place) => top + (place + 1) * LABEL_GAP + 4, rowY = (place) => TABLE_TOP + 18 + place * TABLE_ROW;
  const chanceOf = ([token, place]) => around(two(token.chance), X_BAR + token.chance * BAR_WIDE + 6, tokenY(place));
  ring(around(three(focus.tokens[0].logprob), X_LOG, tokenY(0), '', true), INK, 'start', 1.8);
  ring(chanceOf(tokens[0]), INK, 'start', 3.3);
  inTurn(tokens.filter(([token]) => token.exact), 'shipped', 1.0, 0.3, (each) => [chanceOf(each), INK]);
  if (focus.shipped === null) ring(around('no token is a label: no label', X_LABEL_BAR, SHIPPED_TOP + 2 * LABEL_GAP + 4), RED, 'shipped', 2.6);
  else {
    const best = focus.shipped.indexOf(Math.max(...focus.shipped));
    ring(around(two(focus.shipped[best]), X_LABEL_BAR + focus.shipped[best] * LABEL_WIDE + 6, labelY(SHIPPED_TOP, best)), RED, 'shipped', 2.6);
  }
  const counted = labels.find((label) => focus.tokens.some((token) => token.label === label));
  inTurn(tokens.filter(([token]) => token.label === counted), 'forms', 2.6, 0.5, ([, place]) => [around(counted, X_FORM, tokenY(place)), GREEN]);
  if (focus.soft === null) ring(around('set aside', X_LABEL, RULE_TOP + 4 * LABEL_GAP + 2, `on labels: ${two(focus.share)} of what is seen: `), INK, 'sums', 1.8);
  else {
    const best = focus.soft.indexOf(Math.max(...focus.soft)), sum = focus.tokens.filter((token) => token.label === labels[best]).reduce((all, token) => all + token.chance, 0);
    const total = focus.held.reduce((all, value) => all + value, 0);
    ring(around(two(focus.held[best]), X_LABEL_BAR + sum * LABEL_WIDE + 6, labelY(RULE_TOP, best)), GREEN, 'sums', 1.8);
    ring(around(two(focus.soft[best]), X_LABEL_BAR + (sum / total) * LABEL_WIDE + 6, labelY(RULE_TOP, best)), GREEN, 'sums', 3.7);
    if (focus.tokens[0].label !== focus.softLabel) ring(around(focus.tokens[0].label ?? 'no label', X_FORM, tokenY(0)), INK, 'sums', 4.0);
  }
  tickets.forEach((ticket, place) => {
    const stands = 0.6 + (2.6 * (place + 1)) / tickets.length;
    if (ticket.shipped === null) ring(around('none', X_T_SHIPPED, rowY(place)), RED, 'all', stands);
    else if (Math.max(...ticket.shipped) > CERTAIN) ring(around(two(Math.max(...ticket.shipped)), X_T_SHIPPED_P, rowY(place), '', true), RED, 'all', stands);
    if (ticket.soft !== null && Math.max(...ticket.soft) > CERTAIN) ring(around(two(Math.max(...ticket.soft)), X_T_RULE_P, rowY(place), '', true), GREEN, 'all', stands);
  });
  const aside = tickets.map((ticket, place) => [ticket, place]).filter(([ticket]) => ticket.soft === null);
  inTurn(aside, 'all', 3.2, 0.3, ([, place]) => [around('set aside', X_T_RULE, rowY(place)), INK]);
  inTurn(aside, 'all', 3.5, 0.3, ([ticket, place]) => [around(two(ticket.share), X_T_SHARE, rowY(place), '', true), INK]);
  const [s0, s1] = shippedWords(trace), [r0, r1, r2, r3] = ruleWords(trace), entries = entriesOf(trace);
  ring(around(s1, X_NOTE, 386, s0), RED, 'totals', 1.1);
  ring(around(r1, X_NOTE, 404, r0), GREEN, 'totals', 2.0);
  ring(around(r3, X_NOTE, 404, r0 + r1 + r2), INK, 'totals', 2.5);
  const entryAt = (at, color, start) => { if (at >= 0) ring(around(entries[at], X_NOTE, PRACTICE_Y, entries.slice(0, at).map((entry) => `${entry}   `).join('')), color, 'practice', start); };
  entryAt(cutAt(practice), AMBER, 1.3);
  entryAt(neitherAt(practice), RED, 1.9);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, focus,
    // How many tokens of the answer are on the picture with their log probability, and how far their bars have grown.
    tokens: Math.ceil(state('start', 0.4, 1.2) * focus.tokens.length),
    chances: state('start', 2.2, 1.0),
    // What shipped: a box around a token that is exactly a label, and then the three bars.
    exact: state('shipped', 0.5, 0.5),
    shippedBars: state('shipped', 1.4, 1.0),
    // The rule: the label that each token counts for, the sums of the forms, and the sums scaled to one.
    forms: Math.ceil(state('forms', 0.5, 2.0) * focus.tokens.length),
    sums: state('sums', 0.5, 1.2),
    scaled: state('sums', 2.6, 1.0),
    // How many answers stand in the table.
    rows: Math.ceil(state('all', 0.5, 2.6) * trace.tickets.length),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    // In motion: the rings, and how far the tokens, the labels that they count for, and the answers of the table have
    // come, counted in tokens and in answers.
    motion: { rings, coming: state('start', 0.4, 1.2) * focus.tokens.length, counting: state('forms', 0.5, 2.0) * focus.tokens.length, listing: state('all', 0.5, 2.6) * trace.tickets.length },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// At the left, the tokens of one answer and under them a table of all answers; at the right, the labels of that
// answer as shipped and with the rule.
export const X_NOTE = 28, TOKEN_TOP = 100, TOKEN_GAP = 24, X_LOG = 150, X_BAR = 162, BAR_WIDE = 240, X_FORM = 350, BAR = 8;
export const X_LABEL = 520, X_LABEL_BAR = 590, LABEL_WIDE = 220, SHIPPED_TOP = 100, RULE_TOP = 206, LABEL_GAP = 22;
export const TABLE_TOP = 238, TABLE_ROW = 14, X_T_SHIPPED = 96, X_T_SHIPPED_P = 212, X_T_RULE = 236, X_T_RULE_P = 352, X_T_SHARE = 440, PRACTICE_Y = 346;

// A text's width: measured by the canvas where it can measure, and at 0.6 em of its 10.5 px a character, counted as a
// reader counts them, where it cannot.
export const CHAR = 6.3;
export const widthOf = (ctx, text) => ctx.measureText(text)?.width ?? [...text].length * CHAR;

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function bar(ctx, x, y, width, color) {
  if (width <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(x, y - BAR / 2, width, BAR);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  // In motion a token fades and rises 8 px into its row as it comes, and so do the label that it counts for and an
  // answer of the table; the bars grow, and the sums are scaled, with an ease; the red box closes in from 6 px out; and
  // the headings, the labels, their probabilities and the lines at the foot rise in as they fade in, a probability at
  // the end of a bar moving with its bar. At rest nothing rises, closes in or grows with an ease, and what comes one
  // after another stands whole at once.
  const m = scene.motion, lift = (p) => (m ? away(p) : 0), eased = (p) => (m ? ease(p) : p);
  const rise = (alpha, text, x, y, color, size, align) => say(alpha, text, x, y + lift(alpha), color, size, align);
  const { trace, focus } = scene;
  const { labels, tickets } = trace;
  label_(ctx, 'a label comes in several forms: add them up before you read how sure the teacher was', X_NOTE, 30, INK, 13);
  label_(ctx, `the most likely tokens of answer ${focus.name}, each with its log probability and its probability; and the labels of that answer`, X_NOTE, 50, DIM);

  // The tokens of the answer: the token in quotes, so that a space in front can be seen; its log probability; a bar
  // and a number for its probability; and, with the rule, the label that it counts for.
  label_(ctx, 'token', X_NOTE, TOKEN_TOP - 22, DIM);
  label_(ctx, 'log', X_LOG, TOKEN_TOP - 22, DIM, 10.5, 'right');
  label_(ctx, 'probability', X_BAR, TOKEN_TOP - 22, DIM);
  if (scene.forms > 0) rise(m ? clamp01(m.counting) : 1, 'counts for', X_FORM, TOKEN_TOP - 22, DIM);
  focus.tokens.forEach((token, place) => {
    if (place >= scene.tokens) return;
    const come = m ? clamp01(m.coming - place) : 1, y = TOKEN_TOP + place * TOKEN_GAP;
    rise(come, quoted(token.token), X_NOTE, y + 4, INK);
    rise(come, three(token.logprob), X_LOG, y + 4, DIM, 10.5, 'right');
    if (scene.chances > 0) {
      const wide = token.chance * BAR_WIDE * eased(scene.chances);
      bar(ctx, X_BAR, y, wide, TRACK);
      rise(scene.chances, two(token.chance), X_BAR + wide + 6, y + 4, INK);
    }
    if (token.exact && scene.exact > 0) {
      const out = m ? CLOSE_IN * (1 - ease(scene.exact)) : 0;
      ctx.globalAlpha = scene.exact; ctx.strokeStyle = RED; ctx.lineWidth = 1.5; ctx.strokeRect(X_NOTE - 6 - out, y - 10 - out, 84 + 2 * out, 20 + 2 * out); ctx.globalAlpha = 1;
    }
    if (place < scene.forms) rise(m ? clamp01(m.counting - place) : 1, token.label === null ? 'no label' : token.label, X_FORM, y + 4, token.label === null ? DIM : GREEN);
  });

  // The labels of the answer as shipped: what the exact tokens hold, scaled to one.
  rise(scene.exact, 'as shipped: only a token that is a label', X_LABEL, SHIPPED_TOP - 4, RED);
  if (scene.shippedBars > 0) {
    labels.forEach((name, place) => {
      const y = SHIPPED_TOP + (place + 1) * LABEL_GAP;
      rise(m ? scene.shippedBars : 1, name, X_LABEL, y + 4, DIM);
      if (focus.shipped === null) return;
      const wide = focus.shipped[place] * LABEL_WIDE * eased(scene.shippedBars);
      bar(ctx, X_LABEL_BAR, y, wide, RED);
      rise(scene.shippedBars, two(focus.shipped[place]), X_LABEL_BAR + wide + 6, y + 4, RED);
    });
    if (focus.shipped === null) rise(scene.shippedBars, 'no token is a label: no label', X_LABEL_BAR, SHIPPED_TOP + 2 * LABEL_GAP + 4, RED);
  }

  // The labels of the answer with the rule: a piece of a bar for each form, added up, and then scaled to one.
  rise(scene.sums, 'with the rule: every form, added up', X_LABEL, RULE_TOP - 4, GREEN);
  if (scene.sums > 0) {
    const total = focus.held.reduce((sum, value) => sum + value, 0);
    const scale = focus.soft === null || total === 0 ? 1 : 1 + (1 / total - 1) * eased(scene.scaled);
    labels.forEach((name, place) => {
      const y = RULE_TOP + (place + 1) * LABEL_GAP;
      rise(m ? scene.sums : 1, name, X_LABEL, y + 4, DIM);
      let at = X_LABEL_BAR;
      focus.tokens.forEach((token) => {
        if (token.label !== name) return;
        const wide = token.chance * scale * LABEL_WIDE * eased(scene.sums);
        bar(ctx, at, y, Math.max(0, wide - 1.5), GREEN);
        at += wide;
      });
      const value = focus.soft !== null && scene.scaled >= 1 ? focus.soft[place] : focus.held[place];
      rise(scene.sums, two(value), at + 6, y + 4, GREEN);
    });
    rise(scene.sums, focus.soft === null ? `on labels: ${two(focus.share)} of what is seen: set aside` : `on labels: ${two(focus.share)} of what is seen`, X_LABEL, RULE_TOP + 4 * LABEL_GAP + 2, DIM);
  }

  // The table of all answers: the label and its probability as shipped and with the rule, and the share on labels.
  if (scene.rows > 0) {
    const head = m ? clamp01(m.listing) : 1;
    rise(head, 'answer', X_NOTE, TABLE_TOP, DIM);
    rise(head, 'as shipped', X_T_SHIPPED, TABLE_TOP, RED);
    rise(head, 'with the rule', X_T_RULE, TABLE_TOP, GREEN);
    rise(head, 'on labels', X_T_SHARE, TABLE_TOP, DIM, 10.5, 'right');
  }
  tickets.forEach((ticket, place) => {
    if (place >= scene.rows) return;
    const come = m ? clamp01(m.listing - place) : 1, y = TABLE_TOP + 18 + place * TABLE_ROW;
    const put = (text, x, color, align) => rise(come, text, x, y, color, 10.5, align);
    put(ticket.name, X_NOTE, INK);
    if (ticket.shipped === null) put('none', X_T_SHIPPED, RED);
    else { put(ticket.shippedLabel, X_T_SHIPPED, RED); put(two(Math.max(...ticket.shipped)), X_T_SHIPPED_P, RED, 'right'); }
    if (ticket.soft === null) put('set aside', X_T_RULE, DIM);
    else { put(ticket.softLabel, X_T_RULE, GREEN); put(two(Math.max(...ticket.soft)), X_T_RULE_P, GREEN, 'right'); }
    put(two(ticket.share), X_T_SHARE, DIM, 'right');
  });

  // The practice variation: the tokens of a teacher that cuts a label in two, each with the label that it counts for.
  rise(scene.practiceLine, entriesOf(trace).join('   '), X_NOTE, PRACTICE_Y, AMBER);

  rise(scene.shippedLine, shippedWords(trace).join(''), X_NOTE, 386, RED);
  rise(scene.ruleLine, ruleWords(trace).join(''), X_NOTE, 404, GREEN);
  rise(scene.practiceLine, 'practice: a token that begins one label counts for it, and one that begins two counts for neither', X_NOTE, 422, AMBER);

  // The key.
  bar(ctx, 28, 447, 18, TRACK);
  label_(ctx, 'the probability of a token', 54, 451);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(252, 440, 18, 14);
  label_(ctx, 'exactly a label', 278, 451);
  bar(ctx, 400, 447, 18, RED);
  label_(ctx, 'as shipped', 426, 451);
  bar(ctx, 513, 447, 18, GREEN);
  label_(ctx, 'with the rule', 539, 451);
  bar(ctx, 647, 447, 18, AMBER);
  label_(ctx, 'practice: a cut label', 673, 451);
  // The rings of the scene, over everything: 3 px around what they close around, from 11 px over the foot of its text
  // to 3 px under it, from where the words before it in its line end, or back from where it ends when it stands at the
  // right of its place.
  if (m) {
    ctx.font = `10.5px ${MONO}`;
    drawRings(ctx, m.rings, (each) => { const wide = widthOf(ctx, each.text), left = each.right ? each.x - wide : each.x + widthOf(ctx, each.before); return [left - 3, each.y - 11, wide + 6, 14]; });
  }
}
