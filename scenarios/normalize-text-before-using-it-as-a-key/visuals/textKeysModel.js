// The lesson's animation, without a DOM: the same key_shipped, one_form,
// fold_case, squeeze, key, and group as solution.py (and the visible of the
// practice answer), run on the same twelve names (python/fixtures/names.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift. After each rest the figure
// replays two further sets of names, and buildTrace refuses any input it
// cannot draw truthfully.

import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// What Python takes for white space in strip and split: more than a space and a tab, and a no-break space is one of them.
const SPACE = '\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
const OUTER = new RegExp(`^[${SPACE}]+|[${SPACE}]+$`, 'g');
const RUNS = new RegExp(`[${SPACE}]+`);

// ascii, as Python prints a text: in quotes, with every character outside the plain ones as its number.
// (Python picks the other quote for a text that holds this one, and the names of the lesson hold neither.)
export function pyAscii(text) {
  let out = '';
  for (const char of text) {
    const point = char.codePointAt(0);
    if (char === '\\') out += '\\\\';
    else if (point >= 0x20 && point < 0x7f) out += char;
    else if (char === '\n') out += '\\n';
    else if (char === '\t') out += '\\t';
    else if (char === '\r') out += '\\r';
    else if (point < 0x100) out += `\\x${point.toString(16).padStart(2, '0')}`;
    else if (point < 0x10000) out += `\\u${point.toString(16).padStart(4, '0')}`;
    else out += `\\U${point.toString(16).padStart(8, '0')}`;
  }
  return `'${out}'`;
}

// key_shipped: outer spaces removed, and lower case.
export const keyShipped = (text) => text.replace(OUTER, '').toLowerCase();

// one_form: an accent joins its letter, and another shape of a plain character becomes the plain one.
export const oneForm = (text) => text.normalize('NFKC');

// fold_case. JavaScript has no casefold: capitals and then small letters turn a sharp s into ss as casefold does,
// which is right for the names of the lesson and not for every script. A test compares every key with the Python run.
export const foldCase = (text) => text.toUpperCase().toLowerCase().normalize('NFKC');

// squeeze: outer spaces removed, and one space wherever there were several.
export const squeeze = (text) => text.split(RUNS).filter((word) => word !== '').join(' ');

// key: one form, case folded, spaces squeezed.
export const key = (text) => squeeze(foldCase(oneForm(text)));

// visible, from the practice answer: the text without the characters that cannot be seen.
export const visible = (text, invisible) => invisible.reduce((kept, mark) => kept.split(mark).join(''), text);

// group: the ids of the records under each key, in the order in which the keys are first seen.
export function group(records, makeKey) {
  const groups = new Map();
  for (const [id, name] of records) {
    const made = makeKey(name);
    if (!groups.has(made)) groups.set(made, []);
    groups.get(made).push(id);
  }
  return groups;
}

export const STEPS = [['one form', oneForm], ['case folded', (text) => foldCase(oneForm(text))], ['spaces squeezed', key]];

