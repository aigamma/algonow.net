// The lesson's animation, without a DOM: the same render, prompt_by_the_rule,
// prompt_as_shipped, first_difference, and check as solution.py (and the
// render and check of the practice variation), run on the same four chats
// (python/fixtures/chats.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// render: the one way a chat is written as text. A line for each message, with the end token after an answer. With
// openAnswer the text stops where the model is to write: after the name of its role. With clean, the spaces and
// line breaks are taken off both ends of every message first, as the practice answer does.
export function render(messages, openAnswer, end, clean = false) {
  let text = '';
  for (const [role, given] of messages) {
    const words = clean ? strip(given) : given;
    text += role === 'assistant' ? `${role}: ${words} ${end}\n` : `${role}: ${words}\n`;
  }
  return openAnswer ? `${text}assistant:` : text;
}
// str.strip of Python for the two characters of this lesson: spaces and line breaks off both ends.
export function strip(words) {
  let from = 0, to = words.length;
  while (from < to && (words[from] === ' ' || words[from] === '\n')) from += 1;
  while (to > from && (words[to - 1] === ' ' || words[to - 1] === '\n')) to -= 1;
  return words.slice(from, to);
}
export const promptByTheRule = (messages, end) => render(messages, true, end);
// prompt_as_shipped: the serving code wrote its prompt in its own way.
export function promptAsShipped(messages) {
  let text = '';
  for (const [role, words] of messages) text += `${role}: ${words}\n\n`;
  return `${text}assistant: `;
}
// first_difference: the place of the first character at which two texts differ, or null when they are the same.
export function firstDifference(one, other) {
  for (let place = 0; place < Math.max(one.length, other.length); place += 1) {
    if (one.slice(place, place + 1) !== other.slice(place, place + 1)) return place;
  }
  return null;
}
// repr of Python for a short text without quotes in it: a line break is written as two characters.
export const repr = (text) => `'${text.split('\\').join('\\\\').split('\n').join('\\n')}'`;
const note = (number, place, text, served) => `chat ${number}: at character ${place} training has ${repr(text.slice(place, place + 1))}, serving ${repr(served.slice(place, place + 1))}`;
// check: every training text must be the prompt that serve builds for its last answer, followed by that answer.
export function check(chats, serve, end) {
  const places = [], notes = [];
  chats.forEach((chat, index) => {
    const text = render(chat, false, end), served = `${serve(chat.slice(0, -1), end)} ${chat[chat.length - 1][1]} ${end}\n`;
    const place = firstDifference(text, served);
    places.push(place);
    if (place !== null) notes.push(note(index + 1, place, text, served));
  });
  return { places, passed: places.filter((place) => place === null).length, notes };
}
// The check of the practice file: the training text is written from the cleaned chat, and the prompt from the chat
// as it came. As the practice file shipped, render writes a message as it came; with the answer, render cleans it.
export function practiceCheck(chats, end, clean) {
  const places = [], notes = [];
  chats.forEach((chat, index) => {
    const text = render(chat.map(([role, words]) => [role, strip(words)]), false, end, clean);
    const served = `${render(chat.slice(0, -1), true, end, clean)} ${strip(chat[chat.length - 1][1])} ${end}\n`;
    const place = firstDifference(text, served);
    places.push(place);
    if (place !== null) notes.push(note(index + 1, place, text, served));
  });
  return { places, passed: places.filter((place) => place === null).length, notes };
}

