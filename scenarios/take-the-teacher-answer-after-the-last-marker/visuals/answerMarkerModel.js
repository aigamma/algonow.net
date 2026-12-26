// The lesson's animation, without a DOM: the same label_shipped, clean, read,
// collect, and short as solution.py (and the clean of the practice answer),
// run on the same twelve outputs (python/fixtures/outputs.json), recorded as a
// trace, laid out on a reading-pace timeline, and turned into a drawable scene
// for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: how many outputs are listed and
// how far each column has come down the rows, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const rows = trace.outputs.length;
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, outputs: trace.outputs, marker: trace.marker, labels: trace.labels,
    shipped: trace.shipped, rule: trace.rule, practice: trace.practice,
    longest: Math.max(...trace.outputs.map((output) => output.length)),
    listed: state('intro', 0.4, 1.8) * rows,
    shippedRows: state('shipped', 0.6, 2.0) * rows,
    lastRows: state('last', 0.6, 1.8) * rows,
    cleanRows: state('clean', 0.6, 1.6) * rows,
    checkRows: state('check', 0.6, 1.8) * rows,
    shippedLine: state('shipped', 3.0, 0.5),
    ruleLine: state('totals', 0.5, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// What the column of the rule shows for one output, and how: the text after the last marker, then the cleaned text, then the label or the reason.
export function ruleText(scene, output, place) {
  const { rule } = output;
  if (scene.lastRows - place <= 0) return null;
  if (rule.from === null) return { text: `set aside: ${rule.reason}`, kind: 'aside' };
  if (scene.checkRows - place > 0) return rule.label === null ? { text: `set aside: ${rule.reason}`, kind: 'aside' } : { text: rule.label, kind: 'label' };
  if (scene.cleanRows - place > 0) return { text: rule.cleaned, kind: 'cleaned' };
  return { text: rule.after, kind: 'after' };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c', STRIP = '#3a4560';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_ID = 28, X_STRIP = 70, STRIP_FULL = 380, X_SHIPPED = 466, X_RULE = 690, ROW_TOP = 78, ROW = 21;
export const rowY = (place) => ROW_TOP + place * ROW;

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
    const appear = clamp01(scene.listed - place);
    if (appear <= 0) return;
    const y = rowY(place);
    say(appear, output.ticket, X_ID, y + 14, DIM);
    // The text as a strip, the part that shipped took in red, and over it the part that the rule takes in green.
    ctx.globalAlpha = appear;
    ctx.fillStyle = STRIP;
    ctx.fillRect(X_STRIP, y + 5, output.length * scale, 10);
    ctx.globalAlpha = 1;
    const took = clamp01(scene.shippedRows - place);
    if (took > 0) {
      ctx.globalAlpha = took;
      ctx.fillStyle = RED;
      ctx.fillRect(X_STRIP + output.shipped.from * scale, y + 5, (output.length - output.shipped.from) * scale, 10);
      ctx.globalAlpha = 1;
      say(took, output.shipped.text, X_SHIPPED, y + 14, output.shipped.known ? INK : RED);
    }
    const takes = clamp01(scene.lastRows - place);
    if (takes > 0 && output.rule.from !== null) {
      ctx.globalAlpha = takes;
      ctx.fillStyle = GREEN;
      ctx.fillRect(X_STRIP + output.rule.from * scale, y + 5, (output.length - output.rule.from) * scale, 10);
      ctx.globalAlpha = 1;
    }
    // A tick at every marker, over the colors.
    ctx.globalAlpha = appear;
    ctx.fillStyle = INK;
    for (const at of output.markers) ctx.fillRect(X_STRIP + at * scale, y + 2, 2, 16);
    ctx.globalAlpha = 1;
    const told = ruleText(scene, output, place);
    if (told) label(ctx, told.text, X_RULE, y + 14, { label: GREEN, aside: DIM, cleaned: INK, after: INK }[told.kind]);
  });

  const { shipped, rule, practice } = scene;
  say(scene.shippedLine, `as shipped, after the first marker: ${shipped.examples} examples with ${shipped.different} different labels, and ${shipped.known} with one of the ${scene.labels.length}`, X_ID, 356, RED);
  say(scene.ruleLine, `with the rule, after the last marker and checked: ${rule.kept} examples with ${rule.different} different labels, and ${rule.rejected} set aside`, X_ID, 374, GREEN);
  say(scene.practiceLine, `practice: with a note under the answer in three more outputs, ${practice.before} of ${practice.outputs} are kept before the change and ${practice.after} after`, X_ID, 392, AMBER);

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