// ------------------------------------------------------------------ limits
// The figure draws any twelve names whose story its captions tell truthfully and whose picture fits: the lesson's own
// and two further sets (python/fixtures/alternate-inputs.json), which it replays after each rest. Anything else is
// refused here, with the first limit it breaks, and the Python suite mirrors every limit in the same order.
export const PREFIX = 'these names cannot be drawn truthfully: ';
export const INPUT = ['records', 'practice'];
// The title counts twelve names, and the caption of the practice three more.
export const COUNT = 12, MORE = 3;
// The characters that cannot be seen, which the practice answer removes: a byte order mark, a zero-width space and a
// soft hyphen. The practice's three more names hold them, and no other name does.
export const INVISIBLE = ['\ufeff', '\u200b', '\u00ad'];
// The characters a name may hold: those that the functions above write, fold and squeeze exactly as Python's ascii,
// casefold and split do, tested against Python character by character, and after each letter with every mark and with
// two marks. Printable ASCII but the apostrophe, as Python writes a text that holds one between double quotes, and the
// backslash, so that every backslash the figure writes begins the number of a character; the letters, signs and marks
// from U+00A0 to U+024F and from U+0300 to U+036F, but the soft hyphen and the grapheme joiner, which cannot be seen, and
// the dotless i, which JavaScript folds into a dotted one; the letters from U+1E00 to U+1EFF, but the capital sharp s,
// which JavaScript folds into a small one where Python folds it into ss; a tab and the spaces that one form makes plain;
// the ligatures of Latin letters; and the fullwidth Latin digits and letters.
export const ALPHABET = /^[\t\x20-\x26\x28-\x5b\x5d-\x7e\xa0-\xac\xae-\u0130\u0132-\u024f\u0300-\u034e\u0350-\u036f\u1e00-\u1e9d\u1e9f-\u1eff\u2000-\u200a\u202f\u205f\u3000\ufb00-\ufb06\uff10-\uff19\uff21-\uff3a\uff41-\uff5a]$/;
// Where a text of a row ends, in characters of 6.3 px, 0.6 em, at least 2 px before what follows it on the row: an id,
// written from 28 px, before the name at 62 px, in 5 characters at most (5 end at 59.5 px, and 6 at 65.8); a name as
// exported, written from 62 px, before the text of its key at 236 px, in 27 (27 end at 232.1, and 28 at 238.4); and the
// text after a step, written from 236 px, before the box of its group as shipped at 420 px, in 28 (28 end at 412.4, and
// 29 at 418.7, 1.3 px from it).
export const ID = 5, NAME = 27, TEXT = 28;
const cannotDraw = (reason) => { throw new RangeError(PREFIX + reason); };
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = (value, keys) => isRecord(value) && Object.keys(value).length === keys.length && keys.every((name) => Object.hasOwn(value, name));
const asText = (value) => JSON.stringify(value) ?? String(value);
const asList = (value) => (Array.isArray(value) ? `a list of ${value.length}` : asText(value));
const listed = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
// A character by its number, as Unicode writes it.
const numbered = (char) => `U+${char.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`;
// The marks of a text, each written after the letter it sits on.
const marks = (text) => [...text].filter((char) => char >= '\u0300' && char <= '\u036f').length;
const WORDS = ['one', 'two', 'three'];

