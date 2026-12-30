// The lesson's animation, without a DOM: the same shingles, Jaccard, and
// first-kept walk as solution.py (and the character shingles of
// practice_answer.py), run on the same records (python/fixtures/records.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. After each rest the figure plays
// two further sets of records (python/fixtures/alternate-inputs.json), so what
// each record is to the first, and how many near-copies go, come from the input.

import { ease, lerp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const round6 = (x) => Number(x.toFixed(6));
// Two decimals the way Python's format prints them: an exact tie such as 0.625
// rounds to the even digit (0.62), where toFixed would give 0.63.
export const f2 = (x) => {
  const scaled = x * 100;
  const floor = Math.floor(scaled);
  if (Math.abs(scaled - floor - 0.5) < 1e-9) return ((floor % 2 === 0 ? floor : floor + 1) / 100).toFixed(2);
  return (Math.round(scaled) / 100).toFixed(2);
};

// words_of from solution.py: lowercase words with punctuation stripped.
export function wordsOf(text) {
  const words = [];
  for (const raw of text.toLowerCase().split(/\s+/)) {
    let word = '';
    for (const character of raw) if (/[\p{L}\p{N}]/u.test(character)) word += character;
    if (word) words.push(word);
  }
  return words;
}

// shingles from solution.py: runs of `size` words, keyed as a joined string.
export function wordShingles(text, size) {
  const words = wordsOf(text);
  const found = new Set();
  for (let start = 0; start <= words.length - size; start += 1) found.add(words.slice(start, start + size).join(' '));
  return found;
}

// shingles from practice_answer.py: runs of `size` characters of the normalized text.
export function charShingles(text, size) {
  const joined = wordsOf(text).join(' ');
  const found = new Set();
  for (let start = 0; start <= joined.length - size; start += 1) found.add(joined.slice(start, start + size));
  return found;
}

export function jaccard(a, b) {
  let shared = 0;
  for (const item of a) if (b.has(item)) shared += 1;
  return shared / (a.size + b.size - shared);
}
const sharedCount = (a, b) => { let n = 0; for (const item of a) if (b.has(item)) n += 1; return n; };

// near_duplicates from solution.py: keep a record unless its best match among
// the kept records reaches the threshold.
export function nearDuplicates(records, shingleFunction, size, threshold) {
  const kept = [];
  const decisions = [];
  for (const record of records) {
    const own = shingleFunction(record.text, size);
    if (!own.size) throw new Error(`${record.id} is too short for shingles of ${size}`);
    let bestId = null;
    let best = 0.0;
    for (const [keptId, other] of kept) {
      const score = jaccard(own, other);
      if (score > best) { bestId = keptId; best = score; }
    }
    if (best >= threshold) decisions.push({ id: record.id, action: 'dropped', match: bestId, score: round6(best) });
    else { kept.push([record.id, own]); decisions.push({ id: record.id, action: 'kept', match: null, score: round6(best) }); }
  }
  return decisions;
}

function pairTable(records, shingleFunction, size, threshold) {
  const sets = {};
  for (const record of records) sets[record.id] = shingleFunction(record.text, size);
  const pairs = [];
  for (let i = 0; i < records.length; i += 1) {
    for (let j = i + 1; j < records.length; j += 1) {
      const a = sets[records[i].id];
      const b = sets[records[j].id];
      const shared = sharedCount(a, b);
      const union = a.size + b.size - shared;
      const score = jaccard(a, b);
      pairs.push({ a: records[i].id, b: records[j].id, shared, union, jaccard: round6(score), flagged: score >= threshold });
    }
  }
  return { sets, pairs };
}

export function buildTrace(data) {
  const { sets, pairs } = pairTable(data.records, wordShingles, data.size, data.threshold);
  const decisions = nearDuplicates(data.records, wordShingles, data.size, data.threshold);
  const chars = pairTable(data.records, charShingles, data.practice_size, data.threshold);
  const charDecisions = nearDuplicates(data.records, charShingles, data.practice_size, data.threshold);
  return {
    records: data.records.map((record) => ({ id: record.id, text: record.text, words: wordsOf(record.text).length, shingles: sets[record.id].size })),
    size: data.size,
    threshold: data.threshold,
    pairs,
    decisions,
    kept: decisions.filter((d) => d.action === 'kept').length,
    practice: { size: data.practice_size, records: data.records.map((record) => ({ id: record.id, shingles: chars.sets[record.id].size })),
      pairs: chars.pairs, decisions: charDecisions, kept: charDecisions.filter((d) => d.action === 'kept').length },
  };
}

// ---------------------------------------------------------------- timeline

const INTRO = 2.5;
const INTRO_LATE_AT = 1.3;
const PAIR_BEAT = 1.8;
// In a pair beat: the marks slide from the pair before, the three bars grow, the division drops in, and then the
// similarity travels from the division to its cell, which fills as it lands.
const SLIDE_FOR = 0.3, BAR_AT = [0.1, 0.2, 0.35], BAR_FOR = 0.4, DIVISION_AT = 0.75;
const FILL_AT = 1.05;
const FILL = 0.5;
// In a decision beat: an outline grows on the cell of each record kept so far, in the order they were kept (the
// comparisons near_duplicates makes); then the outlines other than the highest shrink away, the tag drops in, and the
// last outline goes as it lands. The outlines grow in place rather than travel, so none ever passes over the cell of a
// dropped record, which the walk never compares.
const VISIT_AT = 0.15, VISIT_STEP = 0.3, GROW_FOR = 0.25, SETTLE_FOR = 0.25, TAG_FOR = 0.4;
export const DROP = 8;
const DECISION_BEAT = 1.6;
const OUTRO = 2.0;
const PRACTICE_INTRO = 1.0;
const PRACTICE = 3.5;

const NUMBER = ['zero', 'one', 'two', 'three', 'four', 'five'];
const listOf = (ids) => (ids.length < 3 ? ids.join(' and ') : `${ids.slice(0, -1).join(', ')} and ${ids[ids.length - 1]}`);

// What each record after the first is to it, from their words: 0 the first with one word changed, 1 the first with a
// word in front, 2 a fragment of it, 3 unrelated (no shingle in common). The intro tells them in that order.
export function kindsOf(trace) {
  const first = trace.records[0];
  const base = wordsOf(first.text);
  return trace.records.slice(1).map((record, k) => {
    const own = wordsOf(record.text);
    if (own.length === base.length && own.filter((word, i) => word !== base[i]).length === 1) return { id: record.id, kind: 0, text: `${record.id} is ${first.id} with one word changed` };
    if (own.slice(1).join(' ') === base.join(' ')) return { id: record.id, kind: 1, text: `${record.id} is ${first.id} with "${record.text.split(/\s+/)[0].replace(/[^\p{L}\p{N}]/gu, '')}" in front` };
    if (own.length < base.length && ` ${base.join(' ')} `.includes(` ${own.join(' ')} `)) return { id: record.id, kind: 2, text: `${record.id} is a fragment of ${first.id}` };
    if (!trace.pairs[k].shared) return { id: record.id, kind: 3, text: `${record.id} is unrelated` };
    throw new Error(`${record.id}: the intro cannot tell what it is to ${first.id}`);
  });
}

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const n = trace.records.length;
  const sizes = Object.fromEntries(trace.records.map((record) => [record.id, record.shingles]));
  const kinds = kindsOf(trace);
  const story = [...kinds].sort((one, other) => one.kind - other.kind).map((item) => item.text);
  const keptIds = trace.decisions.filter((d) => d.action === 'kept').map((d) => d.id);
  const droppedIds = trace.decisions.filter((d) => d.action === 'dropped').map((d) => d.id);
  beats.push({ kind: 'intro', start: t, duration: INTRO,
    caption: `${n} support answers. ${story.slice(0, -1).join(', ')}, and ${story[story.length - 1]}. Word shingles: every run of ${trace.size} consecutive words after lowercasing and stripping punctuation; r1 has ${sizes.r1}.`,
    captionLate: `What shipped: exact-match deduplication after normalization. No two texts are identical, so all ${n} survived and the model saw the same answer ${droppedIds.length === 1 ? 'twice' : `${NUMBER[droppedIds.length + 1]} times`}.` });
  t += INTRO;
  trace.pairs.forEach((pair, index) => {
    const verdict = pair.flagged ? `at or above ${f2(trace.threshold)}: near-duplicates` : `below ${f2(trace.threshold)}`;
    beats.push({ kind: 'pair', start: t, duration: PAIR_BEAT, index,
      caption: `${pair.a} and ${pair.b}: ${sizes[pair.a]} and ${sizes[pair.b]} shingles, ${pair.shared} shared, ${pair.union} in the union: ${pair.shared} / ${pair.union} = ${f2(pair.jaccard)}, ${verdict}.` });
    t += PAIR_BEAT;
  });
  trace.decisions.forEach((decision, index) => {
    let caption;
    if (index === 0) caption = `${decision.id}: nothing kept yet, so it is kept.`;
    else if (decision.action === 'dropped') caption = `${decision.id}: its best match among the kept records is ${decision.match} at ${f2(decision.score)}, at or above ${f2(trace.threshold)}: dropped as a near-duplicate of ${decision.match}.`;
    else caption = `${decision.id}: its best match among the kept records scores ${f2(decision.score)}, below ${f2(trace.threshold)}: kept.`;
    beats.push({ kind: 'decision', start: t, duration: DECISION_BEAT, index, caption });
    t += DECISION_BEAT;
  });
  // The fragment stays when it shares too little of the union; one long enough to reach the threshold goes with the
  // near-copies, and a fragment's shingles are all the first record's, so it holds that many of them.
  const fragment = kinds.find((item) => item.kind === 2);
  const first = trace.records[0];
  const held = fragment && trace.pairs.find((pair) => pair.a === first.id && pair.b === fragment.id);
  const why = !fragment ? '' : keptIds.includes(fragment.id) ? `, and the fragment ${fragment.id} stays because it shares too little of the union`
    : `, the fragment ${fragment.id} among them because it holds ${held.shared} of ${first.id}'s ${sizes[first.id]} shingles`;
  beats.push({ kind: 'outro', start: t, duration: OUTRO,
    caption: `Kept ${trace.kept} of ${n}: ${keptIds.join(', ')}. Exact matching had kept all ${n}; the ${NUMBER[droppedIds.length]} near-copies of ${first.id}, ${listOf(droppedIds)}, are gone from the training set${why}.` });
  t += OUTRO;
  beats.push({ kind: 'practice-intro', start: t, duration: PRACTICE_INTRO,
    caption: `Practice variation: shingles of ${trace.practice.size} characters over the normalized text instead of ${trace.size} words, the same Jaccard and the same walk.` });
  t += PRACTICE_INTRO;
  const wordPair = trace.pairs[0];
  const charPair = trace.practice.pairs[0];
  beats.push({ kind: 'practice', start: t, duration: PRACTICE,
    caption: `With character shingles r1 has ${trace.practice.records[0].shingles} shingles instead of ${sizes.r1}, and r1 versus r2 rises from ${f2(wordPair.jaccard)} to ${f2(charPair.jaccard)}: the changed word sits in ${sizes.r1 - wordPair.shared} of r1's ${sizes.r1} word shingles but in only ${trace.practice.records[0].shingles - charPair.shared} of its ${trace.practice.records[0].shingles} character shingles. The same ${trace.practice.kept} records are kept.` });
  t += PRACTICE;
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);
const STAGES = ['intro', 'pair', 'decision', 'outro', 'practice-intro', 'practice'];

