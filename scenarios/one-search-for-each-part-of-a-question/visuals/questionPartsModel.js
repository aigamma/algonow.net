// The lesson's animation, without a DOM: the same words, match, search,
// take_turns, and by_parts as solution.py (and the above of the practice
// answer), run on the same question and chunks
// (python/fixtures/question.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
import { ease, away, ringsFor, drawRings, CLOSE_IN } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// words: the words of a text as a set, in lower case, without the marks at their ends.
export function words(text) {
  const found = new Set();
  for (const raw of text.toLowerCase().split(/\s+/)) {
    const word = raw.replace(/^[.,?!:;]+|[.,?!:;]+$/g, '');
    if (word !== '') found.add(word);
  }
  return found;
}

// match: the words that two texts share, divided by the square root of the product of their numbers of words.
export function match(query, text) {
  const asked = words(query);
  const there = words(text);
  if (asked.size === 0 || there.size === 0) return 0;
  let shared = 0;
  for (const word of asked) if (there.has(word)) shared += 1;
  return shared / Math.sqrt(asked.size * there.size);
}

// search: the k chunks that match a query best, as [name, match] pairs, the best first; equal matches in the order
// of their names; a chunk without a word in common is left out.
export function search(query, chunks, k) {
  const found = [];
  for (const name of Object.keys(chunks)) {
    const score = match(query, chunks[name]);
    if (score > 0) found.push([name, score]);
  }
  found.sort((first, second) => (second[1] - first[1]) || (first[0] < second[0] ? -1 : (first[0] > second[0] ? 1 : 0)));
  return found.slice(0, k);
}

export const namesOf = (found) => found.map(([name]) => name);

// as_shipped: one search for the whole question.
export const asShipped = (question, chunks, k) => namesOf(search(question, chunks, k));

// take_turns: one name from each list in turn until k are taken or every list is used up; a name that is already
// taken is passed over. Also the number of the list that gave each name.
export function takeTurns(lists, k) {
  const taken = [];
  const givers = [];
  const places = lists.map(() => 0);
  let moved = true;
  while (taken.length < k && moved) {
    moved = false;
    lists.forEach((names, which) => {
      while (places[which] < names.length && taken.includes(names[places[which]])) places[which] += 1;
      if (places[which] < names.length && taken.length < k) {
        taken.push(names[places[which]]);
        givers.push(which);
        places[which] += 1;
        moved = true;
      }
    });
  }
  return { taken, givers };
}

// by_parts: the rule, one search for each part and turns between the results.
export const byParts = (parts, chunks, k) => takeTurns(parts.map((part) => namesOf(search(part, chunks, k))), k).taken;

// answered: how many of the parts have the chunk that answers them among the names.
export const answered = (names, answers) => answers.filter((answer) => names.includes(answer)).length;

// above, from the practice answer: the pairs whose match is at least the floor, in their order.
export const above = (found, least) => found.filter(([, score]) => score >= least);

const six = (value) => Math.round(value * 1e6) / 1e6;