export function buildTrace(data) {
  const { end, chats, practice } = data;
  const version = (serve) => ({ prompts: chats.map((chat) => serve(chat.slice(0, -1), end)), ...check(chats, serve, end) });
  const ordered = ({ prompts, places, passed, notes }) => ({ prompts, places, passed, notes });
  return { end, chats, texts: chats.map((chat) => render(chat, false, end)), versions: { shipped: ordered(version(promptAsShipped)), rule: ordered(version(promptByTheRule)) },
    practice: { chats: practice.chats, shipped: practiceCheck(practice.chats, end, false), answer: practiceCheck(practice.chats, end, true) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The training text, the prompt that shipped beside it, the count
// for every chat, the prompt of the rule, what follows it in the text, the next difference, and the practice
// variation.
const DURATION = { start: 4.0, shipped: 4.6, count: 4.0, rule: 4.4, rest: 4.2, next: 4.4, practice: 4.4 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
const passes = (version, count) => `the check passes for ${version.passed} of ${several(count, 'chat', 'chats')}`;
// What a character is called in a caption: a line break and a space by their names, anything else as repr gives it.
export const named = (letter) => (letter === '\n' ? 'a line break' : (letter === ' ' ? 'a space' : (letter === '' ? 'nothing more' : repr(letter))));
// The second place at which the prompt that shipped is not as the rule writes it, when the first is left aside: the
// end of the prompt, if it ends with a space.
export const endsWithSpace = (prompt) => prompt.endsWith(' ');

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { end, chats, texts, practice } = trace;
  const { shipped, rule } = trace.versions;
  const count = chats.length;
  const text = texts[0] || '', place = shipped.places.length ? shipped.places[0] : null;
  const served = count ? `${shipped.prompts[0]} ${chats[0][chats[0].length - 1][1]} ${end}\n` : '';
  const ruled = count ? rule.prompts[0] : '';
  push('start', `Orbit's training script wrote every chat as one text. ${count ? `Here is the first of ${several(count, 'chat', 'chats')}, character by character: ${several(text.length, 'character', 'characters')}, with a line break after each message and the end token after an answer.` : 'No chat is given here.'}`);
  push('shipped', place === null
    ? `Months later the serving code built its prompt in its own way.${count ? ' For this chat the two are the same text.' : ''}`
    : `Months later the serving code built its prompt in its own way. The two are the same for ${several(place, 'character', 'characters')}. At character ${place} the training text has ${named(text.slice(place, place + 1))}, and serving has ${named(served.slice(place, place + 1))}${served.slice(place - 1, place + 1) === '\n\n' ? ': an empty line' : ''}.`);
  push('count', `As shipped, ${passes(shipped, count)}. A check that compares the two texts character by character names the first difference of each chat${shipped.passed < count ? ', and stops there' : ''}.`);
  push('rule', `With the rule one function writes the text, and serving calls it with the answer left open.${count ? ` Its prompt for this chat is the first ${several(ruled.length, 'character', 'characters')} of the training text.` : ''}`);
  push('rest', `What follows the prompt in the training text is what the model learned to write there: a space, the answer, and the end token. With the rule, ${passes(rule, count)}.`);
  const token = 'In many tokenizers a word carries the space before it, so that prompt ends with a token that no training text has.';
  push('next', !count || !endsWithSpace(shipped.prompts[0])
    ? 'A check like this one stops at the first difference of a chat. Take that difference out, and the next one shows, if there is one.'
    : (place !== null && served.slice(place - 1, place + 1) === '\n\n'
      ? `The empty line was only the first difference. Take it out, and the next one shows: the prompt that shipped ends with a space. ${token}`
      : `The prompt that shipped ends with a space. ${token}`));
  push('practice', `Practice variation: a message can come with a space or a line break at an end. As the practice file shipped, the check passes for ${practice.shipped.passed} of ${several(practice.chats.length, 'chat', 'chats')}; with render cleaning every message itself, for ${practice.answer.passed}.`);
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
  const text = trace.texts[0] || '';
  const { shipped, rule } = trace.versions;
  const prompt = shipped.prompts[0] || '', ruled = rule.prompts[0] || '';
  const place = shipped.places.length ? shipped.places[0] : null;
  // The prompt that shipped is compared with the text up to their first difference; then the rest of it stands.
  const compared = place === null ? prompt.length : Math.min(place, prompt.length);
  const walked = Math.ceil(state('shipped', 0.4, 2.4) * compared);
  const found = state('shipped', 3.0, 0.4);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The training text, cell by cell.
    cells: Math.ceil(state('start', 0.3, 2.6) * text.length),
    // The prompt that shipped: the cells that were compared, whether the first difference is marked, and whether the
    // rest of the prompt stands.
    shipped: { cells: found > 0 ? prompt.length : walked, same: walked, found },
    notes: Math.ceil(state('count', 0.4, 1.6) * shipped.places.length),
    shippedLine: state('count', 2.6, 0.5),
    // The prompt of the rule, cell by cell, and the rest of the training text.
    rule: { cells: Math.ceil(state('rule', 0.4, 2.6) * ruled.length) },
    rest: state('rest', 0.4, 0.6),
    ruleLine: state('rest', 2.6, 0.5),
    next: state('next', 0.4, 0.6),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// Three rows of cells, one character in each: the training text, the prompt that shipped, and the prompt of the
// rule. Under them a line for every chat, and at the bottom the practice variation and the results. The rows have
// room for a first chat of up to 68 characters.
export const X_NOTE = 28, CELLS = { left: 150, pitch: 11, text: 96, shipped: 140, rule: 184 }, LIST = { top: 232, row: 17, shipped: 28, rule: 470 }, TEXT = { call: 364 };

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
  // One character in its cell: a letter as itself, a space as a dot, and a line break as a hook.
  const cell = (letter, index, y, color) => {
    const x = CELLS.left + index * CELLS.pitch;
    if (letter === ' ') bar(x + 4, y - 4, 2, 2, color);
    else if (letter === '\n') { bar(x + 7, y - 9, 2, 7, color); bar(x + 2, y - 4, 7, 2, color); } else label_(ctx, letter, x + 5, y, color, 10.5, 'center');
  };
  const { trace } = scene;
  const { chats, texts, practice } = trace;
  const { shipped, rule } = trace.versions;
  const count = chats.length;
  label_(ctx, 'one chat, written for training and built again for serving: is it the same text?', X_NOTE, 30, INK, 13);
  label_(ctx, 'a cell for each character: a dot is a space, and a hook is a line break', X_NOTE, 50, DIM);

  const text = texts[0] || '', prompt = shipped.prompts[0] || '', ruled = rule.prompts[0] || '';
  const place = shipped.places.length ? shipped.places[0] : null;
  // The training text, and under its end what follows the prompt of the rule: the answer and the end token.
  if (scene.cells > 0) label_(ctx, 'training', X_NOTE, CELLS.text, INK);
  for (let index = 0; index < scene.cells; index += 1) cell(text[index], index, CELLS.text, INK);
  if (scene.rest > 0 && text.length > ruled.length) {
    bar(CELLS.left + ruled.length * CELLS.pitch, CELLS.text + 5, (text.length - ruled.length) * CELLS.pitch - 1, 2, GREEN);
    say(scene.rest, 'the answer and the end token', CELLS.left + ruled.length * CELLS.pitch, CELLS.text - 16, GREEN);
  }
  // The prompt that shipped: the same as the text as far as the green line goes, then the first difference in red.
  if (scene.shipped.cells > 0) label_(ctx, 'as shipped', X_NOTE, CELLS.shipped, INK);
  if (scene.shipped.found > 0 && place !== null && place < prompt.length) bar(CELLS.left + place * CELLS.pitch, CELLS.shipped - 11, 10, 15, RED);
  if (scene.next > 0 && endsWithSpace(prompt) && place !== prompt.length - 1) bar(CELLS.left + (prompt.length - 1) * CELLS.pitch, CELLS.shipped - 11, 10, 15, RED);
  for (let index = 0; index < scene.shipped.cells; index += 1) cell(prompt[index], index, CELLS.shipped, index < scene.shipped.same ? INK : (index === place || (scene.next > 0 && index === prompt.length - 1 && endsWithSpace(prompt)) ? BG : DIM));
  if (scene.shipped.same > 0) bar(CELLS.left, CELLS.shipped + 5, scene.shipped.same * CELLS.pitch - 1, 2, GREEN);
  if (scene.shipped.found > 0 && place !== null) say(scene.shipped.found, `first difference: character ${place}`, CELLS.left + Math.min(place, prompt.length) * CELLS.pitch, CELLS.shipped + 19, RED);
  // The prompt of the rule: the beginning of the text, cell for cell.
  if (scene.rule.cells > 0) {
    label_(ctx, 'the rule', X_NOTE, CELLS.rule, INK);
    bar(CELLS.left, CELLS.rule + 5, scene.rule.cells * CELLS.pitch - 1, 2, GREEN);
  }
  for (let index = 0; index < scene.rule.cells; index += 1) cell(ruled[index], index, CELLS.rule, INK);

  // Every chat, as shipped and with the rule.
  shipped.places.slice(0, scene.notes).forEach((where, index) => {
    label_(ctx, where === null ? `chat ${index + 1}: the same text` : `chat ${index + 1}: differs at character ${where}`, LIST.shipped, LIST.top + index * LIST.row, where === null ? DIM : RED);
  });
  if (scene.ruleLine > 0) {
    rule.places.forEach((where, index) => {
      label_(ctx, where === null ? `chat ${index + 1}: the prompt, and then the answer` : `chat ${index + 1}: differs at character ${where}`, LIST.rule, LIST.top + index * LIST.row, where === null ? GREEN : RED);
    });
  }

  // The practice variation.
  say(scene.practice, 'practice: a message that comes with a space or a line break at an end; render cleans it itself', X_NOTE, TEXT.call, AMBER);

  say(scene.shippedLine, `as shipped: ${passes(shipped, count)}`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${passes(rule, count)}`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: ${passes(practice.shipped, practice.chats.length)} as the file shipped, and for ${practice.answer.passed} with the answer`, X_NOTE, 422, AMBER);

  // The key.
  bar(32, 446, 2, 2, DIM);
  label_(ctx, 'a space', 44, 451);
  bar(120, 441, 2, 7, DIM);
  bar(115, 446, 7, 2, DIM);
  label_(ctx, 'a line break', 130, 451);
  bar(236, 444, 18, 2, GREEN);
  label_(ctx, 'the same as the training text', 261, 451);
  bar(484, 441, 10, 11, RED);
  label_(ctx, 'a difference', 501, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);
}
