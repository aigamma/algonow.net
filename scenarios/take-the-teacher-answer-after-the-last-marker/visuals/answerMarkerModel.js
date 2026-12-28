// The lesson's animation, without a DOM: the same label_shipped, clean, read,
// collect, and short as solution.py (and the clean of the practice answer),
// run on the same twelve outputs (python/fixtures/outputs.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable scene
// for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

import { clamp01, ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// strip, as Python does it: without a value, white space at both ends; with one, the characters of that value.
const stripOf = (text, chars) => {
  let left = 0;
  let right = text.length;
  while (left < right && chars.includes(text[left])) left += 1;
  while (right > left && chars.includes(text[right - 1])) right -= 1;
  return text.slice(left, right);
};
const WHITE = ' \t\n\r\v\f';

// label_shipped: whatever follows the first marker, and the whole output when there is no marker.
export function labelShipped(output, marker) {
  const place = output.indexOf(marker);
  if (place < 0) return stripOf(output, WHITE);
  return stripOf(output.slice(place + marker.length), WHITE);
}

// clean: what follows the marker, without the spaces, line ends, and full stops around it, and in lower case.
export const clean = (after) => stripOf(after, ' .\n').toLowerCase();

// clean, from the practice answer: the first line after the marker that holds any text.
export function cleanFirstLine(after) {
  const lines = stripOf(after, WHITE).split('\n');
  if (lines.length === 1 && lines[0] === '') return '';
  return stripOf(lines[0], ' .').toLowerCase();
}

// read: the label of one output and no reason, or no label and the reason why there is none.
export function read(output, labels, marker, cleaner = clean) {
  const place = output.lastIndexOf(marker);
  if (place < 0) return [null, 'no marker'];
  const label = cleaner(output.slice(place + marker.length));
  if (!labels.includes(label)) return [null, 'not a label'];
  return [label, null];
}

// collect: the [ticket, label] pairs to train on, and the [ticket, reason] pairs that are set aside.
export function collect(outputs, labels, marker, cleaner = clean) {
  const kept = [];
  const rejected = [];
  for (const [ticket, output] of outputs) {
    const [label, reason] = read(output, labels, marker, cleaner);
    if (label === null) rejected.push([ticket, reason]);
    else kept.push([ticket, label]);
  }
  return [kept, rejected];
}

// short: a text on one line, cut to `width` characters.
export function short(text, width) {
  const line = text.split('\n').join(' / ');
  return line.length > width ? `${line.slice(0, width - 3)}...` : line;
}

// A text as Python shows it with repr: in quotes, with a line end written as two signs. (The outputs hold plain characters only.)
export const shown = (text) => `'${text.split('\\').join('\\\\').split('\n').join('\\n')}'`;

export function buildTrace(data) {
  const { marker, labels, outputs, practice } = data;
  const [kept, rejected] = collect(outputs, labels, marker);
  const labelOf = new Map(kept);
  const reasonOf = new Map(rejected);
  const shipped = outputs.map(([, output]) => labelShipped(output, marker));
  const rows = outputs.map(([ticket, output], index) => {
    const places = [];
    for (let place = output.indexOf(marker); place >= 0; place = output.indexOf(marker, place + 1)) places.push(place);
    const from = places.length ? places[places.length - 1] + marker.length : null;
    return {
      ticket, length: output.length, markers: places,
      shipped: { from: places.length ? places[0] + marker.length : 0, text: short(shipped[index], 31), known: labels.includes(shipped[index]) },
      rule: { from, after: from === null ? null : shown(output.slice(from)), cleaned: from === null ? null : clean(output.slice(from)),
        label: labelOf.has(ticket) ? labelOf.get(ticket) : null, reason: reasonOf.has(ticket) ? reasonOf.get(ticket) : null },
    };
  });
  const more = [...outputs, ...practice.more];
  const before = collect(more, labels, marker);
  const after = collect(more, labels, marker, cleanFirstLine);
  return {
    marker,
    labels,
    outputs: rows,
    shipped: { examples: shipped.length, different: new Set(shipped).size, known: shipped.filter((label) => labels.includes(label)).length },
    rule: { kept: kept.length, different: new Set(kept.map(([, label]) => label)).size, rejected: rejected.length },
    practice: { outputs: more.length, before: before[0].length, after: after[0].length, rejected: after[1].length },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The outputs, what shipped, the
// last marker, the cleaning, the check against the labels, the totals, and
// the practice variation.
const DURATION = { intro: 4.4, shipped: 4.6, last: 4.4, clean: 4.2, check: 4.6, totals: 4.2, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { shipped, rule, practice } = trace;
  const twice = trace.outputs.filter((output) => output.markers.length > 1).length;
  const none = trace.outputs.filter((output) => output.markers.length === 0).length;
  const rejected = trace.outputs.filter((output) => output.rule.reason !== null);
  push('intro', `${trace.outputs.length} outputs of the teacher, each drawn as a strip as long as its text. A tick stands where the marker ${trace.marker} stands: twice in ${twice} outputs, and nowhere in ${none}.`);
  push('shipped', `As shipped, whatever follows the first marker is the label, and the whole output when there is no marker: ${shipped.different} different labels, and ${shipped.known} examples with one of the ${trace.labels.length}.`);
  push('last', `The rule takes what follows the last marker. Where the marker stands twice, the piece of the reasoning between the two is left out.`);
  push('clean', 'Spaces, line ends, and full stops around the answer are removed, and capitals become small letters: Account. and ACCOUNT are both account.');
  push('check', `What is left counts only when it is one of the labels: ${rejected.length} outputs are set aside, each with its reason, and never become a label.`);
  push('totals', `With the rule there are ${rule.kept} examples with ${rule.different} different labels, where what shipped wrote ${shipped.examples} examples with ${shipped.different}.`);
  push('practice', `Practice variation: the teacher writes a note under its answer. Of ${practice.outputs} outputs, ${practice.before} are kept before the change, and ${practice.after} after it.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// Motion, in seconds from the start of a step, one output after another. Its strip grows as long as its text, at
// one speed, and each tick stands once the strip has reached it. The part that shipped grows red from the first
// marker to the end, and the text it took leaves the end of the strip for the column of what shipped. A reading
// head runs back from the end of the output to its last marker, as a search from the end does, and then the part
// after the marker grows green. The characters that clean removes fall away and the answer closes up. A word that
// is not a label is struck out and falls away. The lines of totals drop into place.
const GROW_AT = 0.3, GROW_STEP = 0.18, GROW_SPEED = 160;                     // characters a second
const TOOK_AT = 0.3, TOOK_STEP = 0.18, TOOK_FOR = 0.5, MOVE_FOR = 0.6;
const SCAN_AT = 0.3, SCAN_STEP = 0.2, SCAN_LEAST = 0.3, SCAN_SPEED = 220, TAKE_FOR = 0.4, SHOW_FOR = 0.25;
const CLEAN_AT = 0.3, CLEAN_STEP = 0.2, CLEAN_FOR = 0.7;
const CHECK_AT = 0.3, CHECK_STEP = 0.2, CHECK_FOR = 0.6;
export const DROP = 8, GAP = 8, HEAD_H = 22, STRIKE_UNTIL = 0.45, CASE_AT = 0.6;
const CLEANED = ' .\n';

// The text after the last marker as the column shows it, cut where clean cuts it: what is removed before the
// answer (with the opening quote), the answer, and what is removed after it (with the closing quote).
export function piecesOf(after) {
  let left = 0;
  let right = after.length;
  while (left < right && CLEANED.includes(after[left])) left += 1;
  while (right > left && CLEANED.includes(after[right - 1])) right -= 1;
  const inner = (text) => shown(text).slice(1, -1);
  return { head: `'${inner(after.slice(0, left))}`, core: inner(after.slice(left, right)), tail: `${inner(after.slice(right))}'` };
}

// The drawable state at `elapsed` seconds: how far each output has come in
// each step, how many outputs each column holds, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const rows = trace.outputs.map((output, place) => {
    const last = output.markers.length ? output.markers[output.markers.length - 1] : 0;
    const scanAt = SCAN_AT + place * SCAN_STEP;
    const scanFor = SCAN_LEAST + (output.length - last) / SCAN_SPEED;
    const showAt = scanAt + scanFor + (output.rule.from === null ? 0 : TAKE_FOR);
    return {
      grown: state('intro', GROW_AT + place * GROW_STEP, output.length / GROW_SPEED),
      took: state('shipped', TOOK_AT + place * TOOK_STEP, TOOK_FOR),
      moved: state('shipped', TOOK_AT + place * TOOK_STEP + TOOK_FOR, MOVE_FOR),
      head: last,
      scan: state('last', scanAt, scanFor),
      taken: output.rule.from === null ? 0 : state('last', scanAt + scanFor, TAKE_FOR),
      read: state('last', showAt, SHOW_FOR),
      cleaned: state('clean', CLEAN_AT + place * CLEAN_STEP, CLEAN_FOR),
      checked: state('check', CHECK_AT + place * CHECK_STEP, CHECK_FOR),
      pieces: output.rule.from === null ? null : piecesOf(data.outputs[place][1].slice(output.rule.from)),
    };
  });
  const sum = (key) => rows.reduce((total, row) => total + row[key], 0);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, outputs: trace.outputs, marker: trace.marker, labels: trace.labels,
    shipped: trace.shipped, rule: trace.rule, practice: trace.practice, rows,
    longest: Math.max(...trace.outputs.map((output) => output.length)),
    listed: sum('grown'),
    shippedRows: sum('moved'),
    lastRows: sum('read'),
    cleanRows: sum('cleaned'),
    checkRows: sum('checked'),
    shippedLine: state('shipped', 3.5, 0.6),
    ruleLine: state('totals', 0.5, 0.7),
    practiceLine: state('practice', 0.6, 0.7),
    finished };
}

// What the column of the rule shows for one output, and how: the text after the last marker, then the cleaned text, then the label or the reason.
// Between two of these, while an output is cleaned or checked, drawScene shows the change itself.
export function ruleText(scene, output, place) {
  const { rule } = output;
  const row = scene.rows[place];
  if (row.read <= 0) return null;
  if (rule.from === null) return { text: `set aside: ${rule.reason}`, kind: 'aside' };
  if (row.checked >= 1) return rule.label === null ? { text: `set aside: ${rule.reason}`, kind: 'aside' } : { text: rule.label, kind: 'label' };
  if (row.cleaned >= 1) return { text: rule.cleaned, kind: 'cleaned' };
  return { text: rule.after, kind: 'after' };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', STRIP = '#3a4560';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_ID = 28, X_STRIP = 70, STRIP_FULL = 380, X_SHIPPED = 466, X_RULE = 690, ROW_TOP = 78, ROW = 21;
export const rowY = (place) => ROW_TOP + place * ROW;
export const CHAR = 6.3;              // a character of the 10.5 px monospace font, where the context cannot measure one
const FONT = `10.5px ${MONO}`;
export const widthOf = (ctx, text) => { ctx.font = FONT; return ctx.measureText(text)?.width ?? text.length * CHAR; };

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 1;
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const scale = STRIP_FULL / scene.longest;
  label(ctx, 'twelve outputs of the teacher, and where each way finds the label', X_ID, 30, INK, 13);
  label(ctx, 'id', X_ID, 62, DIM);
  label(ctx, 'the output, with its markers', X_STRIP, 62, DIM);
  if (scene.shippedRows > 0) label(ctx, 'as shipped', X_SHIPPED, 62, DIM);
  if (scene.lastRows > 0) label(ctx, 'after the last marker', X_RULE, 62, DIM);

  scene.outputs.forEach((output, place) => {
    const row = scene.rows[place];
    if (row.grown <= 0) return;
    const y = rowY(place);
    const end = X_STRIP + output.length * scale;
    say(clamp01(3 * row.grown), output.ticket, X_ID, y + 14, DIM);
    // The text as a strip, growing to its length as if it were written out; the part that shipped took grows red over
    // it from the first marker, and the part that the rule takes grows green over that from the last one.
    const grown = output.length * scale * ease(row.grown);
    ctx.fillStyle = STRIP;
    ctx.fillRect(X_STRIP, y + 5, grown, 10);
    if (row.took > 0) {
      const from = X_STRIP + output.shipped.from * scale;
      ctx.fillStyle = RED;
      ctx.fillRect(from, y + 5, (end - from) * ease(row.took), 10);
    }
    // The text that shipped as the label leaves the end of the strip for its column.
    if (row.moved > 0) say(clamp01(4 * row.moved), output.shipped.text, lerp(end + GAP, X_SHIPPED, ease(row.moved)), y + 14, output.shipped.known ? INK : RED);
    if (row.taken > 0) {
      const from = X_STRIP + output.rule.from * scale;
      ctx.fillStyle = GREEN;
      ctx.fillRect(from, y + 5, (end - from) * ease(row.taken), 10);
    }
    // A tick at every marker the strip has reached, over the colors.
    ctx.fillStyle = INK;
    for (const at of output.markers) if (at * scale <= grown) ctx.fillRect(X_STRIP + at * scale, y + 2, 2, 16);
    // The reading head, from the end of the output back to its last marker, or to its start when there is none.
    if (row.scan > 0 && row.scan < 1) ctx.fillRect(lerp(end, X_STRIP + row.head * scale, ease(row.scan)), y - 1, 2, HEAD_H);

    const told = ruleText(scene, output, place);
    if (row.pieces && row.cleaned > 0 && row.cleaned < 1) {
      // Clean: what it removes falls away on both sides, and the answer closes up to the left; capitals become small.
      const { head, core, tail } = row.pieces;
      const e = ease(row.cleaned);
      const headWidth = widthOf(ctx, head);
      say(1 - e, head, X_RULE, y + 14 + DROP * e, INK);
      say(1 - e, tail, X_RULE + headWidth + widthOf(ctx, core), y + 14 + DROP * e, INK);
      say(1, row.cleaned < CASE_AT ? core : core.toLowerCase(), lerp(X_RULE + headWidth, X_RULE, e), y + 14, INK);
    } else if (row.pieces && row.checked > 0 && row.checked < 1) {
      // Check: a label turns green where it stands; any other word is struck out, falls away, and gives way to the reason.
      if (output.rule.label !== null) say(1, row.checked < 0.5 ? output.rule.cleaned : output.rule.label, X_RULE, y + 14, row.checked < 0.5 ? INK : GREEN);
      else {
        const word = output.rule.cleaned;
        const strike = ease(clamp01(row.checked / STRIKE_UNTIL));
        const gone = ease(clamp01((row.checked - STRIKE_UNTIL) / (1 - STRIKE_UNTIL)));
        say(1 - gone, word, X_RULE, y + 14 + DROP * gone, INK);
        if (gone < 1) {
          ctx.globalAlpha = 1 - gone;
          ctx.fillStyle = RED;
          ctx.fillRect(X_RULE, y + 10 + DROP * gone, widthOf(ctx, word) * strike, 2);
          ctx.globalAlpha = 1;
        }
        say(clamp01((row.checked - 0.55) / 0.45), `set aside: ${output.rule.reason}`, X_RULE, y + 14, DIM);
      }
    } else if (told) say(row.read, told.text, X_RULE, y + 14, { label: GREEN, aside: DIM, cleaned: INK, after: INK }[told.kind]);
  });

  const { shipped, rule, practice } = scene;
  const drop = (alpha) => DROP * (1 - ease(alpha));
  say(scene.shippedLine, `as shipped, after the first marker: ${shipped.examples} examples with ${shipped.different} different labels, and ${shipped.known} with one of the ${scene.labels.length}`, X_ID, 356 - drop(scene.shippedLine), RED);
  say(scene.ruleLine, `with the rule, after the last marker and checked: ${rule.kept} examples with ${rule.different} different labels, and ${rule.rejected} set aside`, X_ID, 374 - drop(scene.ruleLine), GREEN);
  say(scene.practiceLine, `practice: with a note under the answer in three more outputs, ${practice.before} of ${practice.outputs} are kept before the change and ${practice.after} after`, X_ID, 392 - drop(scene.practiceLine), AMBER);

  // The key.
  let x = X_ID;
  ctx.fillStyle = INK; ctx.fillRect(x + 8, 446, 2, 16);
  label(ctx, 'a marker', x + 26, 458);
  x += 130;
  ctx.fillStyle = RED; ctx.fillRect(x, 449, 18, 10);
  label(ctx, 'taken as the label, as shipped', x + 26, 458);
  x += 260;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 449, 18, 10);
  label(ctx, 'taken by the rule', x + 26, 458);
  ctx.globalAlpha = 1;
}
