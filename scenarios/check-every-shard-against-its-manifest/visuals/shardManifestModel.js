// The lesson's animation, without a DOM: the same write, manifest_of, copied,
// read, check, and compared as solution.py (and both versions of check of the
// practice variation), run on the same twelve records
// (python/fixtures/shards.json), recorded as a trace, laid out on a
// reading-pace timeline, and turned into a drawable scene for any moment.
// Tests compare the trace with python/fixtures/expected-trace.json, which the
// Python suite derives from the real functions, so the picture cannot drift.
// A shard is a text of plain characters here, one character for one byte.
import { clamp01, ramp, ease, got, away, ringsFor, drawRings } from '../../../src/viz/lessonMotion.js';

export const W = 900;
export const H = 486;
export const STEP_MS = 50;             // one animation tick; the motion preference stretches it

// SHA-256 of a text of plain characters, as 64 hex digits: what hashlib.sha256 gives for the same bytes.
const ROUNDS = '428a2f9871374491b5c0fbcfe9b5dba53956c25b59f111f1923f82a4ab1c5ed5d807aa9812835b01243185be550c7dc372be5d7480deb1fe9bdc06a7c19bf174'
  + 'e49b69c1efbe47860fc19dc6240ca1cc2de92c6f4a7484aa5cb0a9dc76f988da983e5152a831c66db00327c8bf597fc7c6e00bf3d5a7914706ca635114292967'
  + '27b70a852e1b21384d2c6dfc53380d13650a7354766a0abb81c2c92e92722c85a2bfe8a1a81a664bc24b8b70c76c51a3d192e819d6990624f40e3585106aa070'
  + '19a4c1161e376c082748774c34b0bcb5391c0cb34ed8aa4a5b9cca4f682e6ff3748f82ee78a5636f84c878148cc7020890befffaa4506cebbef9a3f7c67178f2';
const words = (hex) => Array.from({ length: hex.length / 8 }, (unused, place) => parseInt(hex.slice(8 * place, 8 * place + 8), 16));
const K = words(ROUNDS);
const turn = (value, by) => (value >>> by) | (value << (32 - by));
export function sha256(text) {
  const bytes = Array.from(text, (letter) => letter.charCodeAt(0));
  const bits = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  bytes.push(0, 0, 0, 0, (bits >>> 24) & 255, (bits >>> 16) & 255, (bits >>> 8) & 255, bits & 255);
  const state = words('6a09e667bb67ae853c6ef372a54ff53a510e527f9b05688c1f83d9ab5be0cd19');
  for (let start = 0; start < bytes.length; start += 64) {
    const w = [];
    for (let place = 0; place < 16; place += 1) w.push((bytes[start + 4 * place] << 24) | (bytes[start + 4 * place + 1] << 16) | (bytes[start + 4 * place + 2] << 8) | bytes[start + 4 * place + 3]);
    for (let place = 16; place < 64; place += 1) {
      const low = turn(w[place - 15], 7) ^ turn(w[place - 15], 18) ^ (w[place - 15] >>> 3), high = turn(w[place - 2], 17) ^ turn(w[place - 2], 19) ^ (w[place - 2] >>> 10);
      w.push((w[place - 16] + low + w[place - 7] + high) | 0);
    }
    let [a, b, c, d, e, f, g, h] = state;
    for (let place = 0; place < 64; place += 1) {
      const one = (h + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + K[place] + w[place]) | 0;
      const two = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + one) | 0; d = c; c = b; b = a; a = (one + two) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((value, place) => { state[place] = (state[place] + value) | 0; });
  }
  return state.map((value) => (value >>> 0).toString(16).padStart(8, '0')).join('');
}

