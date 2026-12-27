// The lesson's animation, without a DOM: the same words, shared, best,
// as_shipped, and by_the_rule as solution.py (and both versions of search
// of the practice variation), run on the same eight pages and four
// questions (python/fixtures/conversation.json), recorded as a trace, laid
// out on a reading-pace timeline, and turned into a drawable scene for any
// moment. Tests compare the trace with python/fixtures/expected-trace.json,
// which the Python suite derives from the real functions, so the picture
// cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// words: the words of a text that carry meaning, in lower case, without the marks at their ends, each one once, and
// no stop words. The texts of the lesson have one space between words, and so does this split.
const MARKS = '?:.,';
function strip(word) {
  let begin = 0, end = word.length;
  while (begin < end && MARKS.includes(word[begin])) begin += 1;
  while (end > begin && MARKS.includes(word[end - 1])) end -= 1;
  return word.slice(begin, end);
}
export function words(text, stop) {
  const out = [];
  for (const piece of text.toLowerCase().split(' ')) {
    const word = strip(piece);
    if (word && !stop.includes(word) && !out.includes(word)) out.push(word);
  }
  return out;
}
// shared: how many of the words that were asked are on the page.
export const shared = (asked, onPage) => asked.filter((word) => onPage.includes(word)).length;
// best: the names of the k pages with the highest scores; of two pages with one score, the earlier page comes first.
export function best(scores, k) {
  const ranked = scores.map(([score, name], place) => [-score, place, name]);
  ranked.sort((one, other) => one[0] - other[0] || one[1] - other[1]);
  return ranked.slice(0, k).map((item) => item[2]);
}
// as_shipped: the search sees the last question alone. `pages` is a list of [name, words of the page].
export function asShipped(conversation, pages, k, stop) {
  const asked = words(conversation[conversation.length - 1], stop);
  return best(pages.map(([name, onPage]) => [shared(asked, onPage), name]), k);
}
// by_the_rule: the last question, and the one before it at half the weight.
export function byTheRule(conversation, pages, k, stop) {
  const asked = words(conversation[conversation.length - 1], stop), before = words(conversation.slice(-2, -1).join(' '), stop);
  return best(pages.map(([name, onPage]) => [shared(asked, onPage) + shared(before, onPage) / 2, name]), k);
}
// search of the practice answer: every question counts, each one half as much as the one after it.
export function searchAll(conversation, pages, k, stop) {
  const asked = [];
  let weight = 1;
  for (const question of [...conversation].reverse()) { asked.push([words(question, stop), weight]); weight /= 2; }
  return best(pages.map(([name, onPage]) => [asked.reduce((sum, [some, each]) => sum + each * shared(some, onPage), 0), name]), k);
}

