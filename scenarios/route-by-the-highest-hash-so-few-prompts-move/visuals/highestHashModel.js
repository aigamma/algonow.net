// The lesson's animation, without a DOM: the same number_of, by_remainder,
// by_highest, and moved as solution.py (and the route of the practice answer
// and of the practice file as shipped), run on the same prompts and replicas
// (python/fixtures/prompts.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// ------------------------------------------------------------- SHA-256
// FIPS 180-4, synchronous, UTF-8 text in, lowercase hex out. The tests pin it
// to known digests and, through the trace, to Python.
const K256 = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];
const H256 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
const rotr = (x, n) => (x >>> n) | (x << (32 - n));

export function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  const bits = bytes.length * 8;
  view.setUint32(padded.length - 8, Math.floor(bits / 0x100000000));
  view.setUint32(padded.length - 4, bits >>> 0);
  const h = H256.slice();
  const w = new Uint32Array(64);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K256[i] + w[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    [a, b, c, d, e, f, g, hh].forEach((value, i) => { h[i] = (h[i] + value) >>> 0; });
  }
  return h.map((value) => value.toString(16).padStart(8, '0')).join('');
}

// number_of: a text as a very large number, its SHA-256 hash read as a number.
export const numberOf = (text) => BigInt(`0x${sha256Hex(text)}`);

// by_remainder: what shipped, the replica at the place of the hash of the prompt, with the remainder taken.
export const byRemainder = (prompt, replicas) => replicas[Number(numberOf(prompt) % BigInt(replicas.length))];

// by_highest: the replica whose hash together with the prompt is the highest.
export function byHighest(prompt, replicas) {
  let best = replicas[0];
  for (const replica of replicas) if (numberOf(`${replica}:${prompt}`) > numberOf(`${best}:${prompt}`)) best = replica;
  return best;
}

// moved: the prompts that go to another replica when the replicas change from `before` to `after`.
export const moved = (prompts, before, after, choose) => prompts.filter((prompt) => choose(prompt, before) !== choose(prompt, after));

// route, from the practice answer: the highest hash among the replicas that are up.
export const route = (prompt, replicas, down) => byHighest(prompt, replicas.filter((replica) => !down.includes(replica)));
// route as the practice file ships: the first replica that is up, for a prompt whose own replica is down.
export function routeShipped(prompt, replicas, down) {
  const best = byHighest(prompt, replicas);
  return down.includes(best) ? replicas.find((replica) => !down.includes(replica)) : best;
}

// How many prompts each replica gets, as [replica, count] in the order of the names.
function loadOf(prompts, choose) {
  const load = new Map();
  for (const prompt of prompts) load.set(choose(prompt), (load.get(choose(prompt)) ?? 0) + 1);
  return [...load.entries()].sort((one, other) => (one[0] < other[0] ? -1 : 1));
}

