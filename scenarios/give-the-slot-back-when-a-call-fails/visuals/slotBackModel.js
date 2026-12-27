// The lesson's animation, without a DOM: the same model, as_shipped,
// by_the_rule, and serve as solution.py (and the handle of the practice
// variation), run on the same ten requests (python/fixtures/requests.json),
// recorded as a trace, laid out on a reading-pace timeline, and turned into a
// drawable scene for any moment. Tests compare the trace with
// python/fixtures/expected-trace.json, which the Python suite derives from the
// real functions, so the picture cannot drift.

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

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (t, from, duration) => clamp01((t - from) / duration);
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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    names: state('start', 0.3, 0.6),
    shipped: at(shipped, trace.versions.shipped),
    rule: at(rule, trace.versions.rule),
    shippedLine: state('after', 2.8, 0.5),
    ruleLine: state('rule', 3.7, 0.5),
    // The four lines about one call that fails, one after another.
    steps: Math.ceil(state('order', 0.4, 2.4) * 4),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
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
  const { limit, requests, fails, practice } = trace;
  label_(ctx, `${several(limit, 'slot', 'slots')}, ${several(requests.length, 'request', 'requests')} one after another: what does a call that fails cost?`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a column for each request: what became of it, and the slots that are taken after it', X_NOTE, 50, DIM);

  for (const [name, title] of [['shipped', 'as shipped'], ['rule', 'with the rule']]) {
    const version = trace.versions[name], y = BAND[name], { done, live } = scene[name];
    say(scene.names, title, X_NOTE, y + 4, INK);
    // The slots that are taken now: after the last request that is done, or while a call runs.
    const now = live >= 0 ? version.during[live] : (done > 0 ? version.taken[done - 1] : 0);
    if (scene.names > 0) label_(ctx, `slots taken: ${now}`, X_NOTE, y + 22, live < 0 && now > 0 ? RED : DIM);
    requests.forEach((request, place) => {
      const x = BAND.left + place * BAND.pitch;
      say(scene.names, request, x, y - 12, DIM);
      if (place >= done && place !== live) return;
      const running = place === live, outcome = version.log[place][1];
      label_(ctx, running ? 'calling' : outcome, x, y + 4, running ? INK : (outcome === 'refused' ? RED : (outcome === 'failed' ? INK : DIM)));
      // The slots: one that was lost before is red, the one of the call that runs is bright, a free one is dim.
      const taken = running ? version.during[place] : version.taken[place];
      for (let slot = 0; slot < limit; slot += 1) {
        const lost = running ? slot < taken - 1 : slot < taken;
        bar(x + slot * BAND.gap, y + 12, BAND.box, BAND.box, lost ? RED : (running && slot === taken - 1 ? INK : TRACK));
      }
      // A call that failed and whose slot came back all the same.
      if (!running && outcome === 'failed' && (place === 0 ? version.taken[0] === 0 : version.taken[place] === version.taken[place - 1])) bar(x, y + 28, BAND.box, 3, GREEN);
    });
  }

  // One call that fails, step by step, as shipped and with the rule.
  const failed = requests.find((request) => fails[request]);
  if (failed && scene.steps > 0 && trace.versions.rule.during[requests.indexOf(failed)] !== null) {
    const error = ERROR[fails[failed]], place = requests.indexOf(failed);
    const before = trace.versions.rule.during[place] - 1;
    const lines = {
      shipped: [[`${failed} as shipped`, INK], [`1  take a slot: ${before} to ${before + 1}`, DIM], [`2  the call raises ${error}`, DIM], ['3  the line that gives the slot back is skipped', RED], ['4  the error goes on; the slot stays taken', DIM]],
      rule: [[`${failed} with the rule`, INK], [`1  take a slot: ${before} to ${before + 1}`, DIM], [`2  try: the call raises ${error}`, DIM], [`3  finally: give the slot back, ${before + 1} to ${before}`, GREEN], ['4  the error goes on to the caller', DIM]],
    };
    for (const name of ['shipped', 'rule']) {
      lines[name].slice(0, scene.steps + 1).forEach(([text, color], row) => label_(ctx, text, STEPS[name], STEPS.top + row * STEPS.row, color));
    }
  }

  // The practice variation.
  say(scene.practice, `practice: count the calls that run out of time, in except beside finally, and raise the error again`, X_NOTE, TEXT.call, AMBER);

  const { shipped, rule } = trace.versions;
  const last = (version) => (version.taken.length ? version.taken[version.taken.length - 1] : 0);
  say(scene.shippedLine, `as shipped: ${counts(shipped)}; ${several(last(shipped), 'slot', 'slots')} still taken, with no call running`, X_NOTE, 386, RED);
  say(scene.ruleLine, `with the rule: ${counts(rule)}; ${several(last(rule), 'slot', 'slots')} still taken`, X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: ${counted(practice)}; ${several(practice.taken, 'slot', 'slots')} still taken`, X_NOTE, 422, AMBER);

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
}
