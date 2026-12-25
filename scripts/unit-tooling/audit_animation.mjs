// Measure the motion a visitor actually watches on every registered classic
// figure. audit_canvas_callbacks.mjs proves each figure finishes in still mode;
// it says nothing about whether the animated run moves. This driver runs the
// real init/tick/draw callbacks at the calm motion level a first-time visitor
// gets, hashes every painted frame through a recording context, and splits the
// timeline into bursts of motion separated by rests.
//
// The burst is the unit that matters. Since the 2026-08-27 owner review every
// act of a multi-act figure holds its finished picture for the full rest (two
// minutes at calm) before the next act starts, so what a reader sees on
// arriving at a page, or after pressing the figure's restart button, is the
// FIRST burst and then a long stillness. A first burst that is over in a
// second is an animation nobody watches. The audit reports, per figure and
// instance: how long each burst lasts at its own pace, how many distinct
// pictures it shows, the longest pause inside it, how long every rest lasts,
// whether the loop replays, and whether the still-mode picture matches the
// frame the animation comes to rest on.
//
// No browser, no pixels, no wall clock: the figures are deterministic, so the
// frame hashes are too. scripts/qa/motion-sweep.mjs is the real-browser
// counterpart that reads actual canvas pixels on the built pages.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker, isMainThread, parentPort, threadId, workerData } from 'node:worker_threads';
import { build } from 'esbuild';
import { LIVE_PUZZLES } from '../../src/data/puzzles.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let invocation = 0;

// A stretch with no change on the canvas at least this long ends a burst.
// Pauses inside a burst are a few seconds at most; rests are the motion
// level's rest (120 seconds at calm), so the two never blur.
export const BURST_GAP_SECONDS = 8;

// The floor a classic figure must clear to count as an animation a reader can
// follow, rather than a picture that flickers once on arrival.
export const ANIMATION_FLOOR = Object.freeze({
  // The opening burst, on every instance: the part every reader sees.
  firstBurstSeconds: 6,
  firstBurstFrames: 8,
  // A later act still has to be watchable when its turn comes. A burst of at
  // most blipFrames pictures is not an act: it is the picture settling into
  // its finished state after a rest (a caption changing once), and it is
  // exempt from the act floor.
  laterBurstSeconds: 3,
  laterBurstFrames: 4,
  blipFrames: 2,
  // A figure that sits on its first picture longer than this, on arrival or
  // after its restart button, looks like a still image at the moment the
  // reader is looking at it.
  firstChangeSeconds: 3,
  // Motion that stops this long and then resumes reads as a second burst
  // launched inside the promised rest.
  pauseInsideBurstSeconds: 5,
  // The replay after the final rest has to move as well.
  replayFrames: 4,
});

export function vizPathsByPuzzle() {
  return LIVE_PUZZLES.map((puzzle) => {
    const source = fs.readFileSync(path.join(root, 'src/content', `${puzzle.slug}.jsx`), 'utf8');
    const imports = [...source.matchAll(/import\s+(\w+)\s+from\s+['"]\.\.\/viz\/([^'"]+)['"]/g)];
    return {
      slug: puzzle.slug,
      number: puzzle.number,
      imports: imports.map((match) => ({ name: match[1], path: `src/viz/${match[2]}` })),
      wired: imports.length === 1 && new RegExp(`\\bViz\\s*:\\s*${imports[0][1]}\\b`).test(source),
    };
  });
}

// Strings (method names, colors, fonts, labels) hash once and are looked up
// afterwards; a figure repeats a few dozen of them across thousands of frames.
const stringHashes = new Map();
function stringHash(text) {
  let pair = stringHashes.get(text);
  if (!pair) {
    let a = 0x811c9dc5;
    let b = 5381;
    for (let i = 0; i < text.length; i += 1) {
      const code = text.charCodeAt(i);
      a = Math.imul(a ^ code, 16777619);
      b = (Math.imul(b, 33) + code) | 0;
    }
    pair = [a | 0, b | 0];
    if (stringHashes.size < 400_000) stringHashes.set(text, pair);
  }
  return pair;
}
const SUSPICIOUS_TEXT = /\b(?:NaN|undefined|Infinity)\b|\[object Object\]/;

