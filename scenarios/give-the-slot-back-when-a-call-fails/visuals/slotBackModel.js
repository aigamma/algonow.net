// The lesson's animation, without a DOM: the same model, as_shipped,
// by_the_rule, and serve as solution.py (and the handle of the practice
// variation), run on the same ten requests (python/fixtures/requests.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.
import { clamp01, ease, ramp } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

const problem = (name, message) => Object.assign(new Error(message), { name });
export const ERROR = { timeout: 'TimeoutError', reset: 'ConnectionError' };
// model: a stand-in for the call to the model. It answers, or it raises.
export function model(fails, request) {
  const kind = fails[request];
  if (kind === 'timeout') throw problem(ERROR.timeout, `${request}: no answer in time`);
  if (kind === 'reset') throw problem(ERROR.reset, `${request}: the connection was closed`);
  return `answer to ${request}`;
}
// as_shipped: the slot is given back on the line after the call. A call that raises never reaches that line.
export function asShipped(store, request, call) {
  if (store.taken >= store.limit) return null;
  store.taken += 1;
  const answer = call(request);
  store.taken -= 1;
  return answer;
}
// by_the_rule: the slot is taken before try and given back in finally, whatever the call does.
export function byTheRule(store, request, call) {
  if (store.taken >= store.limit) return null;
  store.taken += 1;
  try {
    return call(request);
  } finally {
    store.taken -= 1;
  }
}
// The handle of the practice answer: a call that ends with TimeoutError is counted, and the error goes on.
export function counting(store, request, call) {
  if (store.taken >= store.limit) return null;
  store.taken += 1;
  try {
    return call(request);
  } catch (error) {
    if (error.name === ERROR.timeout) store.timeouts += 1;
    throw error;
  } finally {
    store.taken -= 1;
  }
}
const known = (error) => error.name === ERROR.timeout || error.name === ERROR.reset;
// serve: the requests one after another. What became of each, the slots that were taken while its call ran (null
// when no call was made), and the slots still taken after it.
export function serve(handle, requests, call, limit, store = { limit, taken: 0 }) {
  const log = [], during = [], taken = [];
  for (const request of requests) {
    let outcome = 'answered', seen = null;
    try {
      if (handle(store, request, (name) => { seen = store.taken; return call(name); }) === null) outcome = 'refused';
    } catch (error) {
      if (!known(error)) throw error;
      outcome = 'failed';
    }
    log.push([request, outcome]);
    during.push(seen);
    taken.push(store.taken);
  }
  return { log, during, taken };
}
export const those = (log, wanted) => log.filter(([, outcome]) => outcome === wanted).map(([request]) => request);