const sorted = (names) => [...names].sort();
const count = (text, piece) => text.split(piece).length - 1;
// write: the records as shards, one record a line. A name has three digits, so that the names sort as the shards come.
export function write(records, perShard) {
  const shards = {};
  for (let start = 0; start < records.length; start += perShard) shards[`shard-${String(start / perShard).padStart(3, '0')}`] = records.slice(start, start + perShard).map((record) => `${record}\n`).join('');
  return shards;
}
// manifest_of: for every shard its size in bytes, its number of records, and the SHA-256 of its bytes.
export function manifestOf(shards) {
  const manifest = {};
  for (const name of sorted(Object.keys(shards))) manifest[name] = { bytes: shards[name].length, records: count(shards[name], '\n'), sha256: sha256(shards[name]) };
  return manifest;
}
// copied: the copy of that night. One shard is missing, one stops in the middle of a record, one has a changed byte,
// and one arrives twice. A set that has no such shard is left as it is in that respect.
export function copied(shards) {
  const arrived = { ...shards };
  delete arrived['shard-003'];
  if (arrived['shard-002'] !== undefined) arrived['shard-002'] = arrived['shard-002'].slice(0, 15);
  if (arrived['shard-001'] !== undefined) arrived['shard-001'] = arrived['shard-001'].replace('t05 billing', 't05 bulling');
  if (arrived['shard-000'] !== undefined) arrived['shard-000-again'] = arrived['shard-000'];
  return arrived;
}
// read: every file that is there is read. What stands after the last line break of a file is left out.
export function read(arrived) {
  const records = [];
  for (const name of sorted(Object.keys(arrived))) records.push(...arrived[name].split('\n').slice(0, -1));
  return records;
}
const bytesNote = (name, data, entry) => `${name}: ${data.length} bytes where the manifest has ${entry.bytes}`;
// check: the names, then the size, then the hash of every shard. A list of what is wrong. With `hashed`, the name of
// every shard whose hash is computed is added to it; with `cheapFirst`, every name and every size is looked at
// first, and no hash is computed while one of those is wrong, as the practice answer does.
export function check(manifest, arrived, hashed = [], cheapFirst = false) {
  const problems = [], extra = sorted(Object.keys(arrived)).filter((name) => manifest[name] === undefined).map((name) => `${name}: not in the manifest`);
  const wrongHash = (name) => { hashed.push(name); return sha256(arrived[name]) !== manifest[name].sha256; };
  for (const name of sorted(Object.keys(manifest))) {
    if (arrived[name] === undefined) problems.push(`${name}: missing`);
    else if (arrived[name].length !== manifest[name].bytes) problems.push(bytesNote(name, arrived[name], manifest[name]));
    else if (!cheapFirst && wrongHash(name)) problems.push(`${name}: the right size, and another hash`);
  }
  problems.push(...extra);
  if (cheapFirst && !problems.length) for (const name of sorted(Object.keys(manifest))) if (wrongHash(name)) problems.push(`${name}: the right size, and another hash`);
  return problems;
}
// compared: how many records of the source were read twice, how many with another text, and how many not at all.
export function compared(got, records) {
  const names = got.map((record) => record.split(' ')[0]);
  let twice = 0, changed = 0, missing = 0;
  for (const record of records) {
    const name = record.split(' ')[0];
    if (names.filter((other) => other === name).length > 1) twice += 1;
    if (!names.includes(name)) missing += 1; else if (!got.includes(record)) changed += 1;
  }
  return [twice, changed, missing];
}
// What the check says of one name, for the picture: missing, extra, size, hash, or ok.
export function verdict(manifest, arrived, name) {
  if (manifest[name] === undefined) return 'extra';
  if (arrived[name] === undefined) return 'missing';
  if (arrived[name].length !== manifest[name].bytes) return 'size';
  return sha256(arrived[name]) === manifest[name].sha256 ? 'ok' : 'hash';
}

export function buildTrace(data) {
  const { records } = data;
  const shards = write(records, data.per_shard), manifest = manifestOf(shards), arrived = copied(shards);
  const got = read(arrived), [twice, changed, missing] = compared(got, records);
  const onlyByte = { ...shards };
  if (arrived['shard-001'] !== undefined) onlyByte['shard-001'] = arrived['shard-001'];
  const run = (given, cheapFirst) => { const hashed = []; return { problems: check(manifest, given, hashed, cheapFirst), hashed }; };
  const practice = (cheapFirst) => ({ night: run(arrived, cheapFirst), changed: run(onlyByte, cheapFirst) });
  return { per_shard: data.per_shard, records, manifest, arrived, shipped: { records: got, twice, changed, missing }, rule: { problems: check(manifest, arrived) },
    good: { problems: check(manifest, shards), records: read(shards).length }, practice: { shipped: practice(false), answer: practice(true) } };
}