// A canvas context that paints nothing and remembers everything: every call
// and every property write folds into one digest, so two frames are equal
// exactly when the figure issued the same drawing commands with the same
// values. Numbers are rounded to a hundredth of a logical unit, far below
// what a reader could see.
function recordingContext(width, height) {
  // Two independent 32 bit accumulators: a frame comparison that collides in
  // both at once is not a practical concern at a few thousand frames a figure.
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const counts = { ops: 0, text: 0, nonfinite: 0, suspicious: [] };
  const props = {
    globalAlpha: 1, lineWidth: 1, font: '10px sans-serif', fillStyle: '#000000', strokeStyle: '#000000',
    textAlign: 'start', textBaseline: 'alphabetic', lineCap: 'butt', lineJoin: 'miter', miterLimit: 10,
    shadowBlur: 0, shadowColor: 'rgba(0, 0, 0, 0)', shadowOffsetX: 0, shadowOffsetY: 0,
    globalCompositeOperation: 'source-over', lineDashOffset: 0, imageSmoothingEnabled: true,
    direction: 'ltr', letterSpacing: '0px', filter: 'none',
  };
  const mix = (x) => {
    h1 = Math.imul(h1 ^ x, 16777619);
    h2 = (Math.imul(h2 + x, 0x85ebca6b) ^ (h2 >>> 13)) | 0;
  };
  const mixString = (text) => { const pair = stringHash(text); mix(pair[0]); mix(pair[1]); };
  const mixValue = (value) => {
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) { counts.nonfinite += 1; mix(0x7fc00000); return; }
      const scaled = Math.round(value * 100);
      mix(scaled | 0);
      mix(Math.floor(scaled / 4294967296) | 0);
    } else if (typeof value === 'string') mixString(value);
    else if (Array.isArray(value)) { mix(0x5b); for (const item of value) mixValue(item); mix(0x5d); }
    else if (value && typeof value.__signature === 'function') mixString(value.__signature());
    else if (value && value.data && typeof value.width === 'number') {
      mix(value.width); mix(value.height);
      const { data } = value;
      for (let i = 0; i < data.length; i += 1) h1 = Math.imul(h1 ^ data[i], 16777619);
      mix(h1);
    } else if (value && typeof value === 'object') mixString(`object:${value.__kind || 'plain'}`);
    else mixString(String(value));
  };
  const call = (name, args) => {
    counts.ops += 1;
    mixString(name);
    for (let i = 0; i < args.length; i += 1) mixValue(args[i]);
    mix(0x3b);
  };
  const paint = (kind, args) => {
    call(kind, args);
    return { __kind: kind, addColorStop: (offset, color) => call('stop', [offset, color]) };
  };
  // A whole-surface replacement (a resize, or an image put over everything)
  // forgets what was drawn before, as the pixels of a real canvas would.
  const reset = () => { h1 = 0x811c9dc5; h2 = 0x9e3779b9; };
  const fixed = {
    putImageData: (image, x, y, ...rest) => {
      if (x === 0 && y === 0 && rest.length === 0 && image && image.width >= width && image.height >= height) reset();
      call('putImageData', [image, x, y, ...rest]);
    },
    canvas: { width, height },
    measureText: (value) => ({ width: String(value).length * 6 }),
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    createLinearGradient: (...args) => paint('linear', args),
    createRadialGradient: (...args) => paint('radial', args),
    createConicGradient: (...args) => paint('conic', args),
    createPattern: (...args) => paint('pattern', args.slice(1)),
    getLineDash: () => [],
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    isPointInPath: () => false,
    fillText: (...args) => {
      counts.text += 1;
      const text = String(args[0]);
      if (counts.suspicious.length < 3 && SUSPICIOUS_TEXT.test(text)) counts.suspicious.push(text.slice(0, 120));
      call('fillText', args);
    },
    strokeText: (...args) => { counts.text += 1; call('strokeText', args); },
  };
  const methods = new Map();
  return new Proxy(fixed, {
    get(target, key) {
      if (key === '__digest') return () => `${h1 >>> 0}.${h2 >>> 0}`;
      if (key === '__counts') return counts;
      if (typeof key === 'symbol') return undefined;
      if (key in target) return target[key];
      if (key in props) return props[key];
      let method = methods.get(key);
      if (!method) { method = (...args) => call(key, args); methods.set(key, method); }
      return method;
    },
    set(target, key, value) {
      props[key] = value;
      call(`=${String(key)}`, [value]);
      return true;
    },
  });
}