// The cells the walk of near_duplicates compares for one record: the pair with each record kept before it, in the
// order they were kept, and the first of them with the highest similarity (the score its caption names).
export function comparedOf(trace, index) {
  const id = trace.records[index].id;
  const cells = trace.decisions.slice(0, index).filter((decision) => decision.action === 'kept')
    .map((decision) => trace.pairs.findIndex((pair) => pair.a === decision.id && pair.b === id));
  let best = null;
  for (const cell of cells) if (best === null || trace.pairs[cell].jaccard > trace.pairs[best].jaccard) best = cell;
  return { cells, best };
}

export function sceneAt(timeline, trace, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const stage = STAGES.indexOf(beat.kind);

  let computed = 0;                       // pairs whose value has appeared
  let current = null;                     // the pair being computed: { index, fill }
  if (beat.kind === 'pair') {
    const fill = easeInOut(ramp(local, FILL_AT, FILL));
    computed = beat.index + (fill >= 1 ? 1 : 0);
    current = { index: beat.index, fill, slide: ramp(local, 0, SLIDE_FOR), bars: BAR_AT.map((at) => ramp(local, at, BAR_FOR)), division: ramp(local, DIVISION_AT, 0.3) };
  } else if (stage > 1) computed = trace.pairs.length;
  let decided = 0;
  let deciding = null;
  if (beat.kind === 'decision') {
    const { cells: compared, best } = comparedOf(trace, beat.index);
    const settleAt = VISIT_AT + compared.length * VISIT_STEP;
    const tagAt = compared.length ? settleAt + (compared.length > 1 ? SETTLE_FOR : 0) : VISIT_AT;
    const fill = easeInOut(ramp(local, tagAt, TAG_FOR));
    decided = beat.index + (fill >= 1 ? 1 : 0);
    const outlines = compared.map((cell, k) => ({ cell, size: ramp(local, VISIT_AT + k * VISIT_STEP, GROW_FOR)
      * (1 - (cell === best ? ramp(local, tagAt + TAG_FOR / 2, TAG_FOR / 2) : ramp(local, settleAt, SETTLE_FOR))) }));
    deciding = { index: beat.index, fill, compared, best, outlines };
  } else if (stage > 2) decided = trace.decisions.length;
  // The rows in play are marked; the marks slide from the rows of the beat before.
  const before = current && trace.pairs[current.index - 1];
  const marks = current ? [['a', 'a'], ['b', 'b']].map(([was, is]) => ({ from: indexOf((before || trace.pairs[current.index])[was]), to: indexOf(trace.pairs[current.index][is]), p: before ? current.slide : 1 }))
    : (deciding ? [{ from: Math.max(0, deciding.index - 1), to: deciding.index, p: deciding.index ? ramp(local, 0, SLIDE_FOR) : 1 }] : []);
  const recordAlpha = (index) => (beat.kind === 'intro' ? easeInOut(ramp(local, 0.1 + index * 0.15, 0.5)) : 1);
  const practiceAlpha = stage >= 4 ? (beat.kind === 'practice-intro' ? 0 : easeInOut(ramp(local, 0.2, 0.9))) : 0;
  const source = practiceAlpha >= 0.5 ? trace.practice : trace;
  const cells = trace.pairs.map((pair, index) => {
    const shown = source.pairs[index];
    return { a: pair.a, b: pair.b, value: shown.jaccard, flagged: shown.flagged, shared: shown.shared, union: shown.union,
      alpha: index < computed ? 1 : (current && current.index === index ? current.fill : 0), current: Boolean(current && current.index === index) };
  });
  const records = trace.records.map((record, index) => {
    const decision = index < decided ? source.decisions[index] : null;
    // the tag of the record being decided drops in before its decision is final
    const dropping = !decision && deciding && deciding.index === index && deciding.fill > 0 ? source.decisions[index] : null;
    return { ...record, shingles: practiceAlpha >= 0.5 ? trace.practice.records[index].shingles : record.shingles, alpha: recordAlpha(index), decision,
      tag: decision || dropping, tagIn: decision ? 1 : (dropping ? deciding.fill : 0),
      highlighted: current ? (trace.pairs[current.index].a === record.id || trace.pairs[current.index].b === record.id) : (deciding ? deciding.index === index : false) };
  });
  const caption = beat.kind === 'intro' && local >= INTRO_LATE_AT ? beat.captionLate : beat.caption;
  return { t, beatIndex, beat: beat.kind, caption, cells, records, computed, decided, current, deciding, marks, practiceAlpha,
    unit: practiceAlpha >= 0.5 ? 'characters' : 'words', size: practiceAlpha >= 0.5 ? trace.practice.size : trace.size, finished: t >= timeline.duration };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', PANEL = '#1e2740', LINE = '#232c40', BG = '#0d1119';
const BLUE = '#5da2ff', GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e06767';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LX = 28, LY = 92, ROW_H = 40;                // the record list
export const MX = 470, MY = 110, CELL = 58;               // the pair matrix (rows r1..r4, columns r2..r5)
export const PX = 700, PY = 300, PW = 176;                // the computation panel
export const COLOR = { ink: INK, panel: PANEL, blue: BLUE, green: GREEN, red: RED };
// Where the cell of a pair stands: rows r1..r4, columns r2..r5.
export const cellAt = (pair) => [MX + (Number(pair.b.slice(1)) - 2) * CELL, MY + (Number(pair.a.slice(1)) - 1) * CELL];

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, Math.max(0, w), h, r);
  else ctx.rect(x, y, Math.max(0, w), h);
}