// ---------------------------------------------------------------- timeline

// Seconds at the calm setting: a reading pace. The source and its manifest, the copy, what shipped, the names, the
// sizes, the hashes, and the practice variation.
const DURATION = { start: 4.2, copy: 4.2, shipped: 4.2, names: 4.2, sizes: 4.2, hashes: 4.6, practice: 4.4 };
export const several = (number, single, many) => (number === 1 ? `1 ${single}` : `${number} ${many}`);
export const all = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`);
// The names that the picture has a place for: those of the manifest and those that arrived, in the order of text.
export const slots = (trace) => sorted(new Set([...Object.keys(trace.manifest), ...Object.keys(trace.arrived)]));
const withVerdict = (trace, wanted) => slots(trace).filter((name) => wanted.includes(verdict(trace.manifest, trace.arrived, name)));
const damage = (shipped) => `${several(shipped.twice, 'is read twice', 'are read twice')}, ${several(shipped.changed, 'is changed', 'are changed')}, and ${several(shipped.missing, 'is missing', 'are missing')}`;

export function buildTimeline(trace) {
  const beats = [];
  let t = 0;
  const push = (kind, caption) => { beats.push({ kind, caption, start: t, duration: DURATION[kind] }); t += DURATION[kind]; };
  const { records, manifest, arrived, shipped, rule, practice } = trace;
  const shards = Object.keys(manifest).length;
  const missing = withVerdict(trace, ['missing']), extra = withVerdict(trace, ['extra']), size = withVerdict(trace, ['size']), hash = withVerdict(trace, ['hash']);
  push('start', `Every night a job writes Orbit's training set as shards: here ${several(records.length, 'record', 'records')} in ${several(shards, 'shard', 'shards')}. With the rule it also writes a manifest: the size and the SHA-256 of every shard.`);
  push('copy', Object.keys(arrived).length
    ? `The shards are copied to the training machine, and that night the copy goes wrong. ${several(Object.keys(arrived).length, 'file arrives', 'files arrive')}: ${all(sorted(Object.keys(arrived)))}.`
    : 'The shards are copied to the training machine. Here no file arrives, because none was written.');
  push('shipped', `The loader that shipped reads every file that is there, and leaves out a line that has no end. ${records.length ? `It reads ${several(shipped.records.length, 'record', 'records')}. Of the ${records.length} of the source, ${damage(shipped)}. Nothing says so.` : 'Here there is no record to read.'}`);
  push('names', missing.length || extra.length
    ? `The check of the rule begins with the names, which cost nothing to look at. Here ${[missing.length ? `${all(missing)} ${missing.length === 1 ? 'is' : 'are'} missing` : '', extra.length ? `${all(extra)} ${extra.length === 1 ? 'is' : 'are'} not in the manifest` : ''].filter(Boolean).join(', and ')}.`
    : 'The check of the rule begins with the names, which cost nothing to look at. Every name of the manifest is there, and no other.');
  push('sizes', size.length
    ? `Then the sizes, which cost nothing either. Here ${all(size.map((name) => `${name} has ${arrived[name].length} bytes where the manifest has ${manifest[name].bytes}`))}.`
    : 'Then the sizes, which cost nothing either. Every shard that is there has the size that the manifest gives.');
  push('hashes', `${hash.length ? `Then the hash, which reads every byte. Here ${all(hash)} ${hash.length === 1 ? 'has' : 'have'} the right size and another hash: a byte has changed.` : 'Then the hash, which reads every byte. No shard of the right size has another hash.'} ${rule.problems.length ? `${several(rule.problems.length, 'problem is', 'problems are')} named, and no record is read.` : 'Nothing is wrong, and the records are read.'}`);
  push('practice', `Practice variation: every name and every size first, and no hash while one of those is wrong. That night, ${several(practice.answer.night.hashed.length, 'hash is', 'hashes are')} computed where the practice file as shipped computes ${practice.shipped.night.hashed.length}.`);
  return { beats, duration: t, markers: beats.map((beat) => beat.start) };
}