function offscreenCanvas() {
  let context = null;
  let width = 300;
  let height = 150;
  const resized = () => { context = null; };
  return {
    get width() { return width; },
    set width(value) { width = value; resized(); },
    get height() { return height; },
    set height(value) { height = value; resized(); },
    getContext() { context ||= recordingContext(width, height); return context; },
    __signature() { return `${width}x${height}:${context ? context.__digest() : 'empty'}`; },
  };
}

async function bundleVisualizations(vizPaths) {
  const cacheDir = path.join(root, 'node_modules', '.cache', 'animation-audit');
  fs.mkdirSync(cacheDir, { recursive: true });
  // Worker threads share a process id, so the thread id keeps their bundles apart.
  const bundlePath = path.join(cacheDir, `animation-${process.pid}-${threadId}-${invocation++}.mjs`);
  const cycleCounters = new Set();
  await build({
    stdin: {
      contents: [
        "export { setLevel, getLevel, PACE_KEY } from './src/lib/motion.js';",
        ...vizPaths.map((name, index) => `import Viz${index} from './${name}';`),
        `export const components = [${vizPaths.map((_, index) => `Viz${index}`).join(',')}];`,
      ].join('\n'),
      resolveDir: root, loader: 'jsx',
    },
    outfile: bundlePath, bundle: true, format: 'esm', platform: 'node', jsx: 'automatic',
    external: ['react/jsx-runtime'], logLevel: 'silent',
    plugins: [{
      name: 'capture-animation',
      setup(builder) {
        builder.onResolve({ filter: /^react$/ }, () => ({ path: 'hooks', namespace: 'audit' }));
        builder.onLoad({ filter: /.*/, namespace: 'audit' }, () => ({
          contents: `
            export const useRef = (value, tag) => {
              const ref = { current: value };
              if (tag === 'cycle') globalThis.__animationAudit.cycleRefs.push(ref);
              return ref;
            };
            export const useState = (value) => [typeof value === 'function' ? value() : value, () => {}];
            export const useEffect = () => {};
            export const useMemo = (fn) => fn();
            export const useCallback = (fn) => fn;
            export const useId = () => 'animation-audit';
          `,
          loader: 'js',
        }));
        builder.onLoad({ filter: /[\\/]useCanvasLoop\.js$/ }, (entry) => ({
          contents: fs.readFileSync(entry.path, 'utf8')
            .replace('export function useCanvasLoop(', 'function unusedCanvasLoop(')
            + '\nexport function useCanvasLoop(ref, model) { globalThis.__animationAudit.models.push(model); return { current: null }; }\n',
          loader: 'js', resolveDir: path.dirname(entry.path),
        }));
        builder.onLoad({ filter: /[\\/]viz[\\/].*\.jsx$/ }, (entry) => {
          const source = fs.readFileSync(entry.path, 'utf8');
          const contents = source.replace(/(const\s+cycle(?:Ref)?\s*=\s*useRef\()0(\))/g, (match, prefix, suffix) => {
            cycleCounters.add(path.relative(root, entry.path).replaceAll('\\', '/'));
            return `${prefix}globalThis.__animationAudit.cycle, 'cycle'${suffix}`;
          });
          return { contents, loader: 'jsx', resolveDir: path.dirname(entry.path) };
        });
      },
    }],
  });
  const bundled = await import(pathToFileURL(bundlePath).href);
  fs.rmSync(bundlePath, { force: true });
  return { bundled, cycleCounters };
}

function mount(bundled, component, cycle) {
  globalThis.__animationAudit = { cycle, models: [], cycleRefs: [] };
  component();
  const { models, cycleRefs } = globalThis.__animationAudit;
  if (models.length !== 1) throw new Error(`Expected one canvas model, captured ${models.length}`);
  const model = models[0];
  const pace = Math.max(16, Math.round((model.stepMs ?? 40) * bundled.getLevel().stepScale));
  const state = model.init();
  state[bundled.PACE_KEY] = pace;
  const frame = () => {
    const context = recordingContext(model.width, model.height);
    model.draw(context, state, model.width, model.height);
    return { digest: context.__digest(), counts: context.__counts };
  };
  return { model, state, pace, frame, cycleRef: cycleRefs[0] || null };
}

const round2 = (value) => Math.round(value * 100) / 100;