function refuseInput(data) {
  if (!keyed(data, INPUT)) cannotDraw('the input holds exactly records and practice');
  const { records, practice } = data;
  if (!(keyed(practice, ['more', 'invisible']) && JSON.stringify(practice.invisible) === JSON.stringify(INVISIBLE))) {
    cannotDraw(`the practice is ${asText(practice)}: exactly more names and the characters that cannot be seen, a byte order mark, a zero-width space and a soft hyphen, as the practice answer removes them`);
  }
  if (!(Array.isArray(records) && records.length === COUNT)) cannotDraw(`the records are ${asList(records)}: a list of ${COUNT}, as the title counts twelve names`);
  const { more } = practice;
  if (!(Array.isArray(more) && more.length === MORE)) cannotDraw(`the practice's more names are ${asList(more)}: a list of ${MORE}, as its caption says three more names`);
  const all = [...records, ...more];
  const which = (place) => (place < COUNT ? `record ${place + 1}` : `the practice's record ${place - COUNT + 1}`);
  let place = all.findIndex((record) => !(Array.isArray(record) && record.length === 2 && typeof record[0] === 'string' && typeof record[1] === 'string'));
  if (place >= 0) cannotDraw(`${which(place)} is ${asText(all[place])}: an id and a name, two texts`);
  const ids = all.map(([id]) => id);
  const spelled = new RegExp(`^[A-Za-z0-9]{1,${ID}}$`);
  place = ids.findIndex((id) => !spelled.test(id));
  if (place >= 0) cannotDraw(`${which(place)} has the id ${asText(ids[place])}: 1 to ${ID} plain letters or digits, as an id is written from 28 px in characters of 6.3 px and ends at least 2 px before the names at 62 px`);
  place = ids.findIndex((id, at) => ids.indexOf(id) < at);
  if (place >= 0) cannotDraw(`${which(ids.indexOf(ids[place]))} and ${which(place)} both have the id ${ids[place]}: an id for each record, as each row is told by its id`);
  const fits = (char, at) => ALPHABET.test(char) || (at >= COUNT && INVISIBLE.includes(char));
  place = all.findIndex(([, name], at) => [...name].some((char) => !fits(char, at)));
  if (place >= 0) {
    const char = [...all[place][1]].find((one) => !fits(one, place));
    cannotDraw(`the name of ${ids[place]} holds ${numbered(char)}: each character printable ASCII but the apostrophe and the backslash, a Latin letter, sign or mark but the grapheme joiner, the dotless i and the capital sharp s, a tab or a space that one form makes plain, a Latin ligature, or a fullwidth digit or letter, which JavaScript writes, folds and squeezes as Python does, and a character that cannot be seen only in the practice's three names`);
  }
  place = more.findIndex(([, name]) => !INVISIBLE.some((mark) => name.includes(mark)));
  if (place >= 0) cannotDraw(`the name of ${more[place][0]}, ${pyAscii(more[place][1])}, holds no character that cannot be seen: each of the practice's three names holds one, as its caption says`);
  place = records.findIndex(([, name]) => pyAscii(name).length > NAME);
  if (place >= 0) {
    const shown = pyAscii(records[place][1]);
    cannotDraw(`the name of ${ids[place]} is written ${shown}, ${shown.length} characters: at most ${NAME}, as a name is written from 62 px in characters of 6.3 px and ends at least 2 px before the text of its key at 236 px`);
  }
  const long = records.flatMap(([id, name]) => STEPS.map(([, make], step) => [id, step, pyAscii(make(name))])).find(([, , text]) => text.length > TEXT);
  if (long) {
    cannotDraw(`after step ${WORDS[long[1]]} the text of ${long[0]} is written ${long[2]}, ${long[2].length} characters: at most ${TEXT}, as it is written from 236 px in characters of 6.3 px and ends at least 2 px before the box of its group as shipped at 420 px`);
  }
  const trace = traceOf(data);
  const customers = trace.keys.length;
  if (customers < 2) cannotDraw(`the key of the lesson puts the twelve names in ${customers} group: at least 2, as the captions count the customers in the plural`);
  if (!(trace.counts.shipped > customers)) {
    cannotDraw(`the key that shipped puts the names in ${trace.counts.shipped} groups, and the key of the lesson in ${customers}: more as shipped, as the captions say that what shipped counts a customer twice`);
  }
  const accents = records.some(([, name]) => marks(name.normalize('NFC')) < marks(name));
  const shapes = records.some(([, name]) => oneForm(name) !== name.normalize('NFC'));
  if (!(accents && shapes)) {
    const none = accents ? 'no name holds another shape of a character, which one form makes plain'
      : (shapes ? 'no name holds an accent apart from its letter, which one form joins to it' : 'no name holds an accent apart from its letter, nor another shape of a character');
    cannotDraw(`${none}: one of each at least, as the caption of step one says accents join their letters and other shapes of a character become the plain one`);
  }
  if (!records.some(([, name]) => oneForm(name).toLowerCase() !== oneForm(name))) {
    cannotDraw('no name holds a capital: one at least, as the caption of step two says capitals become small letters');
  }
  const labels = ['as shipped', ...trace.labels];
  for (const [column, groups] of groupsOf(trace.records).entries()) {
    const lines = [...new Set(groups)].map((number) => groups.map((value, at) => (value === number ? at : -1)).filter((at) => at >= 0)).filter((members) => members.length > 1);
    for (const [index, line] of lines.entries()) {
      const crossed = lines.slice(index + 1).find((other) => other[0] < line[line.length - 1] && line[0] < other[other.length - 1]);
      if (crossed) {
        cannotDraw(`in the column ${labels[column]}, the line that joins ${listed(line.map((at) => ids[at]))} and the line that joins ${listed(crossed.map((at) => ids[at]))} reach across the same rows: each line beside a column joins names on rows that no other line reaches, as the lines of a column are drawn at one place beside it`);
      }
    }
  }
}

