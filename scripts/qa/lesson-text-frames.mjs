// Every-frame text audit of the lesson figures, without a browser.
//
// The browser audit (cdp-shot.mjs clip) looks at the start of each step and at
// the finished picture. A label that follows a moving line can run off the
// figure halfway through a step and be back inside by the next one; that is on
// no frame the browser audit sees. This audit draws every tenth of a second of
// every lesson figure into a recording context and judges each text:
//
//   clipped   a visible text (alpha 0.3 or more) reaches past an edge of the
//             drawing, measured in the widest face the figures can get: they
//             name ui-monospace first, about 0.6 em a character on Apple
//             devices, where Consolas on Windows is 0.55 em;
//   overlap   two clearly visible texts (alpha 0.6 or more) share a quarter of
//             the smaller one's box. A text that glides across another overlaps
//             it for a moment, which is motion and not a defect, so an overlap
//             is reported with how long it lasts, and counts as lasting from
//             LASTING_SECONDS on, or when it is there at the start of a step
//             or in the finished picture, the frames a reader rests on.
//
// It works on any lesson whose visuals follow the model contract: a
// <name>Model.js exporting W, H, buildTrace, buildTimeline, sceneAt, drawScene,
// and a <Name>Viz.jsx that imports one JSON fixture.
//
// Usage: node scripts/qa/lesson-text-frames.mjs [slug ...]   (all lessons by default)
//        --overlaps lists the lasting overlaps; exit code 1 when a text is clipped or an overlap lasts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const WIDE_EM = 0.6;
export const FRAME_SECONDS = 0.1;
export const LASTING_SECONDS = 1.5;

const sizeOf = (font) => parseFloat((/(\d+(?:\.\d+)?)px/.exec(font) || [0, 10])[1]);
// A character's width in ems: the monospace cell, or a full em for a sign the face borrows from another font.
const emsOf = (text) => [...text].reduce((total, char) => total + (char.codePointAt(0) > 0x2000 ? 1 : WIDE_EM), 0);

// A 2D context that draws nothing and remembers every text with its box.
export function recordingContext(W, H) {
  const texts = [];
  const state = { font: '10px monospace', textAlign: 'left', textBaseline: 'alphabetic', globalAlpha: 1, matrix: [1, 0, 0, 1, 0, 0] };
  const stack = [];
  const multiply = ([a, b, c, d, e, f], [a2, b2, c2, d2, e2, f2]) => [a * a2 + c * b2, b * a2 + d * b2, a * c2 + c * d2, b * c2 + d * d2, a * e2 + c * f2 + e, b * e2 + d * f2 + f];
  const record = (text, x, y, maxWidth) => {
    const value = String(text);
    const size = sizeOf(state.font);
    let width = emsOf(value) * size;
    if (typeof maxWidth === 'number' && maxWidth > 0) width = Math.min(width, maxWidth);
    let left = x;
    if (state.textAlign === 'center') left = x - width / 2;
    else if (state.textAlign === 'right' || state.textAlign === 'end') left = x - width;
    let top = y - size * 0.78;
    if (state.textBaseline === 'middle') top = y - size * 0.5;
    else if (state.textBaseline === 'top' || state.textBaseline === 'hanging') top = y;
    else if (state.textBaseline === 'bottom') top = y - size;
    const [a, b, c, d, e, f] = state.matrix;
    const corners = [[left, top], [left + width, top], [left, top + size], [left + width, top + size]].map(([px, py]) => [a * px + c * py + e, b * px + d * py + f]);
    const xs = corners.map((corner) => corner[0]);
    const ys = corners.map((corner) => corner[1]);
    texts.push({ text: value, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys), alpha: state.globalAlpha });
  };
  const methods = {
    save: () => stack.push({ ...state, matrix: [...state.matrix] }),
    restore: () => { const previous = stack.pop(); if (previous) Object.assign(state, previous); },
    translate: (x, y) => { state.matrix = multiply(state.matrix, [1, 0, 0, 1, x, y]); },
    scale: (x, y) => { state.matrix = multiply(state.matrix, [x, 0, 0, y, 0, 0]); },
    rotate: (angle) => { state.matrix = multiply(state.matrix, [Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), 0, 0]); },
    setTransform: (a = 1, b = 0, c = 0, d = 1, e = 0, f = 0) => { state.matrix = typeof a === 'object' ? [a.a, a.b, a.c, a.d, a.e, a.f] : [a, b, c, d, e, f]; },
    resetTransform: () => { state.matrix = [1, 0, 0, 1, 0, 0]; },
    measureText: (text) => ({ width: emsOf(String(text)) * sizeOf(state.font) }),
    fillText: record,
    strokeText: record,
    createLinearGradient: () => ({ addColorStop: () => undefined }),
    createRadialGradient: () => ({ addColorStop: () => undefined }),
    getLineDash: () => [],
  };
  const ctx = new Proxy({}, {
    get: (target, key) => {
      if (key === 'canvas') return { width: W, height: H };
      if (key in methods) return methods[key];
      if (key in state && key !== 'matrix') return state[key];
      return () => undefined;
    },
    set: (target, key, value) => { if (key in state && key !== 'matrix') state[key] = value; return true; },
  });
  return { ctx, texts };
}