// One instance of one figure. `depth` is 'first' (stop painting once the
// opening burst has ended; enough for the floor every reader meets) or 'full'
// (paint through every act and every rest).
function measureFigure(bundled, component, cycle, { level = 'calm', depth = 'full' } = {}) {
  // The still picture first: what a reader with motion switched off is shown.
  bundled.setLevel('still');
  const still = mount(bundled, component, cycle);
  const stillBudget = still.model.maxTicks || 20_000;
  let stillTicks = 0;
  let stillDone = false;
  while (stillTicks < stillBudget) {
    stillTicks += 1;
    if (still.model.tick(still.state) === false) { stillDone = true; break; }
  }
  const stillFrame = still.frame();

  bundled.setLevel(level);
  const live = mount(bundled, component, cycle);
  const { model, state, pace } = live;
  const restSeconds = bundled.getLevel().restSeconds;
  const restTicks = Math.max(1, Math.ceil((restSeconds * 1000) / pace));
  const gapTicks = Math.max(2, Math.ceil((BURST_GAP_SECONDS * 1000) / pace));
  // Inside a long stillness a frame every quarter second is plenty to notice
  // the next burst starting.
  const coarse = Math.max(1, Math.round(250 / pace));
  const cap = restTicks * 80 + 40_000;

  let minOps = Infinity;
  let maxText = 0;
  let nonfinite = stillFrame.counts.nonfinite;
  const suspicious = new Set(stillFrame.counts.suspicious);
  let lastDigest = null;
  const paint = () => {
    const { digest, counts } = live.frame();
    minOps = Math.min(minOps, counts.ops);
    maxText = Math.max(maxText, counts.text);
    nonfinite += counts.nonfinite;
    for (const text of counts.suspicious) suspicious.add(text);
    return digest;
  };
  lastDigest = paint();
  const events = [{ tick: 0, digest: lastDigest }];
  let lastChange = 0;
  let restartAt = -1;
  let endedAt = -1;
  let paintingStopped = false;
  for (let tick = 1; tick <= cap; tick += 1) {
    const more = model.tick(state);
    if (more === false) { endedAt = tick; break; }
    if (live.cycleRef && live.cycleRef.current !== cycle) { restartAt = tick; break; }
    const quiet = tick - lastChange;
    if (depth === 'first' && quiet > gapTicks) { paintingStopped = true; continue; }
    if (quiet > gapTicks && tick % coarse !== 0) continue;
    const digest = paint();
    if (digest !== lastDigest) {
      events.push({ tick, digest });
      lastDigest = digest;
      lastChange = tick;
    }
  }

  // Bursts: maximal runs of changes with no stillness of BURST_GAP_SECONDS.
  const bursts = [];
  let open = null;
  for (const event of events) {
    if (!open || event.tick - open.endTick > gapTicks) {
      open = { startTick: event.tick, endTick: event.tick, digests: new Set(), changes: 0, quietTicks: 0 };
      bursts.push(open);
    } else {
      open.quietTicks = Math.max(open.quietTicks, event.tick - open.endTick - 1);
      open.changes += 1;
    }
    open.digests.add(event.digest);
    open.endTick = event.tick;
  }
  const seconds = (ticks) => round2((ticks * pace) / 1000);
  const burstRows = bursts.map((burst, index) => ({
    index,
    startSeconds: seconds(burst.startTick),
    seconds: seconds(burst.endTick - burst.startTick),
    frames: burst.digests.size,
    changes: burst.changes,
    pauseSeconds: seconds(burst.quietTicks),
  }));
  const rests = [];
  for (let i = 1; i < bursts.length; i += 1) rests.push(seconds(bursts[i].startTick - bursts[i - 1].endTick));
  const finalRest = restartAt >= 0 && !paintingStopped ? seconds(restartAt - 1 - bursts[bursts.length - 1].endTick) : null;

  // The replay: a fresh run has to move too.
  const replay = new Set();
  let replayIsNewInstance = false;
  if (restartAt >= 0) {
    const seen = new Set(events.map((event) => event.digest));
    const budget = Math.min(500, Math.max(60, gapTicks));
    for (let extra = 0; extra <= budget; extra += 1) {
      if (extra) model.tick(state);
      const digest = paint();
      replay.add(digest);
      if (!seen.has(digest)) replayIsNewInstance = true;
    }
  }

  return {
    cycle,
    level,
    depth,
    stepMs: model.stepMs ?? 40,
    paceMs: pace,
    stillTicks,
    stillDone,
    bursts: burstRows,
    // How long the figure sits on its first picture before anything moves.
    firstChangeSeconds: events.length > 1 ? seconds(events[1].tick) : null,
    rests,
    finalRestSeconds: finalRest,
    restSecondsPromised: restSeconds,
    restartAtSeconds: restartAt >= 0 ? seconds(restartAt) : null,
    endedAt,
    replayFrames: replay.size,
    replayIsNewInstance,
    restFrameMatchesStill: depth === 'full' && restartAt >= 0 ? lastDigest === stillFrame.digest : null,
    minDrawOps: minOps,
    maxTextCalls: maxText,
    nonfiniteArguments: nonfinite,
    suspiciousText: [...suspicious].slice(0, 3),
  };
}