// ----------------------------------------------------------------- scene

// In motion a shard of the source is written, record after record, in WRITE seconds, and a file that arrives glides
// from the shard that it is a copy of to its place in GLIDE seconds, each from the moment the picture at rest takes it in.
export const WRITE = 0.6, GLIDE = 0.5;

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
  // The rings, each around a box, a file or a name: white on each record that the loader that shipped reads a second
  // time or with another text, as its reading ends, and then on each record of the source that it never reads; red on
  // what each step of the check names, in turn, and green on each shard whose hash is the one of the manifest; and
  // amber on what the practice answer names.
  const [rings, ring] = ringsFor(beat.kind, local);
  const { records, manifest, arrived } = trace, made = sorted(Object.keys(manifest)), came = sorted(Object.keys(arrived)), names = slots(trace);
  const left = (name) => GRID.left + names.indexOf(name) * GRID.pitch, pitch = GRID.box + GRID.gap, total = trace.shipped.records.length;
  const around = (x, y, wide) => ({ box: [x - 2, y - 2, wide + 4, GRID.high + 4] });
  const file = (name) => { const lines = arrived[name].split('\n'), whole = lines.length - 1; return around(left(name), GRID.arrived, lines[whole] === '' ? whole * pitch - GRID.gap : whole * pitch + GRID.box / 2); };
  const named = (name) => ({ box: [left(name) - 4, GRID.arrived - 19, name.length * 6.3 + 8, 16] });
  const seen = new Set();
  let at = 0;
  for (const name of came) {
    arrived[name].split('\n').slice(0, -1).forEach((line, place) => {
      at += 1;
      if (seen.has(line.split(' ')[0]) || !records.includes(line)) ring(around(left(name) + place * pitch, GRID.arrived, GRID.box), INK, 'shipped', 0.4 + 2.0 * at / total);
      seen.add(line.split(' ')[0]);
    });
  }
  records.forEach((line, index) => { if (!seen.has(line.split(' ')[0])) ring(around(left(made[Math.floor(index / trace.per_shard)]) + (index % trace.per_shard) * pitch, GRID.source, GRID.box), INK, 'shipped', 2.6); });
  const missing = made.filter((name) => arrived[name] === undefined), extra = came.filter((name) => manifest[name] === undefined);
  [...missing, ...extra].forEach((name, k, list) => ring(named(name), RED, 'names', 1.2 + 2 * k / list.length));
  const size = made.filter((name) => verdict(manifest, arrived, name) === 'size');
  size.forEach((name, k) => ring(file(name), RED, 'sizes', 1.2 + 2 * k / size.length));
  const hashed = trace.practice.shipped.night.hashed;
  hashed.forEach((name, k) => ring(file(name), verdict(manifest, arrived, name) === 'ok' ? GREEN : RED, 'hashes', 1.2 + 2 * k / hashed.length));
  trace.practice.answer.night.problems.map((problem) => problem.split(':')[0])
    .forEach((name, k, list) => ring(['missing', 'extra'].includes(verdict(manifest, arrived, name)) ? named(name) : file(name), AMBER, 'practice', 1.0 + 1.5 * k / list.length));
  return { t, beatIndex, beat: beat.kind, caption: beat.caption, trace,
    // The shards of the source, one after another, and then the lines of the manifest under them.
    source: Math.ceil(state('start', 0.3, 1.4) * Object.keys(trace.manifest).length),
    manifest: state('start', 2.2, 0.6),
    // The files that arrived, one after another.
    arrived: Math.ceil(state('copy', 0.4, 2.0) * Object.keys(trace.arrived).length),
    // The records that the loader that shipped reads, one after another, and its result.
    read: Math.ceil(state('shipped', 0.4, 2.0) * trace.shipped.records.length),
    shippedLine: state('shipped', 3.0, 0.5),
    // The three steps of the check, and its result.
    names: state('names', 0.5, 0.6),
    sizes: state('sizes', 0.5, 0.6),
    hashes: state('hashes', 0.5, 0.6),
    ruleLine: state('hashes', 3.0, 0.5),
    practice: state('practice', 0.4, 0.5),
    practiceLine: state('practice', 2.6, 0.5),
    // In motion: how far the writing of each shard of the source and the glide of each file that arrived have gone, and
    // how many records the loader that shipped has read, at an even pace.
    motion: { rings, write: made.map((name, k) => state('start', 0.3 + 1.4 * k / made.length, WRITE)),
      copy: came.map((name, k) => state('copy', 0.4 + 2.0 * k / came.length, GLIDE)), read: state('shipped', 0.4, 2.0) * total },
    finished };
}