export function buildTrace(data) {
  const { question, parts, answers, room, chunks } = data;
  const lists = parts.map((part) => search(part, chunks, room));
  const { taken, givers } = takeTurns(lists.map(namesOf), room);
  const shipped = asShipped(question, chunks, room);
  const { least } = data.practice;
  const floored = data.practice.parts.map((part) => above(search(part, chunks, room), least));
  return { room, question, parts, answers,
    chunks: Object.keys(chunks).map((name) => ({ name, text: chunks[name], whole: six(match(question, chunks[name])), parts: parts.map((part) => six(match(part, chunks[name]))) })),
    shipped, lists: lists.map((found) => found.map(([name, score]) => [name, six(score)])), taken, givers,
    shippedAnswered: answered(shipped, answers), ruleAnswered: answered(taken, answers),
    practice: { parts: data.practice.parts, least, lists: floored.map((found) => found.map(([name, score]) => [name, six(score)])), taken: takeTurns(floored.map(namesOf), room).taken,
      without: takeTurns(data.practice.parts.map((part) => namesOf(search(part, chunks, room))), room).taken } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The question and its chunks,
// one search for the whole question, the answer that it leaves out, one
// search for each part, the turns, the two results, and the practice variation.
const DURATION = { start: 4.2, shipped: 4.6, miss: 4.2, parts: 4.4, turns: 4.6, totals: 4.2, practice: 4.4 };
export const two = (value) => value.toFixed(2);
export const three = (value) => value.toFixed(3);
export const listOf = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')}${names.length > 2 ? ',' : ''} and ${names[names.length - 1]}`);
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
export const placeWord = (place) => ORDINAL[place] ?? `in place ${place + 1}`;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { parts, answers, chunks, shipped, lists, taken, room, practice } = trace;
  const ranked = [...chunks].filter((chunk) => chunk.whole > 0).sort((first, second) => (second.whole - first.whole) || (first.name < second.name ? -1 : 1));
  const missed = answers.filter((answer) => !shipped.includes(answer));
  const lost = missed.length ? ranked.findIndex((chunk) => chunk.name === missed[0]) : -1;
  const counts = parts.map((part) => words(part).size);
  push('start', `One question in ${parts.length} parts, ${chunks.length} chunks, and room for ${room}. A dot marks the chunk that answers each part: ${listOf(answers)}.`);
  push('shipped', `As shipped, one search for the whole question. ${parts.length === 2 && counts[0] !== counts[1] ? `The ${Math.max(...counts)} words of one part outweigh the ${Math.min(...counts)} of the other. ` : ''}The ${shipped.length === 1 ? 'best match is' : `${shipped.length} best matches are`} ${listOf(shipped)}.`);
  push('miss', missed.length ? `${missed[0]}, the chunk that answers part ${answers.indexOf(missed[0]) + 1}, is ${lost < 0 ? 'not found at all' : `${placeWord(lost)}, at ${three(ranked[lost].whole)}`}. With room for ${room}, the model never sees it.`
    : 'Here one search has the answer of every part among its chunks.');
  push('parts', `With the rule, each part is searched alone. ${lists.map((found, place) => (found.length ? `For part ${place + 1}, ${found[0][0]} matches best, at ${three(found[0][1])}` : `For part ${place + 1} nothing matches`)).join('. ')}. No words of another part dilute a match.`);
  push('turns', `The results take turns: the best of part 1, the best of part 2, and so on, until the room is full: ${listOf(taken)}. A chunk that is already taken is passed over.`);
  push('totals', `As shipped, ${trace.shippedAnswered} of ${parts.length} parts can be answered from the ${room} chunks. With one search for each part, ${trace.ruleAnswered} of ${parts.length}.`);
  push('practice', `Practice variation: a floor of ${two(practice.least)} for a match. A part that the handbook does not answer then gives its turns away: ${practice.taken.length ? listOf(practice.taken) : 'nothing'} in place of ${listOf(practice.without)}.`);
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
  // Rings close where the captions point: white on the part with more words as the bars of the whole question start to
  // grow, when there are two parts of unequal length; white on the dot of the answer that the whole question leaves out,
  // as its box has come; and white on the number of the best match of each part, one after the other, once the bars have
  // grown (not green: green marks a chunk taken in turns, and none is taken yet). A ring stands 3 px around a text at
  // 6.3 px a character, from 11 px over its foot to 3 px under it, and 3 px around a dot.
  const [rings, ring] = ringsFor(beat.kind, local), { parts, chunks, answers, shipped, lists } = trace;
  const counts = parts.map((part) => words(part).size);
  if (parts.length === 2 && counts[0] !== counts[1]) {
    const longer = counts[0] > counts[1] ? 0 : 1, texts = parts.map((part, place) => `part ${place + 1}: ${part}`);
    const before = texts.slice(0, longer).reduce((sum, text) => sum + text.length + 4, 0);
    ring({ box: [X_NOTE + 6.3 * before - 3, 55, 6.3 * texts[longer].length + 6, 14] }, INK, 'shipped', 0.5);
  }
  const lost = chunks.findIndex((chunk) => chunk.name === answers.find((answer) => !shipped.includes(answer)));
  if (lost >= 0) ring({ box: [X_NOTE - 14.5, rowY(lost) - 5.5, 11, 11] }, INK, 'miss', 1.3);
  lists.forEach((found, which) => {
    const place = found.length ? chunks.findIndex((chunk) => chunk.name === found[0][0]) : -1;
    if (place >= 0) ring({ box: [partX(which) + found[0][1] * SCALE + 3, rowY(place) - 7, 37.5, 14] }, INK, 'parts', 1.9 + 0.4 * which);
  });
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // How many chunks stand on the picture.
    rows: Math.ceil(state('start', 0.4, 1.6) * trace.chunks.length),
    // One search for the whole question: the bars, the chunks it takes, and the answer that it leaves out.
    wholeBars: state('shipped', 0.4, 1.2),
    shippedMarks: Math.ceil(state('shipped', 2.0, 1.4) * trace.shipped.length),
    miss: state('miss', 0.5, 0.6),
    // One search for each part: the bars, and then the chunks taken in turns.
    partBars: state('parts', 0.4, 1.4),
    picks: Math.ceil(state('turns', 0.6, 2.6) * trace.taken.length),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    // In motion: how far the rows, the marks of the whole question and the turns have come, one after another, at the pace
    // at which they come at rest; and the rings.
    motion: { rows: state('start', 0.4, 1.6) * trace.chunks.length, marks: state('shipped', 2.0, 1.4) * trace.shipped.length, picks: state('turns', 0.6, 2.6) * trace.taken.length, rings },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A row for each chunk, and three columns of bars: its match for the whole question, and for each part alone.
export const X_NOTE = 28, ROW_TOP = 112, ROW_GAP = 25, BAR = 8, SCALE = 220, X_WHOLE = 140, X_PART = 380, PART_GAP = 260, HEAD = 90, X_ORDER = 46;
export const rowY = (place) => ROW_TOP + place * ROW_GAP;
export const partX = (place) => X_PART + place * PART_GAP;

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
  const { trace } = scene;
  const { parts, answers, chunks, shipped, taken, givers, room, practice } = trace;
  // In motion a text that fades in rises DROP px into its place as it does, a text that comes fades and rises in as it
  // comes, and a bar grows with an ease, where at rest it grows at an even pace.
  const m = scene.motion;
  const rise = (alpha, text, tx, ty, color, size = 10.5, align = 'left') => say(alpha, text, tx, ty + (m ? away(alpha) : 0), color, size, align);
  const come = (p, text, tx, ty, color) => (m ? say(p, text, tx, ty + away(p), color) : label_(ctx, text, tx, ty, color));
  const grow = (p) => (m ? ease(p) : p);
  label_(ctx, 'a question in parts: one search for each part, and turns between the results', X_NOTE, 30, INK, 13);
  label_(ctx, `the question: ${trace.question}`, X_NOTE, 50, DIM);
  label_(ctx, parts.map((part, place) => `part ${place + 1}: ${part}`).join('    '), X_NOTE, 66, DIM);

  // The heads of the columns.
  if (scene.wholeBars > 0) come(scene.wholeBars, 'the whole question', X_WHOLE, HEAD, DIM);
  if (scene.partBars > 0) parts.forEach((part, place) => come(scene.partBars, `part ${place + 1}`, partX(place), HEAD, DIM));

  // Which chunk the whole question leaves out though it answers a part, and its place among the matches.
  const ranked = [...chunks].filter((chunk) => chunk.whole > 0).sort((first, second) => (second.whole - first.whole) || (first.name < second.name ? -1 : 1));
  const missed = answers.find((answer) => !shipped.includes(answer));

  chunks.forEach((chunk, place) => {
    if (place >= scene.rows) return;
    const y = rowY(place);
    // A dot for a chunk that answers a part, and the name of the chunk; in motion they fade and rise into their place as
    // the row comes.
    const p = m ? clamp01(m.rows - place) : 1, lift = m ? away(p) : 0;
    ctx.globalAlpha = p;
    if (answers.includes(chunk.name)) { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(X_NOTE - 9, y + lift, 2.5, 0, Math.PI * 2); ctx.fill(); }
    label_(ctx, chunk.name, X_NOTE, y + 4 + lift, INK);
    ctx.globalAlpha = 1;
    // Its match for the whole question: red, with its place, when one search takes it.
    if (scene.wholeBars > 0 && chunk.whole > 0) {
      const order = shipped.indexOf(chunk.name);
      const marked = order >= 0 && order < scene.shippedMarks;
      const wide = chunk.whole * SCALE * grow(scene.wholeBars);
      bar(ctx, X_WHOLE, y, wide, marked ? RED : TRACK);
      say(scene.wholeBars, three(chunk.whole), X_WHOLE + wide + 6, y + 4, marked ? RED : INK);
      if (marked) come(m ? clamp01(m.marks - order) : 1, `#${order + 1}`, X_WHOLE + wide + X_ORDER, y + 4, RED);
      if (chunk.name === missed && scene.miss > 0) {
        ctx.globalAlpha = scene.miss;
        ctx.strokeStyle = RED;
        ctx.lineWidth = 1.5;
        // In motion the box closes in from CLOSE_IN px out as it fades in, and its words rise in.
        const out = m ? CLOSE_IN * (1 - ease(scene.miss)) : 0;
        ctx.strokeRect(X_WHOLE - 4 - out, y - 9 - out, wide + 8 + 2 * out, 18 + 2 * out);
        label_(ctx, `#${ranked.findIndex((entry) => entry.name === missed) + 1}: left out`, X_WHOLE + wide + X_ORDER, y + 4 + (m ? away(scene.miss) : 0), RED);
        ctx.globalAlpha = 1;
      }
    }
    // Its match for each part alone: green, with the number of its turn, when the turns take it from that part.
    if (scene.partBars > 0) {
      parts.forEach((part, which) => {
        if (chunk.parts[which] <= 0) return;
        const turn = taken.indexOf(chunk.name);
        const marked = turn >= 0 && turn < scene.picks && givers[turn] === which;
        const wide = chunk.parts[which] * SCALE * grow(scene.partBars);
        bar(ctx, partX(which), y, wide, marked ? GREEN : TRACK);
        say(scene.partBars, three(chunk.parts[which]), partX(which) + wide + 6, y + 4, marked ? GREEN : INK);
        if (marked) come(m ? clamp01(m.picks - turn) : 1, `#${turn + 1}`, partX(which) + wide + X_ORDER, y + 4, GREEN);
      });
    }
  });

  // The practice variation: the floor, as a line in the column of each part. In motion it grows down its column from the
  // top as it fades in, and its words rise in.
  if (scene.practiceLine > 0) {
    ctx.globalAlpha = scene.practiceLine;
    const top = ROW_TOP - 14, front = top + (rowY(chunks.length - 1) + 14 - top) * (m ? ease(scene.practiceLine) : 1);
    parts.forEach((part, which) => {
      const at = partX(which) + practice.least * SCALE;
      // A piece of the line between every two rows, so that it runs through no bar and no number.
      for (let gap = 0; gap <= chunks.length; gap += 1) {
        ctx.strokeStyle = AMBER;
        ctx.lineWidth = 1.5;
        const from = gap === 0 ? top : rowY(gap - 1) + 8;
        if (from >= front) break;
        ctx.beginPath();
        ctx.moveTo(at, from);
        ctx.lineTo(at, Math.min(front, gap === chunks.length ? rowY(chunks.length - 1) + 14 : rowY(gap) - 8));
        ctx.stroke();
      }
      label_(ctx, `floor ${two(practice.least)}`, at + 6, HEAD + (m ? away(scene.practiceLine) : 0), AMBER);
    });
    ctx.globalAlpha = 1;
  }

  rise(scene.shippedLine, `as shipped: ${shipped.join(', ')}: ${trace.shippedAnswered} of ${parts.length} parts can be answered`, X_NOTE, 386, RED);
  rise(scene.ruleLine, `with the rule: ${taken.join(', ')}: ${trace.ruleAnswered} of ${parts.length} parts can be answered`, X_NOTE, 404, GREEN);
  rise(scene.practiceLine, `practice: with a floor of ${two(practice.least)}, a part that nothing answers gives its turns away: ${practice.taken.length ? practice.taken.join(', ') : 'nothing is taken'}`, X_NOTE, 422, AMBER);

  // The key.
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(32, 447, 2.5, 0, Math.PI * 2);
  ctx.fill();
  label_(ctx, 'answers a part', 42, 451);
  bar(ctx, 160, 447, 18, TRACK);
  label_(ctx, 'a match', 186, 451);
  bar(ctx, 256, 447, 18, RED);
  label_(ctx, 'taken as shipped', 282, 451);
  bar(ctx, 414, 447, 18, GREEN);
  label_(ctx, 'taken in turns', 440, 451);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(562, 439);
  ctx.lineTo(562, 455);
  ctx.stroke();
  label_(ctx, 'practice: a floor', 572, 451);
  // The rings of the scene, over everything.
  if (m) drawRings(ctx, m.rings, (each) => each.box);
}