export function judge(run, floor = ANIMATION_FLOOR) {
  const problems = [];
  if (!run.stillDone) problems.push('the still picture never finishes inside its tick budget');
  const first = run.bursts[0];
  if (!first || first.changes === 0) problems.push('the picture never changes on arrival: there is no animation');
  else {
    if (run.firstChangeSeconds > floor.firstChangeSeconds) problems.push(`the figure sits on its first picture for ${run.firstChangeSeconds}s before anything moves (ceiling ${floor.firstChangeSeconds}s)`);
    if (first.seconds < floor.firstBurstSeconds) problems.push(`the opening burst lasts ${first.seconds}s (floor ${floor.firstBurstSeconds}s)`);
    if (first.frames < floor.firstBurstFrames) problems.push(`the opening burst shows ${first.frames} distinct pictures (floor ${floor.firstBurstFrames})`);
  }
  for (const burst of run.bursts) {
    if (burst.pauseSeconds > floor.pauseInsideBurstSeconds) problems.push(`burst ${burst.index + 1} stops for ${burst.pauseSeconds}s and then resumes (ceiling ${floor.pauseInsideBurstSeconds}s)`);
    if (burst.index === 0 || burst.frames <= floor.blipFrames) continue;
    if (burst.seconds < floor.laterBurstSeconds) problems.push(`burst ${burst.index + 1} lasts ${burst.seconds}s (floor ${floor.laterBurstSeconds}s)`);
    if (burst.frames < floor.laterBurstFrames) problems.push(`burst ${burst.index + 1} shows ${burst.frames} distinct pictures (floor ${floor.laterBurstFrames})`);
  }
  // A quarter of a second of slack covers the coarse sampling inside a rest.
  const promised = run.restSecondsPromised - 0.5;
  run.rests.forEach((rest, index) => {
    if (rest < promised) problems.push(`the rest after burst ${index + 1} is ${rest}s, shorter than the ${run.restSecondsPromised}s the motion level promises`);
  });
  if (run.finalRestSeconds !== null && run.finalRestSeconds < promised) problems.push(`the finished picture rests ${run.finalRestSeconds}s, shorter than the ${run.restSecondsPromised}s the motion level promises`);
  if (run.endedAt >= 0) problems.push(`the animated loop stops for good at tick ${run.endedAt} instead of resting and replaying`);
  else if (run.restartAtSeconds === null) problems.push('the run never rests and replays inside the audit budget');
  else if (run.replayFrames < floor.replayFrames) problems.push(`the replay shows only ${run.replayFrames} distinct pictures`);
  if (run.restFrameMatchesStill === false) problems.push('the still picture differs from the frame the animation comes to rest on (animation state kept in draw, or a total the model never tracked)');
  if (run.nonfiniteArguments) problems.push(`${run.nonfiniteArguments} non-finite drawing arguments`);
  if (run.suspiciousText.length) problems.push(`suspicious drawn text: ${run.suspiciousText.join(' | ')}`);
  return problems;
}