export function buildTrace(data) {
  const { prompts, replicas, added, down } = data;
  const more = [...replicas, added];
  return { replicas, added, rows: prompts.map((prompt) => ({ prompt, remainder: [byRemainder(prompt, replicas), byRemainder(prompt, more)], highest: [byHighest(prompt, replicas), byHighest(prompt, more)] })),
    movedByRemainder: moved(prompts, replicas, more, byRemainder), movedByHighest: moved(prompts, replicas, more, byHighest),
    practice: { down: [...down].sort(), load: loadOf(prompts, (prompt) => route(prompt, replicas, down)), shipped: loadOf(prompts, (prompt) => routeShipped(prompt, replicas, down)) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The prompts on four replicas,
// the fifth replica, the moves by remainder, the moves by highest hash, the
// prompts that stay, the two results, and the practice variation.
const DURATION = { before: 4.4, added: 4.0, remainder: 4.8, highest: 4.8, stay: 4.2, totals: 4.2, practice: 4.4 };

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const count = trace.rows.length;
  const few = trace.movedByHighest.length;
  const many = trace.movedByRemainder.length;
  const practice = trace.practice;
  const most = (load) => Math.max(...load.map(([, prompts]) => prompts));
  const gone = count - practice.load.reduce((total, [, prompts]) => total + prompts, 0) + trace.rows.filter((row) => practice.down.includes(row.highest[0])).length;
  push('before', `${count} prompts and ${trace.replicas.length} replicas, routed two ways. Either way a prompt always goes to the same replica, which has worked on it before.`);
  push('added', `A fifth replica, ${trace.added}, is added. It has not worked on any prompt yet.`);
  push('remainder', `As shipped, the place of a prompt is the remainder of its hash, and with ${trace.replicas.length + 1} replicas the remainders are others: ${many} of ${count} prompts go to another replica.`);
  push('highest', `By the highest hash a prompt moves only where ${trace.added} has the highest hash for it: ${few} of ${count} move, and every one of them to ${trace.added}.`);
  push('stay', `The other ${count - few} keep their replica, because the hashes of the old replicas for them have not changed.`);
  push('totals', `The same change, one more replica: ${many} of ${count} prompts move by remainder, and ${few} by the highest hash.`);
  push('practice', `Practice variation: ${practice.down.join(' and ')} is down. Its ${gone} prompts go to their next choice, and the fullest replica has ${most(practice.load)} prompts, and not ${most(practice.shipped)}.`);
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
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The prompts that are shown so far, each with its replica both ways.
    rows: state('before', 0.4, 2.8) * trace.rows.length,
    added: state('added', 0.5, 0.6),
    // How far the prompts that move have come on their way to their new replica, in each picture.
    slide: [state('remainder', 0.6, 2.4), state('highest', 0.6, 2.4)],
    counts: [state('remainder', 3.3, 0.5), state('highest', 3.3, 0.5)],
    stay: state('stay', 0.5, 0.6),
    shippedLine: state('totals', 0.5, 0.5),
    ruleLine: state('totals', 1.4, 0.5),
    practiceLine: state('practice', 0.6, 0.5),
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', BAND = '#1b2233';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
export const X_NAME = 28, PANEL_X = [176, 528], COL = 60, ROW_TOP = 120, ROW = 18, DOT = 8, WAS = 4, X_SECOND = 512;
export const rowY = (index) => ROW_TOP + index * ROW;
export const colX = (panel, column) => PANEL_X[panel] + column * COL;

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
  const { trace } = scene;
  const all = [...trace.replicas, trace.added];
  const count = trace.rows.length;
  label(ctx, 'twelve prompts on four replicas, and then a fifth replica: which prompts go elsewhere', X_NAME, 30, INK, 13);
  label(ctx, 'a row is a prompt and a column is a replica; a square stands in the column of the replica that the prompt goes to', X_NAME, 50, DIM);

  [['by remainder, as shipped', RED, 'remainder', trace.movedByRemainder], ['by highest hash', GREEN, 'highest', trace.movedByHighest]].forEach(([name, color, way, gone], panel) => {
    label(ctx, name, PANEL_X[panel] - 16, 80, color);
    all.forEach((replica, column) => {
      const isNew = replica === trace.added;
      // A light band for each column, and its name; the fifth one comes in when the replica is added.
      const alpha = isNew ? scene.added : 1;
      if (alpha <= 0) return;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = BAND;
      ctx.fillRect(colX(panel, column) - 13, ROW_TOP - 16, 26, count * ROW + 6);
      label(ctx, replica, colX(panel, column), 102, isNew ? INK : DIM, 9.5, 'center');
      ctx.globalAlpha = 1;
    });
    trace.rows.forEach((row, index) => {
      const appear = clamp01(scene.rows - index);
      if (appear <= 0) return;
      const y = rowY(index);
      const [before, after] = row[way].map((replica) => all.indexOf(replica));
      const goes = before !== after;
      const slide = goes ? scene.slide[panel] : 0;
      ctx.globalAlpha = appear;
      if (panel === 0) label(ctx, row.prompt, X_NAME, y, INK);
      else label(ctx, row.prompt, X_SECOND, y, DIM, 9.5, 'right');
      // Where a prompt was before it moved: a small square.
      if (slide > 0) {
        ctx.fillStyle = DIM;
        ctx.fillRect(colX(panel, before) - WAS / 2, y - 4 - WAS / 2, WAS, WAS);
      }
      // The replica of the prompt: a square that slides to its new column when the prompt moves, and is red from then on.
      ctx.fillStyle = slide > 0 ? RED : INK;
      ctx.fillRect(colX(panel, before) + (colX(panel, after) - colX(panel, before)) * slide - DOT / 2, y - 4 - DOT / 2, DOT, DOT);
      ctx.globalAlpha = 1;
    });
    const toNew = gone.every((prompt) => trace.rows.find((row) => row.prompt === prompt)[way][1] === trace.added);
    say(scene.counts[panel], `${gone.length} of ${count} prompts move${toNew ? `, all to ${trace.added}` : ''}`, PANEL_X[panel] - 16, 350, color);
  });
  say(scene.stay, `the other ${count - trace.movedByHighest.length} keep their replica`, PANEL_X[1] - 16, 364, DIM);

  const most = (load) => Math.max(...load.map(([, prompts]) => prompts));
  say(scene.shippedLine, `as shipped, by remainder: ${trace.movedByRemainder.length} of ${count} prompts go to a replica that has not worked on them`, X_NAME, 386, RED);
  say(scene.ruleLine, `by highest hash: ${trace.movedByHighest.length} of ${count} prompts move, every one of them to ${trace.added}`, X_NAME, 404, GREEN);
  say(scene.practiceLine, `practice: with ${trace.practice.down.join(' and ')} down, its prompts go to their next choice; the fullest replica has ${most(trace.practice.load)} prompts, and not ${most(trace.practice.shipped)}`, X_NAME, 422, AMBER);

  // The key.
  let x = X_NAME;
  ctx.fillStyle = INK; ctx.fillRect(x, 443, DOT, DOT);
  label(ctx, 'the replica of a prompt', x + 16, 451);
  x += 200;
  ctx.fillStyle = RED; ctx.fillRect(x, 443, DOT, DOT);
  label(ctx, 'a prompt that has moved to another replica', x + 16, 451);
  x += 320;
  ctx.fillStyle = DIM; ctx.fillRect(x + 2, 445, WAS, WAS);
  label(ctx, 'where it was', x + 16, 451);
  ctx.globalAlpha = 1;
}
