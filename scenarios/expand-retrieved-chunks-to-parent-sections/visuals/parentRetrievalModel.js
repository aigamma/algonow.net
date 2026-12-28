// The lesson's animation, without a DOM: the same best_hits, sentences_only,
// parent_sections, whole_sections, and measure as solution.py (and the
// practice answer's sections_by_total), run on the same help center and hits
// (python/fixtures/help-center.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

import { ease, lerp, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// best_hits from solution.py. Array.prototype.sort is stable, like Python's sorted, so hits with
// equal scores keep the order they came in.
export const bestHits = (hits, k) => [...hits].sort((a, b) => b[2] - a[2]).slice(0, k);

// sentences_only from solution.py: what shipped.
export const sentencesOnly = (hits, sections, k) => bestHits(hits, k).map(([name, index]) => sections[name][index]);

// parent_sections from solution.py: the sections of the k best hits, each once, in the order of
// its best hit, with the ranks of the hits that point at it. A Map keeps its keys in the order
// they arrived, as a Python dictionary does.
export function parentSections(hits, k) {
  const found = new Map();
  bestHits(hits, k).forEach(([name], place) => {
    if (!found.has(name)) found.set(name, []);
    found.get(name).push(place + 1);
  });
  return [...found.entries()];
}

// whole_sections from solution.py: every sentence of those sections, section by section.
export const wholeSections = (hits, sections, k) => parentSections(hits, k).flatMap(([name]) => sections[name]);

// measure from solution.py: the words in a context, and the sentences of the answer's section it holds.
export function measure(context, sections, answer) {
  const words = context.join(' ').split(/\s+/).filter((word) => word.length > 0).length;
  return { words, held: sections[answer].filter((sentence) => context.includes(sentence)).length };
}

// sections_by_total from practice_answer.py: ordered by the total score of their hits.
export function sectionsByTotal(hits, k) {
  const totals = new Map();
  for (const [name, , score] of bestHits(hits, k)) totals.set(name, (totals.get(name) ?? 0) + score);
  return [...totals.entries()].sort((a, b) => b[1] - a[1]);
}

export function buildTrace(data) {
  const { sections, hits, answer, k } = data;
  const shipped = sentencesOnly(hits, sections, k);
  const whole = wholeSections(hits, sections, k);
  const side = (context) => ({ sentences: context.length, ...measure(context, sections, answer) });
  return {
    question: data.question, answer, steps: sections[answer].length, k,
    hits: bestHits(hits, k).map(([section, index, score], place) => ({ rank: place + 1, section, index, score: score.toFixed(2) })),
    shipped: side(shipped),
    sections: parentSections(hits, k).map(([section, ranks]) => ({ section, ranks, sentences: sections[section].length })),
    whole: side(whole),
    practice: sectionsByTotal(hits, k).map(([section, total]) => ({ section, total: total.toFixed(2) })),
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The help center, the hits,
// what shipped sent, the sections of the hits, the sections sent whole, and
// the practice variation.
const DURATION = { intro: 4.0, hits: 4.6, shipped: 4.4, parents: 4.8, whole: 4.4, practice: 4.6 };

const listed = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);
// A list whose items may hold an "and" of their own is set off with semicolons.
const listedGroups = (values) => (values.length === 1 ? String(values[0]) : `${values.slice(0, -1).join('; ')}; and ${values[values.length - 1]}`);

export function buildTimeline(trace, data) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { hits, shipped, whole, practice } = trace;
  const names = Object.keys(data.sections);
  const total = names.reduce((sum, name) => sum + data.sections[name].length, 0);
  const sent = new Set(hits.filter((hit) => hit.section === trace.answer).map((hit) => hit.index));
  const missing = data.sections[trace.answer].map((_, index) => index + 1).filter((step) => !sent.has(step - 1));
  const bySection = trace.sections.map((entry) => `${listed(entry.ranks.map((rank) => hits[rank - 1].score))} in ${entry.section}`);
  const from = trace.sections.map((entry) => `${entry.section} from ${entry.ranks.length > 1 ? 'hits' : 'hit'} ${listed(entry.ranks)}`);
  push('intro', `A help center of ${names.length} sections, indexed sentence by sentence: ${total} small chunks. The question is: ${trace.question} The whole answer is the ${trace.answer} section, ${trace.steps} steps.`);
  push('hits', `The retriever's ${trace.k} best hits, by score: ${listedGroups(bySection)}. Each hit is one sentence.`);
  push('shipped', `What shipped sent those ${shipped.sentences} sentences alone: ${shipped.words} words, with ${shipped.held} of the ${trace.steps} steps of the answer. ${missing.length === 1 ? 'Step' : 'Steps'} ${listed(missing)} ${missing.length === 1 ? 'is' : 'are'} missing.`);
  push('parents', `Now look up the section of each hit, and keep every section once, in the order of its best hit: ${listedGroups(from)}.`);
  push('whole', `Send those sections whole: ${whole.sentences} sentences, ${whole.words} words, with ${whole.held} of the ${trace.steps} steps of the answer. The price is ${(whole.words / shipped.words).toFixed(1)} times the words.`);
  push('practice', `Practice variation: order the sections by the total score of their hits. Then ${practice[0].section}, with ${practice[0].total}, comes before ${practice[1].section}, with ${practice[1].total}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const HIT_FROM = 0.5, HIT_EVERY = 0.9;            // each hit in turn
const PARENT_FROM = 0.6, PARENT_EVERY = 1.1;      // each section in turn

// The drawable state at `elapsed` seconds: which sections are on show, which
// sentences are marked as hits, as sent alone, or as sent with their section,
// and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const names = Object.keys(data.sections);
  const shown = beatIndex > 0 ? names.length : (local >= 0.4 ? Math.min(names.length, Math.floor((local - 0.4) / 0.9) + 1) : 0);
  const hitAlpha = (rank) => state('hits', HIT_FROM + (rank - 1) * HIT_EVERY, 0.4);
  // Each hit's outline flies from its line on the left to its sentence on the right.
  const hitFly = (rank) => state('hits', HIT_FROM + (rank - 1) * HIT_EVERY, 0.7);
  const shippedAlpha = state('shipped', 0.5, 0.6);
  const wholeAlpha = state('whole', 0.5, 0.8);

  const sections = names.map((name, place) => {
    const order = trace.sections.findIndex((entry) => entry.section === name);
    return { name, isAnswer: name === trace.answer, shown: place < shown, place: order < 0 ? null : order + 1,
      enter: state('intro', 0.4 + place * 0.9, 0.5),
      placeAlpha: order < 0 ? 0 : state('parents', PARENT_FROM + order * PARENT_EVERY, 0.5),
      bracket: order < 0 ? 0 : state('parents', PARENT_FROM + order * PARENT_EVERY, 0.8),
      total: (trace.practice.find((entry) => entry.section === name) || {}).total,
      totalBar: state('practice', 1.0 + place * 0.3, 0.8),
      sentences: data.sections[name].map((text, index) => {
        const hit = trace.hits.find((each) => each.section === name && each.index === index);
        return { text, hitRank: hit ? hit.rank : null, hitAlpha: hit ? hitAlpha(hit.rank) : 0, hitFly: hit ? hitFly(hit.rank) : 0, shipped: hit ? shippedAlpha : 0, whole: order < 0 ? 0 : wholeAlpha };
      }) };
  });
  // Sent whole, the green shade sweeps across each sentence of the sections that are sent, from the top down.
  let row = 0;
  for (const section of sections) for (const sentence of section.sentences) { sentence.sweep = section.place === null ? 0 : state('whole', 0.5 + row * 0.06, 0.5); row += 1; }
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, question: trace.question, steps: trace.steps, k: trace.k, sections,
    hits: trace.hits.map((hit) => ({ ...hit, alpha: hitAlpha(hit.rank) })),
    shipped: { ...trace.shipped, alpha: state('shipped', 1.4, 0.5), bar: state('shipped', 1.6, 0.9), steps: [0, 1, 2, 3].map((step) => state('shipped', 1.9 + step * 0.2, 0.4)) },
    whole: { ...trace.whole, alpha: state('whole', 1.6, 0.5), bar: state('whole', 1.7, 0.9), steps: [0, 1, 2, 3].map((step) => state('whole', 2.0 + step * 0.2, 0.4)) },
    practice: finished ? 1 : state('practice', 0.6, 0.5), practiceTrace: trace.practice, finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', LINE = '#232c40', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const LEFT = 28, RIGHT = 352, TEXT_X = 406;
export const TOP = 92, ROW = 19, HEAD = 20, GAP = 12;
export const WORD = 2.5;                                       // a count of words as a bar: 2.5 px a word
export const STEP_BOX = 10, STEP_GAP = 6;                      // a step of the answer as a box, filled when the context holds it
export const BRACKET_X = TEXT_X - 12;                          // a section that is sent whole: a green bracket down its rows
export const TOTAL = { x: 600, per: 120 };                     // practice: a section's total score as a bar on its heading row
// The box of the line of a hit on the left, where its outline sets out from.
export const hitBox = (place) => ({ x: LEFT - 6, y: TOP + place * 22, w: RIGHT - LEFT - 20, h: 18 });

export const ordinal = (place) => `${place}${place % 100 >= 11 && place % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][place % 10] ?? 'th')}`;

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
  label(ctx, 'match on single sentences, and send the sections they come from', LEFT, 36, INK, 13);
  label(ctx, `question: ${scene.question}`, LEFT, 60, INK, 11.5);

  // The help center, section by section, one sentence to a row; a section slides in from the right.
  label(ctx, 'the help center, one sentence to a chunk', RIGHT, TOP - 12);
  let y = TOP;
  const flights = [];
  for (const section of scene.sections) {
    if (!section.shown) { y += HEAD + section.sentences.length * ROW + GAP; continue; }
    const top = y;
    const slide = 30 * (1 - ease(section.enter));
    ctx.globalAlpha = Math.max(section.enter, 0.01);
    label(ctx, section.name, RIGHT + slide, y + 12, INK, 11.5);
    ctx.globalAlpha = 1;
    if (section.totalBar > 0 && section.total !== undefined) {
      ctx.fillStyle = AMBER;
      ctx.fillRect(TOTAL.x, y + 5, Number(section.total) * TOTAL.per * ease(section.totalBar), 6);
    }
    if (section.isAnswer) label(ctx, `the answer: ${scene.steps} steps`, RIGHT + 8 + section.name.length * 6.9, y + 12);
    if (section.placeAlpha > 0) {
      ctx.globalAlpha = section.placeAlpha;
      label(ctx, `sent ${ordinal(section.place)}`, W - LEFT, y + 12, GREEN, 10.5, 'right');
      ctx.globalAlpha = 1;
    }
    y += HEAD;
    for (const sentence of section.sentences) {
      const sentAlone = sentence.shipped > 0.5;
      const sentWhole = sentence.whole > 0.5;
      if (sentence.sweep > 0) {
        ctx.globalAlpha = 0.18;
        ctx.fillStyle = GREEN;
        ctx.fillRect(TEXT_X - 6, y, (W - LEFT - TEXT_X + 6) * ease(sentence.sweep), ROW - 3);
        ctx.globalAlpha = 1;
      }
      if (sentence.hitAlpha > 0) {
        ctx.globalAlpha = sentence.hitAlpha;
        if (sentence.hitFly >= 1) {
          label(ctx, `hit ${sentence.hitRank}`, RIGHT, y + 12, AMBER);
          ctx.strokeStyle = AMBER;
          ctx.strokeRect(TEXT_X - 6.5, y - 0.5, W - LEFT - TEXT_X + 6, ROW - 2);
        } else flights.push([sentence, y]);
        ctx.globalAlpha = 1;
      }
      ctx.globalAlpha = Math.max(section.enter, 0.01);
      label(ctx, sentence.text, TEXT_X + slide, y + 12, sentAlone || sentWhole || sentence.hitAlpha > 0.5 ? INK : DIM);
      ctx.globalAlpha = 1;
      y += ROW;
    }
    // A section that is sent whole: a green bracket grows down its sentences, under its heading.
    if (section.bracket > 0) {
      ctx.fillStyle = GREEN;
      ctx.fillRect(BRACKET_X, top + HEAD - 1, 2, (y - top - HEAD - 1) * ease(section.bracket));
    }
    y += GAP;
  }
  // A hit's outline on its way, from the hit's line on the left to its sentence on the right.
  for (const [sentence, row] of flights) {
    const from = hitBox(sentence.hitRank - 1);
    const to = { x: TEXT_X - 6.5, y: row - 0.5, w: W - LEFT - TEXT_X + 6, h: ROW - 2 };
    const q = ease(sentence.hitFly);
    ctx.globalAlpha = sentence.hitAlpha;
    ctx.strokeStyle = AMBER;
    ctx.strokeRect(lerp(from.x, to.x, q), lerp(from.y, to.y, q), lerp(from.w, to.w, q), lerp(from.h, to.h, q));
    ctx.globalAlpha = 1;
  }

  // The hits, best first, and what each way of building the context sends.
  if (scene.hits[0].alpha > 0) label(ctx, `the ${scene.k} best hits`, LEFT, TOP - 12);
  scene.hits.forEach((hit, place) => {
    if (hit.alpha <= 0) return;
    ctx.globalAlpha = hit.alpha;
    label(ctx, `${hit.rank}  ${hit.score}  ${hit.section} [${hit.index}]`, LEFT, TOP + 12 + place * 22, INK);
    ctx.globalAlpha = 1;
  });
  const say = (alpha, text, yy, color) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label(ctx, text, LEFT, yy, color);
    ctx.globalAlpha = 1;
  };
  const { shipped, whole } = scene;
  say(shipped.alpha, `what shipped: ${shipped.sentences} sentences alone`, 216, AMBER);
  say(shipped.alpha, `${shipped.words} words, ${shipped.held} of ${scene.steps} steps of the answer`, 234, AMBER);
  say(whole.alpha, `their sections: ${whole.sentences} sentences`, 272, GREEN);
  say(whole.alpha, `${whole.words} words, ${whole.held} of ${scene.steps} steps of the answer`, 290, GREEN);
  // The words as a bar that grows, and the steps of the answer as boxes, filled when the context holds them.
  for (const [counts, y0, color] of [[shipped, 240, AMBER], [whole, 296, GREEN]]) {
    if (counts.bar > 0) { ctx.fillStyle = color; ctx.fillRect(LEFT, y0, counts.words * WORD * ease(counts.bar), 6); }
    counts.steps.forEach((p, step) => {
      if (p <= 0) return;
      const x = LEFT + 250 + step * (STEP_BOX + STEP_GAP);
      ctx.strokeStyle = color;
      ctx.strokeRect(x + 0.5, y0 - 1.5, STEP_BOX - 1, STEP_BOX - 1);
      if (step < counts.held) {
        const side = (STEP_BOX - 2) * ease(p);
        ctx.fillStyle = color;
        ctx.fillRect(x + STEP_BOX / 2 - side / 2, y0 - 1 + (STEP_BOX - 2) / 2 - side / 2, side, side);
      }
    });
  }
  if (scene.practice > 0) {
    const practice = scene.practiceTrace;
    say(scene.practice, 'practice: order by total score', 328, AMBER);
    say(scene.practice, practice.map((entry) => `${entry.section} ${entry.total}`).slice(0, 2).join(', '), 346, AMBER);
  }

  // The key.
  ctx.strokeStyle = LINE;
  ctx.beginPath(); ctx.moveTo(LEFT, 420.5); ctx.lineTo(W - LEFT, 420.5); ctx.stroke();
  ctx.strokeStyle = AMBER; ctx.strokeRect(LEFT + 0.5, 436.5, 21, 12);
  ctx.globalAlpha = 0.18; ctx.fillStyle = GREEN; ctx.fillRect(RIGHT, 436, 22, 13); ctx.globalAlpha = 1;
  label(ctx, 'a sentence the retriever hit', LEFT + 30, 447);
  label(ctx, 'a sentence sent with its whole section', RIGHT + 30, 447);
  label(ctx, 'a small chunk is good for matching, and too small for answering', LEFT, 470);
  ctx.globalAlpha = 1;
}