// The measuring itself: every figure in `wiring`, in this thread.
async function measureFigures(wiring, { cycles, depth, level, quiet }) {
  const usable = wiring.filter((row) => row.imports.length === 1 && row.wired && fs.existsSync(path.join(root, row.imports[0].path)));
  const { bundled, cycleCounters } = await bundleVisualizations(usable.map((row) => row.imports[0].path));

  const previousGlobals = new Map(['getComputedStyle', 'document', '__animationAudit']
    .map((key) => [key, { own: Object.hasOwn(globalThis, key), value: globalThis[key] }]));
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
  globalThis.document = {
    documentElement: { setAttribute() {} },
    createElement: (tag) => {
      if (tag !== 'canvas') throw new Error(`Unexpected DOM request: ${tag}`);
      return offscreenCanvas();
    },
  };

  const figures = [];
  try {
    for (const row of wiring) {
      const figure = { slug: row.slug, number: row.number, path: row.imports[0]?.path || null, runs: [], problems: [] };
      if (row.imports.length !== 1) figure.problems.push(`the content module imports ${row.imports.length} visualization modules (expected exactly one)`);
      else if (!row.wired) figure.problems.push('the imported visualization is not wired to content.Viz');
      else if (!usable.includes(row)) figure.problems.push('the visualization file is missing');
      else {
        if (!cycleCounters.has(row.imports[0].path)) figure.problems.push('no cycle counter: the figure cannot show a fresh instance on replay');
        const component = bundled.components[usable.indexOf(row)];
        for (let cycle = 0; cycle < cycles; cycle += 1) {
          try {
            const run = measureFigure(bundled, component, cycle, { level, depth });
            figure.runs.push(run);
            for (const problem of judge(run)) figure.problems.push(`instance ${cycle}: ${problem}`);
          } catch (error) {
            figure.problems.push(`instance ${cycle}: ${error.message}`);
          }
        }
      }
      figures.push(figure);
      if (!quiet && figure.problems.length) console.log(`${String(figure.number).padStart(3)} ${figure.slug}: ${figure.problems.join(' | ')}`);
    }
  } finally {
    for (const [key, previous] of previousGlobals) {
      if (previous.own) globalThis[key] = previous.value;
      else delete globalThis[key];
    }
  }
  return figures;
}

// The same measuring spread over worker threads, one slice of figures each.
// The figures are independent and the work is pure computation, so the wall
// time falls almost in proportion to the cores used.
function measureInWorkers(wiring, options, workers) {
  const slices = Array.from({ length: Math.min(workers, wiring.length) }, () => []);
  wiring.forEach((row, index) => slices[index % slices.length].push(row.slug));
  return Promise.all(slices.map((slugs) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { animationAudit: { ...options, slugs } } });
    worker.once('message', resolve);
    worker.once('error', reject);
    worker.once('exit', (code) => { if (code) reject(new Error(`animation audit worker exited ${code}`)); });
  }))).then((parts) => parts.flat());
}

export async function auditAnimation({
  cycles = 3, depth = 'full', level = 'calm', output: outputPath = 'build/audit/animation.json', slugs = null, quiet = false, workers = 1,
} = {}) {
  if (!Number.isSafeInteger(cycles) || cycles < 1) throw new Error('Invalid cycles');
  if (!['first', 'full'].includes(depth)) throw new Error('Invalid depth');
  if (!Number.isSafeInteger(workers) || workers < 1) throw new Error('Invalid workers');
  const output = outputPath ? path.resolve(root, outputPath) : null;
  if (output) fs.mkdirSync(path.dirname(output), { recursive: true });
  const wiring = vizPathsByPuzzle().filter((row) => !slugs || slugs.includes(row.slug));
  const options = { cycles, depth, level, quiet };
  const measured = workers > 1 && wiring.length > 1
    ? await measureInWorkers(wiring, options, workers)
    : await measureFigures(wiring, options);
  const order = new Map(wiring.map((row, index) => [row.slug, index]));
  const report = {
    generatedAt: new Date().toISOString(),
    scope: `Real canvas callbacks of every registered classic figure at the ${level} motion level, every painted frame hashed, the timeline split into bursts of motion and rests (${depth === 'first' ? 'opening burst only' : 'every act and rest'})`,
    limitations: 'No pixels, fonts, browser effects, or mode buttons are exercised, and no figure is checked against an independent mathematical oracle here. Frame equality is equality of drawing commands. A burst that starts after a rest is located to a quarter of a second.',
    floor: ANIMATION_FLOOR,
    burstGapSeconds: BURST_GAP_SECONDS,
    level,
    depth,
    cyclesPerFigure: cycles,
    figures: measured.sort((a, b) => order.get(a.slug) - order.get(b.slug)),
    summary: {},
  };
  if (workers > 1 && !quiet) {
    for (const figure of report.figures) {
      if (figure.problems.length) console.log(`${String(figure.number).padStart(3)} ${figure.slug}: ${figure.problems.join(' | ')}`);
    }
  }
  const firstBursts = report.figures.flatMap((figure) => figure.runs.map((run) => run.bursts[0])).filter(Boolean);
  const median = (values) => { const sorted = [...values].sort((a, b) => a - b); return sorted.length ? sorted[Math.floor(sorted.length / 2)] : null; };
  report.summary = {
    puzzles: report.figures.length,
    measured: report.figures.filter((figure) => figure.runs.length === cycles).length,
    passing: report.figures.filter((figure) => figure.problems.length === 0).length,
    failing: report.figures.filter((figure) => figure.problems.length).length,
    instances: firstBursts.length,
    medianOpeningBurstSeconds: median(firstBursts.map((burst) => burst.seconds)),
    medianOpeningBurstFrames: median(firstBursts.map((burst) => burst.frames)),
    shortestOpeningBurstSeconds: firstBursts.length ? Math.min(...firstBursts.map((burst) => burst.seconds)) : null,
    multiActFigures: report.figures.filter((figure) => figure.runs.some((run) => run.bursts.length > 1)).length,
  };
  if (output) fs.writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
  if (!quiet) {
    console.log(JSON.stringify(report.summary, null, 2));
    if (output) console.log(`Evidence: ${path.relative(root, output).replaceAll('\\', '/')}`);
  }
  return report;
}