// ------------------------------------------------------------------ drawing

const INK = '#e9edf6', DIM = '#9aa5bd', BG = '#0d1119', TRACK = '#33405c';
const GREEN = '#62d98a', AMBER = '#f0b94b', RED = '#e2606c';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
// A column for every name, and two rows: the shards of the source with a line of the manifest under each, and the
// files that arrived with what the check finds under each. A record is a box with its name in it.
export const X_NOTE = 28, GRID = { left: 150, pitch: 148, box: 42, gap: 4, high: 16, source: 90, arrived: 170 }, STEPS = { top: 262, row: 18 }, TEXT = { call: 364 };
const WORDS = { missing: 'missing', extra: 'not in the manifest', hash: 'another hash', ok: 'as written' };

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
  // In motion a text rises into its place as it fades in; without motion it stands in its place.
  const m = scene.motion;
  const up = (alpha) => (m ? away(alpha) : 0);
  const say = (alpha, text, x, y, color, size = 10.5, align = 'left') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    label_(ctx, text, x, y + up(alpha), color, size, align);
    ctx.globalAlpha = 1;
  };
  const bar = (x, y, wide, high, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, wide, high); };
  const { trace } = scene;
  const { records, manifest, arrived, shipped, rule, practice } = trace;
  const names = slots(trace), made = sorted(Object.keys(manifest)), came = sorted(Object.keys(arrived));
  const xOf = (name) => GRID.left + names.indexOf(name) * GRID.pitch;
  // The records of one shard as boxes: a whole record is a box of full width with its name in it, and what stands
  // after the last line break is a narrow box with no name. In motion the boxes are written one after another (`share`
  // of them), each growing from its left, and the name of a record stands in its box once the box is whole.
  const boxes = (text, x, y, colorOf, share = 1) => {
    const lines = text.split('\n'), count = lines.length - (lines[lines.length - 1] === '' ? 1 : 0);
    lines.forEach((line, place) => {
      const whole = place < lines.length - 1, grown = clamp01(share * count - place);
      if ((!whole && line === '') || grown <= 0) return;
      const left = x + place * (GRID.box + GRID.gap);
      bar(left, y, (whole ? GRID.box : GRID.box / 2) * grown, GRID.high, colorOf(line, whole));
      if (whole && grown >= 1) label_(ctx, line.split(' ')[0], left + GRID.box / 2, y + 12, INK, 10.5, 'center');
    });
  };
  label_(ctx, `${several(made.length, 'shard', 'shards')} at the source, and what arrived: can the loader tell?`, X_NOTE, 30, INK, 13);
  label_(ctx, 'a box for each record; under a shard of the source, its line of the manifest', X_NOTE, 50, DIM);

  // In motion each shard is written as it comes, record after record, as its name rises in.
  if (scene.source > 0) say(got(m?.write, 0), 'the source', X_NOTE, GRID.source + 12, INK);
  made.slice(0, scene.source).forEach((name, k) => {
    say(got(m?.write, k), name, xOf(name), GRID.source - 8, DIM);
    boxes(write(records, trace.per_shard)[name], xOf(name), GRID.source, () => TRACK, m ? ease(m.write[k]) : 1);
    say(scene.manifest, `${manifest[name].bytes} bytes ${manifest[name].sha256.slice(0, 6)}`, xOf(name), GRID.source + 32, DIM);
  });

  if (scene.arrived > 0) say(got(m?.copy, 0), 'what arrived', X_NOTE, GRID.arrived + 12, INK);
  // The records that the loader that shipped has read so far, in the order of the names: a line under each. In motion
  // each file glides from the shard of the source that it is a copy of to its place; the line runs on at an even pace,
  // record after record; and what a step of the check finds rises in with the step.
  let before = 0;
  came.slice(0, scene.arrived).forEach((name, k) => {
    const state = verdict(manifest, arrived, name);
    const found = (state === 'extra' && scene.names > 0) || (state === 'size' && scene.sizes > 0) || ((state === 'hash' || state === 'ok') && scene.hashes > 0);
    const source = name.replace(/-again$/, ''), origin = manifest[name] === undefined && manifest[source] !== undefined ? source : name;
    const glide = m ? ease(m.copy[k]) : 1, x = xOf(origin) + (xOf(name) - xOf(origin)) * glide, y = GRID.source + (GRID.arrived - GRID.source) * glide;
    label_(ctx, name, x, y - 8, DIM);
    boxes(arrived[name], x, y, (line, whole) => (!whole ? (scene.sizes > 0 ? RED : DIM) : (state === 'hash' && scene.hashes > 0 && !records.includes(line) ? RED : TRACK)));
    const whole = arrived[name].split('\n').length - 1;
    const reading = Math.max(0, Math.min(whole, (m ? m.read : scene.read) - before));
    if (reading > 0) bar(xOf(name), GRID.arrived + GRID.high + 3, reading * (GRID.box + GRID.gap) - GRID.gap * Math.min(1, reading), 2, INK);
    before += whole;
    const step_ = state === 'extra' ? scene.names : (state === 'size' ? scene.sizes : scene.hashes);
    if (found) say(m ? step_ : 1, state === 'size' ? `${arrived[name].length} of ${manifest[name].bytes} bytes` : WORDS[state], xOf(name), GRID.arrived + 40, state === 'ok' ? GREEN : RED);
  });
  // A shard of the manifest that did not arrive has no boxes; the check of the names says so.
  if (scene.names > 0) made.filter((name) => arrived[name] === undefined).forEach((name) => { say(m ? scene.names : 1, name, xOf(name), GRID.arrived - 8, DIM); say(m ? scene.names : 1, WORDS.missing, xOf(name), GRID.arrived + 40, RED); });

  // The three steps of the check, as they are taken.
  const step = (alpha, row, text) => say(alpha, text, X_NOTE, STEPS.top + row * STEPS.row, INK);
  step(scene.names, 0, '1  the names: every shard of the manifest is there, and no other file');
  step(scene.sizes, 1, '2  the sizes: every shard has the bytes that the manifest gives');
  step(scene.hashes, 2, '3  the hashes: every shard of the right size has the SHA-256 that the manifest gives');

  // The practice variation.
  say(scene.practice, 'practice: every name and every size first, and no hash while one of those is wrong', X_NOTE, TEXT.call, AMBER);

  say(scene.shippedLine, `as shipped: ${several(shipped.records.length, 'record is', 'records are')} read, and of the ${records.length} of the source ${damage(shipped)}`, X_NOTE, 386, RED);
  say(scene.ruleLine, rule.problems.length ? `with the rule: ${several(rule.problems.length, 'problem is', 'problems are')} named, and no record is read` : 'with the rule: nothing is wrong, and the records are read', X_NOTE, 404, GREEN);
  say(scene.practiceLine, `practice: ${several(practice.answer.night.problems.length, 'problem', 'problems')} from the names and sizes, and ${several(practice.answer.night.hashed.length, 'hash', 'hashes')} computed where there were ${practice.shipped.night.hashed.length}`, X_NOTE, 422, AMBER);

  // The key.
  bar(29, 442, 16, 10, TRACK);
  label_(ctx, 'a record', 52, 451);
  bar(128, 448, 18, 2, INK);
  label_(ctx, 'read by the loader that shipped', 153, 451);
  bar(384, 442, 10, 10, RED);
  label_(ctx, 'what the check names', 401, 451);
  bar(566, 442, 10, 10, GREEN);
  label_(ctx, 'as the source wrote it', 583, 451);
  bar(778, 444, 18, 6, AMBER);
  label_(ctx, 'practice', 803, 451);
  if (m) drawRings(ctx, m.rings, (one) => one.box);
}