const indexOf = (id) => Number(id.slice(1)) - 1;

export function drawScene(ctx, scene, trace) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.font = `13px ${MONO}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  // The practice switch: a count, similarity or tag that changes goes up and out, and the new one comes up from below;
  // a text that reads the same in both runs holds still.
  const switching = scene.practiceAlpha;
  const roll = (before, after) => (before === after || switching <= 0 ? { dy: 0, a: 1 }
    : { dy: switching < 0.5 ? -16 * switching : 16 * (1 - switching), a: Math.abs(1 - 2 * switching) });
  const fall = (alpha) => DROP * (1 - ease(alpha));
  const tagOf = (decision) => (decision.action === 'kept' ? 'kept' : `dropped: ${f2(decision.score)} of ${decision.match}`);
  const title = roll(trace.size, trace.practice.size);
  ctx.fillStyle = INK;
  ctx.globalAlpha = title.a;
  ctx.fillText(`near-duplicates: shingles of ${scene.size} ${scene.unit}, Jaccard = shared / union, threshold ${f2(trace.threshold)}`, 28, 36 + title.dy);
  ctx.globalAlpha = 1;

  // The records, with their shingle counts and their decisions. The marks of the rows in play slide from the rows of
  // the beat before; the records drop in at the start, and a tag drops in as its record is decided.
  for (const { from, to, p } of scene.marks) {
    ctx.fillStyle = PANEL;
    rounded(ctx, LX - 8, LY + lerp(from, to, ease(p)) * ROW_H - 14, 430, ROW_H - 4, 5); ctx.fill();
  }
  ctx.font = `11px ${MONO}`;
  scene.records.forEach((record, index) => {
    if (record.alpha <= 0) return;
    const y = LY + index * ROW_H - fall(record.alpha);
    const count = roll(trace.records[index].shingles, trace.practice.records[index].shingles);
    ctx.globalAlpha = record.alpha * count.a;
    ctx.fillStyle = record.highlighted ? INK : DIM;
    ctx.font = `11px ${MONO}`;
    ctx.fillText(`${record.id}  ${record.words} words, ${record.shingles} shingles`, LX, y + count.dy);
    ctx.globalAlpha = record.alpha;
    ctx.fillStyle = DIM;
    ctx.font = `10px ${MONO}`;
    const text = record.text.length > 58 ? `${record.text.slice(0, 57)}…` : record.text;
    ctx.fillText(text, LX, y + 14);
    if (record.tag) {
      const tag = roll(tagOf(trace.decisions[index]), tagOf(trace.practice.decisions[index]));
      ctx.globalAlpha = record.tagIn * tag.a;
      ctx.fillStyle = record.tag.action === 'kept' ? GREEN : RED;
      ctx.font = `10.5px ${MONO}`;
      ctx.textAlign = 'right';
      ctx.fillText(tagOf(record.tag), LX + 418, y - fall(record.tagIn) + tag.dy);
      ctx.textAlign = 'left';
    }
    ctx.globalAlpha = 1;
  });

  // The pair matrix: upper triangle, rows r1..r4 and columns r2..r5.
  const ids = trace.records.map((record) => record.id);
  ctx.font = `11px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.textAlign = 'center';
  for (let column = 1; column < ids.length; column += 1) ctx.fillText(ids[column], MX + (column - 1) * CELL + CELL / 2, MY - 10);
  ctx.textAlign = 'right';
  for (let row = 0; row < ids.length - 1; row += 1) ctx.fillText(ids[row], MX - 8, MY + row * CELL + CELL / 2 + 4);
  scene.cells.forEach((cell, index) => {
    const [x, y] = cellAt(cell);
    ctx.fillStyle = PANEL;
    rounded(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 5); ctx.fill();
    if (cell.alpha <= 0) return;
    ctx.globalAlpha = cell.alpha * 0.22;
    ctx.fillStyle = cell.flagged ? RED : BLUE;
    rounded(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 5); ctx.fill();
    const value = roll(f2(trace.pairs[index].jaccard), f2(trace.practice.pairs[index].jaccard));
    ctx.globalAlpha = value.a;
    ctx.fillStyle = cell.flagged ? RED : INK;
    ctx.font = `13px ${MONO}`;
    ctx.textAlign = 'center';
    if (!cell.current || cell.alpha >= 1) ctx.fillText(f2(cell.value), x + CELL / 2, y + CELL / 2 + 5 + value.dy);   // else it is on its way from the panel
    ctx.globalAlpha = 1;
  });
  // The outline of the pair being scored slides from the cell of the pair before, in reading order.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  if (scene.current) {
    const [x0, y0] = cellAt(trace.pairs[Math.max(0, scene.current.index - 1)]);
    const [x1, y1] = cellAt(trace.pairs[scene.current.index]);
    const p = scene.current.index ? ease(scene.current.slide) : 1;
    rounded(ctx, lerp(x0, x1, p) + 2, lerp(y0, y1, p) + 2, CELL - 4, CELL - 4, 5); ctx.stroke();
  }
  // In the walk an outline grows on each cell near_duplicates compares, and shrinks away when the walk is done with it.
  for (const { cell, size } of scene.deciding ? scene.deciding.outlines : []) {
    if (size <= 0) continue;
    const [x, y] = cellAt(trace.pairs[cell]);
    const side = (CELL - 4) * ease(size);
    rounded(ctx, x + CELL / 2 - side / 2, y + CELL / 2 - side / 2, side, side, Math.min(5, side / 2)); ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.font = `10px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.textAlign = 'left';
  ctx.fillText('red: at or above the threshold', MX, MY + (ids.length - 1) * CELL + 18);

  // The computation panel for the current pair.
  const shown = scene.current ? scene.cells[scene.current.index] : (scene.deciding ? null : null);
  ctx.fillStyle = PANEL;
  rounded(ctx, PX, PY, PW, 150, 6); ctx.fill();
  ctx.strokeStyle = LINE;
  rounded(ctx, PX, PY, PW, 150, 6); ctx.stroke();
  ctx.font = `11px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.fillText('this pair', PX + 12, PY + 20);
  if (shown) {
    const a = scene.records[indexOf(shown.a)];
    const b = scene.records[indexOf(shown.b)];
    const scale = (PW - 24) / Math.max(shown.union, 1);
    const { bars, division, fill } = scene.current;
    // The three bars grow one after another, and the division drops in under them.
    const bar = (y, label, count, color, grown) => {
      if (grown <= 0) return;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.8;
      ctx.fillRect(PX + 12, y, count * scale * ease(grown), 10);
      ctx.globalAlpha = 1;
      ctx.fillStyle = INK;
      ctx.fillText(`${label} ${count}`, PX + 12, y - 4);
    };
    bar(PY + 46, shown.a, a.shingles, BLUE, bars[0]);
    bar(PY + 76, shown.b, b.shingles, BLUE, bars[1]);
    bar(PY + 106, 'shared', shown.shared, GREEN, bars[2]);
    const sum = `${shown.shared} / ${shown.union} = `;
    ctx.fillStyle = shown.flagged ? RED : INK;
    if (division > 0) {
      ctx.globalAlpha = division;
      ctx.fillText(`${sum}${f2(shown.value)}`, PX + 12, PY + 138 - fall(division));
      ctx.globalAlpha = 1;
    }
    // Then the similarity travels from the division to its cell.
    if (fill > 0 && fill < 1) {
      const [x, y] = cellAt(shown);
      ctx.font = `13px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(f2(shown.value), lerp(PX + 12 + (sum.length + 2) * 6.6, x + CELL / 2, fill), lerp(PY + 138, y + CELL / 2 + 5, fill));
      ctx.textAlign = 'left';
      ctx.font = `11px ${MONO}`;
    }
  } else {
    ctx.fillStyle = DIM;
    ctx.fillText(scene.decided ? `kept ${scene.records.filter((r) => r.decision && r.decision.action === 'kept').length} of ${trace.records.length}` : `${scene.computed} of ${trace.pairs.length} pairs scored`, PX + 12, PY + 46);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}