// One line per instance: every burst as seconds/pictures, then the rests.
export function burstTable(report) {
  const lines = [];
  for (const figure of report.figures) {
    lines.push(`${String(figure.number).padStart(3)} ${figure.slug} (${(figure.path || '').replace('src/viz/', '')})`);
    for (const run of figure.runs) {
      const bursts = run.bursts.map((burst) => `${burst.seconds}s/${burst.frames}f${burst.pauseSeconds > 2 ? ` pause ${burst.pauseSeconds}s` : ''}`).join('  ');
      const rests = run.depth === 'full' ? ` | rests ${[...run.rests, run.finalRestSeconds].join(', ')}` : '';
      lines.push(`      instance ${run.cycle} at ${run.paceMs}ms: ${bursts}${rests}`);
    }
    for (const problem of figure.problems) lines.push(`      PROBLEM ${problem}`);
  }
  return lines.join('\n');
}

if (!isMainThread && workerData?.animationAudit) {
  const { slugs, ...options } = workerData.animationAudit;
  const wiring = vizPathsByPuzzle().filter((row) => slugs.includes(row.slug));
  parentPort.postMessage(await measureFigures(wiring, { ...options, quiet: true }));
} else if (isMainThread && process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const options = {};
  let table = false;
  const list = (value) => value.split(',').map((item) => item.trim()).filter(Boolean);
  for (let index = 0; index < args.length; index += 1) {
    const key = args[index];
    if (key === '--quiet') { options.quiet = true; continue; }
    if (key === '--table') { table = true; options.quiet = true; continue; }
    if (!['--cycles', '--output', '--slugs', '--viz', '--depth', '--level', '--workers'].includes(key) || !args[index + 1]) throw new Error(`Invalid argument ${key}`);
    const value = args[++index];
    if (key === '--cycles') options.cycles = Number(value);
    else if (key === '--workers') options.workers = Number(value);
    else if (key === '--slugs') options.slugs = [...(options.slugs || []), ...list(value)];
    else if (key === '--viz') {
      // Name figures by their module: --viz Minimax,Sudoku
      const wanted = list(value).map((name) => `src/viz/${name.replace(/Viz(\.jsx)?$/, '')}Viz.jsx`);
      const found = vizPathsByPuzzle().filter((row) => row.imports.some((entry) => wanted.includes(entry.path)));
      const missing = wanted.filter((name) => !found.some((row) => row.imports.some((entry) => entry.path === name)));
      if (missing.length) throw new Error(`No registered puzzle uses ${missing.join(', ')}`);
      options.slugs = [...(options.slugs || []), ...found.map((row) => row.slug)];
    } else options[key.slice(2)] = value;
  }
  // Every core but one, up to eight, unless told otherwise.
  options.workers ??= Math.max(1, Math.min(8, os.availableParallelism() - 1));
  const report = await auditAnimation(options);
  if (table) {
    console.log(burstTable(report));
    console.log(JSON.stringify(report.summary));
  }
  if (report.summary.failing) process.exitCode = 1;
}