export function buildTrace(data) {
  const { k, stop, pages, questions } = data;
  const listed = pages.map(([name, text]) => [name, words(text, stop)]);
  const turns = questions.map(([question, wanted], index) => {
    const soFar = questions.slice(0, index + 1).map((pair) => pair[0]);
    const asked = words(question, stop), before = words(soFar.slice(-2, -1).join(' '), stop);
    const alone = asShipped(soFar, listed, k, stop), ruled = byTheRule(soFar, listed, k, stop);
    return { question, wanted, words: asked, before, last: listed.map(([, onPage]) => shared(asked, onPage)), earlier: listed.map(([, onPage]) => shared(before, onPage)),
      shipped: { names: alone, found: alone.includes(wanted) }, rule: { names: ruled, found: ruled.includes(wanted) } };
  });
  // The practice variation has the pages of the worked example and some more, and questions of its own.
  const more = [...pages, ...data.practice.pages].map(([name, text]) => [name, words(text, stop)]);
  const asked = data.practice.questions.map((pair) => pair[0]);
  const practiceOf = (search) => {
    let found = 0, names = [];
    data.practice.questions.forEach(([, wanted], index) => { names = search(asked.slice(0, index + 1), more, k, stop); if (names.includes(wanted)) found += 1; });
    return { found, third: names, next: search([...asked, data.practice.next[0]], more, k, stop) };
  };
  return { k, stop, pages, questions, turns, found: { shipped: turns.filter((turn) => turn.shipped.found).length, rule: turns.filter((turn) => turn.rule.found).length },
    practice: { pages: data.practice.pages, questions: data.practice.questions, next: data.practice.next, shipped: practiceOf(byTheRule), answer: practiceOf(searchAll) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The first question, the second searched alone and then with the rule,
// the third and the fourth with the rule, the count, and the practice variation.
const DURATION = { start: 4.0, alone: 4.4, rule: 4.6, third: 4.4, fourth: 4.4, count: 4.0, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const all = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// Which question each step shows: the first, the second twice, the third, and the fourth, as far as there are any.
export const turnOf = (trace, kind) => Math.min({ start: 0, alone: 1, rule: 1, third: 2, fourth: 3, count: 3, practice: 3 }[kind], trace.turns.length - 1);
// A score as text: the words of the question, and half of those of the question before.
export const scoreOf = (turn, place) => turn.last[place] + turn.earlier[place] / 2;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { k, pages, turns, found, practice } = trace;
  const names = pages.map((page) => page[0]);
  const count = turns.length, shown = Math.min(k, pages.length);
  const asked = practice.questions;
  const practiceWords = `Practice variation: every question of the conversation counts, each one half as much as the one after it.${asked.length ? ` The last of ${several(asked.length, 'question', 'questions')} in a row, "${asked[asked.length - 1][0]}", then finds ${all(practice.answer.third)}; as the practice file shipped, ${all(practice.shipped.third)}.` : ''}`;
  if (!count || !pages.length) {
    for (const kind of Object.keys(DURATION)) push(kind, kind === 'practice' ? practiceWords : `Here there is no ${count ? 'page' : 'question'}, and nothing is searched.`);
    return { beats, duration: t, markers: beats.map((beat) => beat.start) };
  }
  // The pages that a search gives, as words: one page is "that page", and more are "them".
  const given = (list) => `${list.length === 1 ? 'the best page is' : 'the best pages are'} ${all(list)}`;
  const among = shown === 1 ? 'that page' : 'among them';
  const answers = (turn) => `${turn.wanted}, the page that answers it,`;
  // A question after the second one, in one step: what the search finds alone, and what it finds with the rule.
  const later = (kind) => {
    const index = turnOf(trace, kind), turn = turns[index];
    if (index === 0) return `There is no question before the first one, so the rule searches it alone as well: ${answers(turn)} is ${turn.rule.found ? '' : 'not '}${among}.`;
    const same = turn.rule.names.join() === turn.shipped.names.join();
    let verdict = `${answers(turn)} is ${among} neither time`;
    if (turn.shipped.found && turn.rule.found) verdict = `${answers(turn)} is ${among} both times`;
    else if (turn.rule.found) verdict = `only now is ${answers(turn)} ${among}`;
    else if (turn.shipped.found) verdict = `${answers(turn)} was ${among} and is not any more`;
    return `Question ${index + 1}: "${turn.question}" Searched alone, ${given(turn.shipped.names)}. With the question before it at half the weight, ${same ? (shown === 1 ? 'it is the same' : 'they are the same') : given(turn.rule.names)}: ${verdict}.`;
  };
  const first = turns[0], second = turns[turnOf(trace, 'alone')];
  push('start', `Orbit's help chat gives the ${shown === 1 ? 'best' : `${shown} best`} of ${several(pages.length, 'page', 'pages')} for every question. For the first one, "${first.question}", ${given(first.shipped.names)}: ${answers(first)} is ${first.shipped.found ? '' : 'not '}${among}.`);
  if (count < 2) {
    push('alone', `There is one question here, and no follow-up. Its words are ${all(first.words)}.`);
    push('rule', later('rule'));
  } else {
    const place = names.indexOf(second.wanted);
    let still = '';
    if (!second.rule.found) still = second.shipped.found ? `, and ${second.wanted} is not ${among} any more` : `, and ${second.wanted} is still not ${among}`;
    push('alone', `Question 2: "${second.question}" As shipped it is searched alone. Its words are ${all(second.words)}, and ${given(second.shipped.names)}: ${answers(second)} is ${second.shipped.found ? '' : 'not '}${among}.`);
    push('rule', `With the rule, the question before it counts half. The page ${second.wanted} has ${several(second.last[place], 'word', 'words')} of the question and ${second.earlier[place]} of the one before it: ${second.last[place]} and ${second.earlier[place] / 2} make ${scoreOf(second, place)}. Now ${given(second.rule.names)}${still}.`);
  }
  push('third', later('third'));
  push('fourth', later('fourth'));
  const gained = turns.filter((turn) => turn.rule.found && !turn.shipped.found).length, lost = turns.filter((turn) => !turn.rule.found && turn.shipped.found).length;
  push('count', `As shipped, ${found.shipped} of ${several(count, 'question finds its page', 'questions find their page')}. With the rule, ${found.rule} of ${count}: it finds the page of ${several(gained, 'question', 'questions')} that the search as it shipped missed, and loses ${lost === 0 ? 'none' : lost}.`);
  push('practice', practiceWords);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);

// The drawable state at `elapsed` seconds: which question is shown, how far its bars have grown, and the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const kind = beat.kind;
  // The part of a bar for the words of the question grows first, then the part for the question before it. In the
  // step of the rule the first part is there already; in the last two steps nothing moves.
  const growing = kind === 'start' || kind === 'alone' || kind === 'third' || kind === 'fourth';
  const base = growing ? ramp(local, 0.4, 0.9) : 1;
  let half = 1, marks = 1;
  if (kind === 'start' || kind === 'alone') { half = 0; marks = ramp(local, 1.8, 0.4); }
  if (kind === 'rule') { half = ramp(local, 0.5, 1.2); marks = ramp(local, 2.2, 0.4); }
  if (kind === 'third' || kind === 'fourth') { half = ramp(local, 1.5, 0.9); marks = ramp(local, 2.8, 0.4); }
  return { t, beatIndex, beat: kind, caption: beat.caption, trace,
    turn: turnOf(trace, kind),
    mode: kind === 'start' || kind === 'alone' ? 'alone' : 'rule',
    // The question comes in at the start of a step that shows something new, and stays through the last two steps.
    asked: kind === 'count' || kind === 'practice' ? 1 : ramp(local, 0.1, 0.3),
    base, half, marks,
    shippedLine: state('count', 0.5, 0.5),
    ruleLine: state('count', 1.8, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.4, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A row for every page: its name, a bar for its score, the score, its place among the best, and a mark at the page
// that answers the question. The question stands over the rows, with the question before it when that counts.
export const X_NOTE = 28, ROWS = { top: 124, pitch: 26, high: 14, left: 150, wide: 455 }, COLS = { score: 625, rank: 676, answer: 726 }, TEXT = { asked: 78, before: 96, call: 364 };
// How wide one word is in a bar: the highest score of the conversation fills the width, and a word is 130 at the most.
export const unitOf = (trace) => Math.min(130, Math.floor(ROWS.wide / Math.max(1, ...trace.turns.map((turn) => Math.max(...turn.last.map((value, place) => scoreOf(turn, place)))))));
export const ordinal = (place) => (place === 1 ? '1st' : (place === 2 ? '2nd' : (place === 3 ? '3rd' : `${place}th`)));

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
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
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { k, pages, turns, found, practice } = trace;
  const shown = Math.min(k, pages.length);
  label_(ctx, `the ${shown === 1 ? 'best' : `${shown} best`} of ${several(pages.length, 'page', 'pages')} for each question: does a follow-up keep its topic?`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a bar for each page: the words it shares with the question, and half of those it shares with the one before', X_NOTE, 50, DIM);

  const turn = turns[scene.turn];
  if (turn) {
    // A search alone has no second part: the scene keeps `half` at nothing for it.
    const ruled = scene.mode === 'rule', unit = unitOf(trace);
    const before = scene.turn > 0 ? turns[scene.turn - 1].question : '';
    say(scene.asked, `question ${scene.turn + 1}, ${ruled ? 'with the rule' : 'searched alone'}: "${turn.question}"`, X_NOTE, TEXT.asked, INK);
    if (ruled && before) say(scene.asked, `the question before it, at half the weight: "${before}"`, X_NOTE, TEXT.before, DIM);
    const given = ruled ? turn.rule.names : turn.shipped.names, isFound = ruled ? turn.rule.found : turn.shipped.found;
    pages.forEach(([name], place) => {
      const y = ROWS.top + place * ROWS.pitch;
      const first = Math.round(turn.last[place] * unit * scene.base), second = Math.round((turn.earlier[place] * unit * scene.half) / 2);
      label_(ctx, name, X_NOTE, y + 11, INK);
      if (first > 0) bar(ROWS.left, y, first, ROWS.high, TRACK);
      if (second > 0) bar(ROWS.left + first, y, second, ROWS.high, GREEN);
      const score = ruled ? scoreOf(turn, place) : turn.last[place];
      if (score > 0) say(scene.marks, String(score), COLS.score, y + 11, DIM);
      if (given.includes(name)) say(scene.marks, ordinal(given.indexOf(name) + 1), COLS.rank, y + 11, INK);
      if (name === turn.wanted) say(scene.marks, isFound ? 'answers it' : 'answers it: not found', COLS.answer, y + 11, isFound ? GREEN : RED);
    });
  }

  // The practice variation.
  say(scene.practice, 'practice: every question of the conversation counts, each one half as much as the one after it', X_NOTE, TEXT.call, AMBER);

  say(scene.shippedLine, `as shipped: ${found.shipped} of ${several(turns.length, 'question finds its page', 'questions find their page')}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${found.rule} of ${several(turns.length, 'question finds its page', 'questions find their page')}`, X_NOTE, 404, GREEN);
  if (practice.questions.length) say(scene.practiceLine, `practice: question ${practice.questions.length} in a row finds ${all(practice.answer.third)}; as the file shipped, ${all(practice.shipped.third)}`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 442, 16, 10, TRACK);
  label_(ctx, 'words of the question', 52, 451);
  bar(236, 442, 16, 10, GREEN);
  label_(ctx, 'half of the words of the question before it', 259, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);
}