export function buildTrace(data) {
  refuseInput(data);
  return traceOf(data);
}

function traceOf(data) {
  const { records, practice } = data;
  const names = records.map(([, name]) => name);
  // The number of the group of each record, from one, in the order in which the groups are first seen.
  const numbers = (makeKey) => {
    const order = [...group(records, makeKey).keys()];
    return names.map((name) => order.indexOf(makeKey(name)) + 1);
  };
  // For each record, whether its group holds the records of its customer and no others.
  const whole = (groups, customers) => groups.map((number, place) => {
    const here = groups.map((other, index) => (other === number ? index : -1)).filter((index) => index >= 0);
    const there = customers.map((other, index) => (other === customers[place] ? index : -1)).filter((index) => index >= 0);
    return here.length === there.length && here.every((index, at) => index === there[at]);
  });
  const customers = numbers(key);
  const shipped = numbers(keyShipped);
  const shippedWhole = whole(shipped, customers);
  const stepped = STEPS.map(([, make]) => { const groups = numbers(make); return [groups, whole(groups, customers)]; });
  const more = [...records, ...practice.more];
  return {
    records: records.map(([id, name], place) => ({
      id, shown: pyAscii(name), length: [...name].length, customer: customers[place],
      shipped: { group: shipped[place], whole: shippedWhole[place] },
      steps: STEPS.map(([, make], index) => ({ text: pyAscii(make(name)), group: stepped[index][0][place], whole: stepped[index][1][place] })),
    })),
    labels: STEPS.map(([label]) => label),
    counts: { exported: group(records, (text) => text).size, shipped: group(records, keyShipped).size, steps: STEPS.map(([, make]) => group(records, make).size) },
    keys: [...group(records, key).keys()].map(pyAscii),
    practice: { conversations: more.length, before: group(more, key).size, after: group(more, (text) => key(visible(text, practice.invisible))).size },
  };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The names, the key that
// shipped, the three steps of the key, the totals, and the practice variation.
const DURATION = { intro: 4.2, shipped: 4.6, form: 4.6, fold: 4.4, squeeze: 4.4, totals: 4.2, practice: 4.4 };
export const STEP_BEATS = ['form', 'fold', 'squeeze'];

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { counts, practice } = trace;
  const customers = trace.keys.length;
  push('intro', `${trace.records.length} conversations of ${customers} customers. Each name is shown as ascii prints it, with every character outside the plain ones as its number.`);
  push('shipped', `As shipped, the key was the name without outer spaces and in lower case. It puts the ${trace.records.length} names in ${counts.shipped} groups, where there are ${customers} customers.`);
  push('form', `Now the key of the lesson, from the names as exported. Step one, one form: accents join their letters, and other shapes of a character become the plain one. ${counts.steps[0]} groups are left of ${counts.exported}.`);
  // Folding turns a sharp s into ss; the caption says so when a name holds one.
  const sharp = trace.records.some((record) => record.steps[0].text.includes('\\xdf'));
  push('fold', `Step two, the case is folded: capitals become small letters${sharp ? ', and a sharp s becomes ss' : ''}. ${counts.steps[1]} groups are left.`);
  push('squeeze', `Step three, spaces are squeezed: none at the ends, and one between words. ${counts.steps[2]} groups are left, one for each customer.`);
  push('totals', `With the rule there are ${counts.steps[2]} customers, where what shipped counted ${counts.shipped}. A customer who is counted twice can land on both sides of a split.`);
  push('practice', `Practice variation: three more names hold characters that cannot be seen. The ${practice.conversations} conversations are ${practice.before} customers before the change, and ${practice.after} after it.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The drawable state at `elapsed` seconds: how many names are listed, how
// many groups of each column are written, which step the texts are at, and
// the caption.
export function sceneAt(timeline, trace, data, elapsed) {
  const t = Math.max(0, Math.min(elapsed, timeline.duration));
  let beatIndex = timeline.beats.findIndex((beat) => t < beat.start + beat.duration);
  if (beatIndex < 0) beatIndex = timeline.beats.length - 1;
  const beat = timeline.beats[beatIndex];
  const local = t - beat.start;
  const finished = t >= timeline.duration;
  const indexOf = (kind) => timeline.beats.findIndex((b) => b.kind === kind);
  const state = (kind, from, duration) => (beatIndex > indexOf(kind) ? 1 : (beatIndex === indexOf(kind) ? ramp(local, from, duration) : 0));
  const rows = trace.records.length;
  // The step whose texts are shown: none before the first step, and each step from the start of its own.
  let textStep = -1;
  STEP_BEATS.forEach((kind, index) => { if (beatIndex >= indexOf(kind)) textStep = index; });
  const stepNow = STEP_BEATS.indexOf(beat.kind);
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, records: trace.records, labels: trace.labels, counts: trace.counts, practice: trace.practice,
    customers: trace.keys.length,
    listed: state('intro', 0.4, 1.8) * rows,
    textStep,
    stepNow,                                   // the step that is being taken in this beat, or -1
    shippedRows: state('shipped', 0.6, 2.0) * rows,
    stepRows: STEP_BEATS.map((kind) => state(kind, 1.2, 1.8) * rows),
    shippedLine: state('shipped', 3.0, 0.5),
    ruleLine: state('totals', 0.5, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    // The same sweeps carried on for a few rows more, so that every row, the last ones too, slides all the way in.
    slides: { listed: state('intro', 0.4, 1.8 * (rows + SLIDE) / rows) * (rows + SLIDE), shipped: state('shipped', 0.6, 2.0 * (rows + SLIDE) / rows) * (rows + SLIDE),
      steps: STEP_BEATS.map((kind) => state(kind, 1.2, 1.8 * (rows + SLIDE) / rows) * (rows + SLIDE)) },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_ID = 28, X_NAME = 62, X_TEXT = 236, COLUMNS = [420, 540, 660, 780], CHIP = 40, ROW_TOP = 78, ROW = 21;
export const rowY = (place) => ROW_TOP + place * ROW;
export const SLIDE = 3;                          // a row slides in while the sweep goes down this many rows
export const SHIFT = 24;                         // from this far to the left
export const JOIN = 8;                           // the line that joins the names sharing a key, right of a column
export const groupsOf = (records) => [records.map((record) => record.shipped.group), ...records[0].steps.map((step, index) => records.map((record) => record.steps[index].group))];

function label(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The text of a record before the step `index`: its name as exported before the first, and the step before otherwise.
const before = (record, index) => (index === 0 ? record.shown : record.steps[index - 1].text);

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
  const chip = (alpha, x0, y, number, whole, slide) => {
    if (alpha <= 0) return;
    const x = x0 - SHIFT * (1 - ease(slide));             // a group number is written in from the left
    ctx.globalAlpha = alpha;
    ctx.fillStyle = whole ? GREEN : RED;
    ctx.fillRect(x, y + 3, CHIP, 15);
    label(ctx, String(number), x + CHIP / 2, y + 14.5, BG, 10.5, 'center');
    ctx.globalAlpha = 1;
  };
  const rows = scene.records.length;
  const { textStep, stepNow } = scene;
  label(ctx, 'twelve names, and the group that each key puts them in', X_ID, 30, INK, 13);
  label(ctx, 'id', X_ID, 62, DIM);
  label(ctx, 'name as exported', X_NAME, 62, DIM);
  if (textStep >= 0) label(ctx, ['after step one', 'after step two', 'after step three: the key'][textStep], X_TEXT, 62, DIM);
  const shippedShown = scene.shippedRows > 0;
  if (shippedShown) label(ctx, 'as shipped', COLUMNS[0], 62, DIM);
  scene.labels.forEach((text, index) => { if (scene.stepRows[index] > 0 || textStep >= index) label(ctx, text, COLUMNS[index + 1], 62, DIM); });
  if (textStep >= 0) label(ctx, 'the key of the lesson, from the names as exported', COLUMNS[1], 46, DIM);

  scene.records.forEach((record, place) => {
    const shown = clamp01(scene.listed - place);
    if (shown <= 0) return;
    const y = rowY(place);
    const enter = SHIFT * (1 - ease(clamp01((scene.slides.listed - place) / SLIDE)));   // a name slides into the list
    say(shown, record.id, X_ID - enter, y + 14, DIM);
    say(shown, record.shown, X_NAME - enter, y + 14, INK);
    if (textStep >= 0) {
      // While a step is taken, the texts that it changes stand out. Afterwards every text is a finished key.
      const changed = record.steps[textStep].text !== before(record, textStep);
      const color = stepNow === textStep ? (changed ? INK : DIM) : GREEN;
      label(ctx, record.steps[textStep].text, X_TEXT, y + 14, color);
    }
    chip(clamp01(scene.shippedRows - place), COLUMNS[0], y, record.shipped.group, record.shipped.whole, clamp01((scene.slides.shipped - place) / SLIDE));
    record.steps.forEach((step, index) => chip(clamp01(scene.stepRows[index] - place), COLUMNS[index + 1], y, step.group, step.whole, clamp01((scene.slides.steps[index] - place) / SLIDE)));
  });

  // In each column, a line joins the names that share a key: it is drawn down as the column is written, and a short
  // arm reaches out to each name it joins. As the steps are taken, more names are joined, and the lines grow.
  const sweeps = [scene.shippedRows, ...scene.stepRows];
  groupsOf(scene.records).forEach((groups, column) => {
    const x = COLUMNS[column] + CHIP + JOIN + 0.5;
    [...new Set(groups)].forEach((number) => {
      const members = groups.map((value, place) => (value === number ? place : -1)).filter((place) => place >= 0);
      if (members.length < 2) return;
      const reach = Math.min(members[members.length - 1], sweeps[column] - 1);
      if (reach <= members[0]) return;
      ctx.strokeStyle = DIM;
      ctx.beginPath(); ctx.moveTo(x, rowY(members[0]) + 10.5); ctx.lineTo(x, rowY(reach) + 10.5); ctx.stroke();
      for (const place of members) {
        if (place > reach + 1e-9) continue;
        ctx.beginPath(); ctx.moveTo(COLUMNS[column] + CHIP + 2, rowY(place) + 10.5); ctx.lineTo(x, rowY(place) + 10.5); ctx.stroke();
      }
    });
  });

  // Under each column, the number of groups it makes.
  const under = rowY(rows) + 16;
  if (scene.shippedRows >= rows) label(ctx, `${scene.counts.shipped} groups`, COLUMNS[0], under, RED);
  scene.counts.steps.forEach((count, index) => {
    if (scene.stepRows[index] >= rows) label(ctx, `${count} groups`, COLUMNS[index + 1], under, count === scene.customers ? GREEN : DIM);
  });

  const { counts, practice } = scene;
  say(scene.shippedLine, `as shipped, outer spaces removed and lower case: ${counts.shipped} customers are counted, where there are ${scene.customers}`, X_ID, 376, RED);
  say(scene.ruleLine, `with the rule, one form, case folded, spaces squeezed: ${counts.steps[2]} customers, each with one key`, X_ID, 394, GREEN);
  say(scene.practiceLine, `practice: with three names that hold characters that cannot be seen, ${practice.before} customers before the change and ${practice.after} after`, X_ID, 412, AMBER);

  // The key.
  let x = X_ID;
  ctx.fillStyle = GREEN; ctx.fillRect(x, 452, 18, 10);
  label(ctx, 'the group holds the whole customer', x + 26, 461);
  x += 280;
  ctx.fillStyle = RED; ctx.fillRect(x, 452, 18, 10);
  label(ctx, 'the customer is in more than one group', x + 26, 461);
  x += 316;
  ctx.strokeStyle = DIM;
  ctx.beginPath(); ctx.moveTo(x + 12.5, 450); ctx.lineTo(x + 12.5, 464); ctx.moveTo(x + 4, 450.5); ctx.lineTo(x + 12.5, 450.5); ctx.moveTo(x + 4, 463.5); ctx.lineTo(x + 12.5, 463.5); ctx.stroke();
  label(ctx, 'names that share a key', x + 26, 461);
  ctx.globalAlpha = 1;
}