// What one frame's texts get wrong.
export function judgeFrame(texts, W, H) {
  const clipped = texts.filter((t) => t.alpha >= 0.3 && t.text.trim() && (t.right > W + 0.5 || t.left < -0.5 || t.bottom > H + 0.5 || t.top < -0.5));
  const overlaps = [];
  const solid = texts.filter((t) => t.alpha >= 0.6 && t.text.trim());
  for (let i = 0; i < solid.length; i += 1) {
    for (let j = i + 1; j < solid.length; j += 1) {
      const a = solid[i];
      const b = solid[j];
      if (a.text === b.text && Math.abs(a.left - b.left) < 1 && Math.abs(a.top - b.top) < 1) continue;     // the same text drawn twice in place
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w <= 0 || h <= 0) continue;
      const smaller = Math.min((a.right - a.left) * (a.bottom - a.top), (b.right - b.left) * (b.bottom - b.top));
      if (smaller > 0 && (w * h) / smaller >= 0.25) overlaps.push([a, b]);
    }
  }
  return { clipped, overlaps };
}

// The lessons whose visuals follow the model contract, with what is needed to run them.
export function lessonFigures(slugs = null) {
  const scenarios = path.join(ROOT, 'scenarios');
  const found = [];
  for (const slug of fs.readdirSync(scenarios).sort()) {
    if (slugs && slugs.length && !slugs.includes(slug)) continue;
    const visuals = path.join(scenarios, slug, 'visuals');
    if (!fs.existsSync(visuals)) continue;
    const files = fs.readdirSync(visuals);
    const model = files.find((name) => /Model\.js$/.test(name));
    const wrapper = files.find((name) => /Viz\.jsx$/.test(name));
    if (!model || !wrapper) { found.push({ slug, skipped: 'no <name>Model.js with a <Name>Viz.jsx' }); continue; }
    const source = fs.readFileSync(path.join(visuals, wrapper), 'utf8');
    const fixtures = [...source.matchAll(/from '(\.\.\/python\/fixtures\/[^']+\.json)\?raw'/g)].map((match) => match[1]);
    if (fixtures.length !== 1) { found.push({ slug, skipped: `${fixtures.length} JSON fixtures imported by ${wrapper}` }); continue; }
    found.push({ slug, model: path.join(visuals, model), fixture: path.join(visuals, fixtures[0]), withData: /sceneAt\(timeline, trace, data, /.test(source) });
  }
  return found;
}

export async function auditFigure(figure) {
  const module = await import(pathToFileURL(figure.model).href);
  for (const name of ['W', 'H', 'buildTrace', 'buildTimeline', 'sceneAt', 'drawScene']) {
    if (!(name in module)) return { slug: figure.slug, skipped: `${path.basename(figure.model)} does not export ${name}` };
  }
  const data = JSON.parse(fs.readFileSync(figure.fixture, 'utf8'));
  const trace = module.buildTrace(data);
  const timeline = module.buildTimeline(trace, data);
  const clipped = new Map();
  const overlaps = new Map();
  let frames = 0;
  // Every tenth of a second, plus the moments a reader can rest on: the start
  // of each step (the step buttons pause there) and the finished picture.
  const resting = new Set([...(timeline.markers || []), timeline.duration]);
  const moments = [...resting];
  for (let t = 0; t < timeline.duration; t += FRAME_SECONDS) moments.push(t);
  moments.sort((a, b) => a - b);
  for (const t of moments) {
    const scene = figure.withData ? module.sceneAt(timeline, trace, data, t) : module.sceneAt(timeline, trace, t);
    const { ctx, texts } = recordingContext(module.W, module.H);
    module.drawScene(ctx, scene, trace);      // a few models take the trace as a third argument; the others ignore it
    frames += 1;
    const verdict = judgeFrame(texts, module.W, module.H);
    for (const text of verdict.clipped) {
      const key = `${text.text} [${Math.round(text.left)}..${Math.round(text.right)} x ${Math.round(text.top)}..${Math.round(text.bottom)}]`;
      if (!clipped.has(key)) clipped.set(key, t);
    }
    for (const [a, b] of verdict.overlaps) {
      const key = `"${a.text}" over "${b.text}"`;
      const seen = overlaps.get(key) || { at: t, frames: 0, resting: false };
      seen.frames += 1;
      if (resting.has(t)) seen.resting = true;
      overlaps.set(key, seen);
    }
  }
  return { slug: figure.slug, frames, duration: timeline.duration, width: module.W, height: module.H,
    clipped: [...clipped].map(([what, at]) => ({ what, at: Number(at.toFixed(1)) })), overlaps: [...overlaps].map(([what, seen]) => ({ what, at: Number(seen.at.toFixed(1)), seconds: Number((seen.frames * FRAME_SECONDS).toFixed(1)), resting: seen.resting })) };
}

export async function auditAll(slugs = null) {
  const results = [];
  for (const figure of lessonFigures(slugs)) {
    if (figure.skipped) { results.push(figure); continue; }
    try {
      results.push(await auditFigure(figure));
    } catch (error) {
      results.push({ slug: figure.slug, failed: error.message });
    }
  }
  return results;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const showOverlaps = args.includes('--overlaps');
  const results = await auditAll(args.filter((arg) => !arg.startsWith('--')));
  let clippedFigures = 0;
  let overlapFigures = 0;
  for (const result of results) {
    if (result.skipped) { console.log(`${result.slug}: skipped (${result.skipped})`); continue; }
    if (result.failed) { console.log(`${result.slug}: FAILED ${result.failed}`); clippedFigures += 1; continue; }
    if (result.clipped.length) clippedFigures += 1;
    const lasting = result.overlaps.filter((item) => item.seconds >= LASTING_SECONDS || item.resting);
    if (lasting.length) overlapFigures += 1;
    console.log(`${result.slug}: ${result.frames} frames over ${result.duration.toFixed(1)} s, ${result.clipped.length} clipped, ${lasting.length} lasting overlaps (${result.overlaps.length - lasting.length} passing)`);
    for (const item of result.clipped.slice(0, 8)) console.log(`  CLIPPED at ${item.at} s: ${item.what} in ${result.width}x${result.height}`);
    if (showOverlaps) for (const item of lasting.slice(0, 10)) console.log(`  OVERLAP from ${item.at} s for ${item.seconds} s${item.resting ? ', on a frame a reader rests on' : ''}: ${item.what}`);
  }
  const audited = results.filter((result) => !result.skipped && !result.failed).length;
  console.log(`\n${audited} figures audited at ${WIDE_EM} em a character, every ${FRAME_SECONDS} s: ${clippedFigures} with clipped text, ${overlapFigures} with a lasting overlap`);
  process.exitCode = clippedFigures || overlapFigures ? 1 : 0;
}