export function buildTrace(data) {
  const { limit, requests, fails } = data;
  const call = (request) => model(fails, request);
  const store = { limit, taken: 0, timeouts: 0 };
  const { log } = serve(counting, requests, call, limit, store);
  const counts = { answered: those(log, 'answered').length, failed: those(log, 'failed').length, refused: those(log, 'refused').length };
  return { limit, requests, fails, versions: { shipped: serve(asShipped, requests, call, limit), rule: serve(byTheRule, requests, call, limit) },
    practice: { counts, timeouts: store.timeouts, taken: store.taken, shipped: 0 } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The requests, the first two as shipped, the rest up to the last
// slot, the requests that come after it, the same requests with the rule, the one place where the two differ, and
// the practice variation.
const DURATION = { start: 4.0, first: 4.4, rest: 4.4, after: 4.2, rule: 4.6, order: 4.2, practice: 4.2 };
export const several = (count, single, many) => (count === 1 ? `1 ${single}` : `${count} ${many}`);
export const all = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
const counts = (version) => `${those(version.log, 'answered').length} answered, ${those(version.log, 'failed').length} failed, ${those(version.log, 'refused').length} refused`;
// Where the picture of what shipped is cut into its three steps: after the first call that fails, and after the
// last request that is not refused.
export function cuts(trace) {
  const { log } = trace.versions.shipped;
  const failed = log.findIndex(([, outcome]) => outcome === 'failed');
  const first = failed < 0 ? Math.min(2, log.length) : failed + 1;
  const refused = log.findIndex(([, outcome]) => outcome === 'refused');
  return { first, rest: refused < 0 ? log.length : Math.max(first, refused) };
}

const cap = (text) => text.slice(0, 1).toUpperCase() + text.slice(1);
// What the practice variation counts, in words.
export const counted = (practice) => (practice.counts.failed ? `${practice.timeouts} of ${several(practice.counts.failed, 'failed call', 'failed calls')} ran out of time` : 'no call failed, so no timeout is counted');

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { limit, requests, fails, practice } = trace;
  const { shipped, rule } = trace.versions;
  const failing = requests.filter((request) => fails[request]);
  const lost = shipped.taken.length ? shipped.taken[shipped.taken.length - 1] : 0;
  const refused = those(shipped.log, 'refused'), cut = cuts(trace);
  const failed = those(shipped.log, 'failed'), again = those(rule.log, 'failed');
  const made = shipped.during.filter((seen) => seen !== null).length;
  const free = limit - lost;
  push('start', `Orbit's gateway lets at most ${several(limit, 'call', 'calls')} to the model run at once, and counts the slots that are taken. ${several(requests.length, 'request comes', 'requests come')} one after another. ${failing.length ? `The ${failing.length === 1 ? 'call' : 'calls'} of ${all(failing)} ${failing.length === 1 ? 'fails' : 'fail'}.` : 'No call fails.'}`);
  push('first', `As shipped, a request takes a slot before its call and gives it back on the line after the call. ${failed.length ? `The call of ${failed[0]} raises ${ERROR[fails[failed[0]]]}, so the line after it is never reached: the slot stays taken, with no call running.` : (made || !requests.length ? 'Every call here answers, so every slot comes back.' : 'No request gets a slot here, so no call is made.')}`);
  push('rest', lost ? `Every call that fails costs one more slot. After ${requests[cut.rest - 1]}, ${lost === limit ? (limit === 1 ? 'the one slot is' : (limit === 2 ? 'both slots are' : `all ${limit} slots are`)) : `${lost} of the ${limit} slots ${lost === 1 ? 'is' : 'are'}`} taken, and no call is running.` : 'No slot is lost, because no call fails.');
  push('after', refused.length
    ? `The gateway refuses ${all(refused)}${lost ? ': the count says that it is full. It stays that way until the process is started again.' : `, because the limit is ${limit}.`}`
    : `No request is refused here${lost === 0 ? ': no slot was lost.' : (free === 0 ? `, only because none comes after ${requests[requests.length - 1]}: the next one would be.` : `: ${several(free, 'slot is', 'slots are')} still free. ${free === 1 ? 'The next call that fails takes that one' : 'The next calls that fail take those'} as well.`)}`);
  push('rule', `With the rule the slot is taken before try and given back in finally. ${again.length ? `${again.join() === failed.join() ? `The same ${several(again.length, 'call fails', 'calls fail')}` : cap(several(again.length, 'call fails', 'calls fail'))}, the caller still gets each error, and every slot comes back` : 'Every slot comes back'}: ${counts(rule)}.`);
  push('order', 'The two versions differ in one place. When the call raises, the function is left at once. As shipped the next line is skipped, and with it the slot. A finally block runs on the way out, whether the call returned or raised.');
  push('practice', `Practice variation: count the calls that run out of time, in an except block beside finally, and raise the error again. ${cap(counted(practice))}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// The motion: how far a part drops into its place from above (the names) or rises into it from below (a column, a
// line of the walk, a line of text), and how far a ring closes in.
export const DROP = 8, CLOSE_IN = 6;
// Seconds: the coming of a column, the growth of a mark, the coming of a line of the walk, and the closing and the
// fading of a ring.
const COL_LAND = 0.25, MARK = 0.25, LAND = 0.35, RING_CLOSE = 0.3, RING_FADE = 0.4;
// The slots still taken after the last request of a version.
export const lastOf = (version) => (version.taken.length ? version.taken[version.taken.length - 1] : 0);
// How far a run of requests has come: `count` requests spread over `span` seconds from `from`. The whole number is
// the requests that are done; a request whose call runs is live for the first 0.6 of its time.
const walk = (local, from, span, count) => (count ? clamp01((local - from) / span) * count : 0);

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
  const part = (kind, from, span, count) => (beatIndex > indexOf(kind) ? count : (beatIndex === indexOf(kind) ? walk(local, from, span, count) : 0));
  const count = trace.requests.length, cut = cuts(trace);
  // What shipped, in three steps; the rule in one.
  const shipped = part('first', 0.4, 2.8, cut.first) + part('rest', 0.4, 3.0, cut.rest - cut.first) + part('after', 0.4, 1.8, count - cut.rest);
  const rule = part('rule', 0.4, 3.0, count);
  const at = (progress, version) => {
    const done = Math.min(count, Math.floor(progress + 1e-9)), within = progress - done;
    const live = done < count && within > 0 && within < 0.6 && version.during[done] !== null ? done : -1;
    return { done: live < 0 && within >= 0.6 ? done + 1 : done, live };
  };
  const names = state('start', 0.3, 0.6), shippedLine = state('after', 2.8, 0.5), ruleLine = state('rule', 3.7, 0.5);
  const practice = state('practice', 0.4, 0.5), practiceLine = state('practice', 2.6, 0.5);

  // The motion, all of it on the way to the picture that the fields below describe: the names drop into their places
  // as they fade in; each column rises into its place as it fades in, at the moment the scene shows it; each mark of a
  // slot given back grows from its left; each line of the walk and each line of text rises in as it fades in; and
  // rings close on what makes the point of a step, and fade once they have made it.
  const rings = [];
  const ringOn = (spec, color, kind, from, goneAt) => {
    if (beatIndex !== indexOf(kind)) return;
    const close = ramp(local, from, RING_CLOSE), gone = ramp(local, goneAt, RING_FADE);
    if (close > 0 && gone < 1) rings.push({ ...spec, color, close, gone });
  };
  // A part of a line of text, `pad` px out, after the text before it; and a box.
  const piece = (x, y, before, text, pad) => ({ kind: 'part', x, y, before, text, pad });
  const square = (x, y, w, h) => ({ kind: 'box', x, y, w, h });
  // When each request of a version comes: its step, the second its time begins, and how long its time is, as the walk
  // above counts it. A request whose call runs shows from the start of its time, and is done at 0.6 of it; one that
  // is refused shows, done, at 0.6 of it.
  const timeOf = (name, place) => {
    if (name === 'rule') return ['rule', 0.4 + 3.0 * place / count, 3.0 / count];
    if (place < cut.first) return ['first', 0.4 + 2.8 * place / cut.first, 2.8 / cut.first];
    if (place < cut.rest) return ['rest', 0.4 + 3.0 * (place - cut.first) / (cut.rest - cut.first), 3.0 / (cut.rest - cut.first)];
    return ['after', 0.4 + 1.8 * (place - cut.rest) / (count - cut.rest), 1.8 / (count - cut.rest)];
  };
  const xOf = (place) => BAND.left + place * BAND.pitch;
  const versions = ['shipped', 'rule'], { requests, fails } = trace, { shipped: asShippedRun, rule: ruleRun } = trace.versions;
  const [shippedText, , practiceText] = linesOf(trace);
  // The requests: once their names stand, the count of each band, and then the name of each request whose call
  // fails, in turn, as the caption says them.
  for (const name of versions) ringOn(piece(X_NOTE, BAND[name] + 22, '', 'slots taken: 0', 2), INK, 'start', 1.3, 1.7);
  const failing = requests.map((request, place) => [request, place]).filter(([request]) => fails[request]);
  const gap = Math.min(0.3, 1.0 / Math.max(1, failing.length - 1));
  failing.forEach(([request, place], k) => ringOn(piece(xOf(place), BAND.shipped - 12, '', request, 2), RED, 'start', 2.1 + gap * k, 2.5 + gap * k));
  // What shipped: the slot that each failed call leaves taken, as the call ends; the word of each refused request
  // once its column stands; then what the line says is still taken.
  requests.forEach((request, place) => {
    const [kind, begin, length] = timeOf('shipped', place), outcome = asShippedRun.log[place][1];
    if (outcome === 'failed') {
      const from = begin + 0.6 * length + 0.05, slot = asShippedRun.taken[place] - 1;
      ringOn(square(xOf(place) + slot * BAND.gap - 3, BAND.shipped + 9, BAND.box + 6, BAND.box + 6), RED, kind, from, from + 0.4);
    }
    if (outcome === 'refused') {
      const from = begin + 0.6 * length + COL_LAND + 0.05;
      ringOn(piece(xOf(place), BAND.shipped + 4, '', 'refused', 2), RED, kind, from, from + 0.4);
    }
  });
  const kept = shippedText.indexOf('; ') + 2;
  if (lastOf(asShippedRun) > 0) ringOn(piece(X_NOTE, 386, shippedText.slice(0, kept), shippedText.slice(kept), 2), RED, 'after', 3.35, 3.7);
  // The rule: the first slot of each failed call with its mark, as the call ends; then the count of the band.
  requests.forEach((request, place) => {
    if (ruleRun.log[place][1] !== 'failed') return;
    const [kind, begin, length] = timeOf('rule', place), from = begin + 0.6 * length + 0.05;
    ringOn(square(xOf(place) - 3, BAND.rule + 9, BAND.box + 6, 25), GREEN, kind, from, from + 0.4);
  });
  ringOn(piece(X_NOTE, BAND.rule + 22, '', `slots taken: ${lastOf(ruleRun)}`, 2), lastOf(ruleRun) === 0 ? GREEN : RED, 'rule', 3.45, 3.85);
  // The walk through the call that fails: the third line of each version once it stands, and then where the error
  // goes in both.
  const failed = requests.find((request) => fails[request]);
  if (failed && ruleRun.during[requests.indexOf(failed)] !== null) {
    const lines = walkLines(trace, failed), y = (row) => STEPS.top + row * STEPS.row;
    ringOn(piece(STEPS.shipped, y(3), '3  ', lines.shipped[3][0].slice(3), 2), RED, 'order', 2.0, 2.4);
    ringOn(piece(STEPS.rule, y(3), '3  ', lines.rule[3][0].slice(3), 2), GREEN, 'order', 2.0, 2.4);
    for (const name of versions) ringOn(piece(STEPS[name], y(4), '4  ', 'the error goes on', 2), INK, 'order', 2.9, 3.3);
  }
  // The practice: where the count goes, and then what it counts.
  ringOn(piece(X_NOTE, TEXT.call, 'practice: count the calls that run out of time, ', 'in except beside finally', 2), AMBER, 'practice', 1.1, 1.5);
  ringOn(piece(X_NOTE, 422, 'practice: ', practiceText.slice('practice: '.length, practiceText.indexOf('; ')), 2), AMBER, 'practice', 3.25, 3.6);
  const motion = { rings,
    cols: Object.fromEntries(versions.map((name) => [name, requests.map((request, place) => {
      const [kind, begin, length] = timeOf(name, place);
      return state(kind, begin + (trace.versions[name].during[place] === null ? 0.6 * length : 0), COL_LAND);
    })])),
    marks: Object.fromEntries(versions.map((name) => [name, requests.map((request, place) => {
      const [kind, begin, length] = timeOf(name, place);
      return state(kind, begin + 0.6 * length, MARK);
    })])),
    steps: [0, 1, 2, 3].map((k) => state('order', 0.4 + 0.6 * k, LAND)),
    texts: { names, shippedLine, ruleLine, practice, practiceLine } };

  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace, motion,
    names,
    shipped: at(shipped, trace.versions.shipped),
    rule: at(rule, trace.versions.rule),
    shippedLine,
    ruleLine,
    // The four lines about one call that fails, one after another.
    steps: Math.ceil(state('order', 0.4, 2.4) * 4),
    practice,
    practiceLine,
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A band for each version: a column for every request, with its name, what became of it, and the slots of the
// gateway as small boxes. Under the bands, the one call that fails, step by step, as shipped and with the rule.
export const X_NOTE = 28, BAND = { left: 190, pitch: 66, shipped: 96, rule: 176, box: 12, gap: 16 }, STEPS = { top: 258, row: 17, shipped: 28, rule: 470 }, TEXT = { call: 364 };

function label_(ctx, text, x, y, color = DIM, size = 10.5, align = 'left') {
  ctx.font = `${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The three lines of the results, as shipped, with the rule, and of the practice.
export function linesOf(trace) {
  const { shipped, rule } = trace.versions;
  return [`as shipped: ${counts(shipped)}; ${several(lastOf(shipped), 'slot', 'slots')} still taken, with no call running`,
    `with the rule: ${counts(rule)}; ${several(lastOf(rule), 'slot', 'slots')} still taken`,
    `practice: ${counted(trace.practice)}; ${several(trace.practice.taken, 'slot', 'slots')} still taken`];
}
// The lines that walk through one call that fails, as shipped and with the rule, each with its color.
export function walkLines(trace, failed) {
  const error = ERROR[trace.fails[failed]], place = trace.requests.indexOf(failed);
  const before = trace.versions.rule.during[place] - 1;
  return {
    shipped: [[`${failed} as shipped`, INK], [`1  take a slot: ${before} to ${before + 1}`, DIM], [`2  the call raises ${error}`, DIM], ['3  the line that gives the slot back is skipped', RED], ['4  the error goes on; the slot stays taken', DIM]],
    rule: [[`${failed} with the rule`, INK], [`1  take a slot: ${before} to ${before + 1}`, DIM], [`2  try: the call raises ${error}`, DIM], [`3  finally: give the slot back, ${before + 1} to ${before}`, GREEN], ['4  the error goes on to the caller', DIM]],
  };
}
// The width of a text in the type of the figure: measured by the canvas where it can measure, and counted in signs
// where it cannot, a sign being 0.6 of the size of the type.
export const CHAR = 6.3;
export const widthOf = (ctx, text) => { ctx.font = `10.5px ${MONO}`; return ctx.measureText(text)?.width ?? [...text].length * CHAR; };
// What a picture at rest is drawn with: no motion, every part in its place.
const REST = { rings: [], cols: {}, marks: {}, steps: [], texts: {} };
const got = (list, key) => (list === undefined || list[key] === undefined ? 1 : list[key]);
const away = (progress) => DROP * (1 - ease(progress));
// The box of a ring: a box as it is given, or a part of a line of text, from the left of its first sign to the right of
// its last, `pad` px out.
function boxOf(ctx, ring) {
  if (ring.kind === 'box') return [ring.x, ring.y, ring.w, ring.h];
  return [ring.x + widthOf(ctx, ring.before) - ring.pad, ring.y - 11, widthOf(ctx, ring.text) + 2 * ring.pad, 15];
}

export function drawScene(ctx, scene) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  const m = scene.motion || REST;
  // How far the names still have to drop into their places.
  const fall = away(got(m.texts, 'names'));
  const rise = (key) => away(got(m.texts, key));
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y, color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { limit, requests, fails, practice } = trace;
  label_(ctx, `${several(limit, 'slot', 'slots')}, ${several(requests.length, 'request', 'requests')} one after another: what does a call that fails cost?`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a column for each request: what became of it, and the slots that are taken after it', X_NOTE, 50, DIM);

  for (const [name, title] of [['shipped', 'as shipped'], ['rule', 'with the rule']]) {
    const version = trace.versions[name], y = BAND[name], { done, live } = scene[name];
    say(scene.names, title, X_NOTE, y + 4 - fall, INK);
    // The slots that are taken now: after the last request that is done, or while a call runs.
    const now = live >= 0 ? version.during[live] : (done > 0 ? version.taken[done - 1] : 0);
    if (scene.names > 0) {
      ctx.globalAlpha = got(m.texts, 'names');
      label_(ctx, `slots taken: ${now}`, X_NOTE, y + 22 - fall, live < 0 && now > 0 ? RED : DIM);
      ctx.globalAlpha = 1;
    }
    requests.forEach((request, place) => {
      const x = BAND.left + place * BAND.pitch;
      say(scene.names, request, x, y - 12 - fall, DIM);
      if (place >= done && place !== live) return;
      const running = place === live, outcome = version.log[place][1];
      // The column rises into its place as it fades in.
      const come = got(m.cols[name], place), lift = y + away(come);
      ctx.globalAlpha = come;
      label_(ctx, running ? 'calling' : outcome, x, lift + 4, running ? INK : (outcome === 'refused' ? RED : (outcome === 'failed' ? INK : DIM)));
      // The slots: one that was lost before is red, the one of the call that runs is bright, a free one is dim.
      const taken = running ? version.during[place] : version.taken[place];
      for (let slot = 0; slot < limit; slot += 1) {
        const lost = running ? slot < taken - 1 : slot < taken;
        bar(x + slot * BAND.gap, lift + 12, BAND.box, BAND.box, lost ? RED : (running && slot === taken - 1 ? INK : TRACK));
      }
      // A call that failed and whose slot came back all the same. Its mark grows from its left.
      if (!running && outcome === 'failed' && (place === 0 ? version.taken[0] === 0 : version.taken[place] === version.taken[place - 1])) {
        const grown = got(m.marks[name], place);
        bar(x, lift + 28, BAND.box * (grown === 1 ? 1 : ease(grown)), 3, GREEN);
      }
      ctx.globalAlpha = 1;
    });
  }

  // One call that fails, step by step, as shipped and with the rule.
  const failed = requests.find((request) => fails[request]);
  if (failed && scene.steps > 0 && trace.versions.rule.during[requests.indexOf(failed)] !== null) {
    const lines = walkLines(trace, failed);
    for (const name of ['shipped', 'rule']) {
      // Each line rises into its place as it fades in; the name of the call comes with the first step.
      lines[name].slice(0, scene.steps + 1).forEach(([text, color], row) => {
        const come = got(m.steps, Math.max(0, row - 1));
        ctx.globalAlpha = come;
        label_(ctx, text, STEPS[name], STEPS.top + row * STEPS.row + away(come), color);
        ctx.globalAlpha = 1;
      });
    }
  }

  // The practice variation.
  say(scene.practice, `practice: count the calls that run out of time, in except beside finally, and raise the error again`, X_NOTE, TEXT.call + rise('practice'), AMBER);

  const [shippedText, ruleText, practiceText] = linesOf(trace);
  say(scene.shippedLine, shippedText, X_NOTE, 386 + rise('shippedLine'), RED);
  say(scene.ruleLine, ruleText, X_NOTE, 404 + rise('ruleLine'), GREEN);
  say(scene.practiceLine, practiceText, X_NOTE, 422 + rise('practiceLine'), AMBER);

  // The key.
  bar(29, 442, 10, 10, TRACK);
  label_(ctx, 'a free slot', 46, 451);
  bar(139, 442, 10, 10, INK);
  label_(ctx, 'the slot of a running call', 156, 451);
  bar(356, 442, 10, 10, RED);
  label_(ctx, 'a lost slot, a refused request', 373, 451);
  bar(604, 446, 12, 3, GREEN);
  label_(ctx, 'given back in finally', 623, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);

  // The rings, last, over everything: each closes in on its part, and fades once it has made its point.
  for (const ring of m.rings) {
    const edge = boxOf(ctx, ring);
    const out = CLOSE_IN * (1 - ease(ring.close));
    ctx.globalAlpha = 1 - ring.gone;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(edge[0] - out, edge[1] - out, edge[2] + 2 * out, edge[3] + 2 * out);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
