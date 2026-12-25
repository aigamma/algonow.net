// Real-browser proof that a page's figure paints and moves. The node audits
// (scripts/unit-tooling/audit_animation.mjs) run a figure's callbacks without
// a browser; this sweep loads the built page in headless Chrome, reads the
// figure's actual canvas pixels ten times a second from the moment the
// document starts, and reports what a visitor's screen showed: when the
// canvas first held ink, how many times the picture changed, when it stopped
// changing, and whether the figure's own restart button sets it moving again.
// A figure that loads below the fold (a phone) is scrolled into view first,
// as a reader would, and watched from that moment.
//
//   node scripts/qa/motion-sweep.mjs <base> <outFile.jsonl> [options] <path|@file> ...
//     --seconds N    how long to watch each page after navigation (default 10)
//     --width N      viewport width; below 700 emulates a phone (default 1200)
//     --workers N    parallel Chrome processes, one page at a time each (default 6)
//     --reduced      emulate prefers-reduced-motion: the figure must paint its
//                    finished picture once and never move
//     --no-restart   skip the restart-button probe
//
// One JSON line per page. Exit 1 when any page fails its judgement.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { withChrome } from './cdp.mjs';

// Runs before any page script. A 2d context is forced into the readback
// friendly mode so that sampling pixels does not make Chrome log its
// "multiple readback operations" advice into the page's console.
const SAMPLER = `(() => {
  if (window.__motion) return;
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attributes) {
    return original.call(this, type, type === '2d' ? { ...(attributes || {}), willReadFrequently: true } : attributes);
  };
  const samples = [];
  const origin = performance.now();
  let canvas = null;
  let context = null;
  const fnv = (data) => { let h = 2166136261; for (let i = 0; i < data.length; i += 1) { h ^= data[i]; h = Math.imul(h, 16777619); } return h >>> 0; };
  const pixels = () => {
    if (!canvas || !canvas.isConnected) { canvas = document.querySelector('.viz-frame canvas'); context = null; }
    if (!canvas || !canvas.width || !canvas.height) return null;
    context = context || canvas.getContext('2d');
    return context.getImageData(0, 0, canvas.width, canvas.height).data;
  };
  const sample = () => {
    try {
      const data = pixels();
      if (data) samples.push([Math.round(performance.now() - origin), fnv(data)]);
    } catch (error) { api.errors.push(String(error)); }
  };
  const timer = setInterval(sample, 100);
  const api = {
    samples, errors: [],
    elapsed: () => performance.now() - origin,
    stop: () => clearInterval(timer),
    mark: () => samples.length,
    facts: (from = 0) => {
      const part = samples.slice(from);
      let changes = 0; let firstChange = null; let lastChange = null;
      for (let i = 1; i < part.length; i += 1) {
        if (part[i][1] !== part[i - 1][1]) { changes += 1; if (firstChange === null) firstChange = part[i][0]; lastChange = part[i][0]; }
      }
      let colors = 0; let ink = 0;
      try {
        const data = pixels();
        if (data) {
          const seen = new Map(); let total = 0;
          for (let i = 0; i < data.length; i += 4 * 5) { const key = data[i] * 16777216 + data[i + 1] * 65536 + data[i + 2] * 256 + data[i + 3]; seen.set(key, (seen.get(key) || 0) + 1); total += 1; }
          colors = seen.size; ink = total ? 1 - Math.max(...seen.values()) / total : 0;
        }
      } catch (error) { api.errors.push(String(error)); }
      const box = canvas ? canvas.getBoundingClientRect() : null;
      const stat = document.querySelector('.viz-stat');
      return {
        canvas: Boolean(canvas), samples: part.length, firstSample: part.length ? part[0][0] : null, lastSample: part.length ? part[part.length - 1][0] : null,
        changes, distinct: new Set(part.map((s) => s[1])).size, firstChange, lastChange,
        colors, ink: Math.round(ink * 10000) / 10000,
        store: canvas ? [canvas.width, canvas.height] : null, box: box ? [Math.round(box.width), Math.round(box.height), Math.round(box.top)] : null,
        frames: document.querySelectorAll('.viz-frame').length, canvases: document.querySelectorAll('.viz-frame canvas').length,
        buttons: [...document.querySelectorAll('.viz-controls button')].map((b) => b.textContent.trim()),
        stat: stat ? stat.textContent.trim().slice(0, 140) : null,
        level: document.documentElement.getAttribute('data-motion'),
        hidden: document.hidden, errors: api.errors.slice(0, 3),
      };
    },
  };
  window.__motion = api;
})();`;

// Bring the figure into view when the page loaded with it below the fold, and
// report when that happened and how many samples came before it.
const SCROLL_TO_FIGURE = `(() => {
  // The canvas itself decides: a figure runs only while its canvas is on
  // screen, and the frame's control row can be in view while the canvas is not.
  const target = document.querySelector('.viz-frame canvas') || document.querySelector('.viz-frame');
  if (!target) return JSON.stringify({});
  const box = target.getBoundingClientRect();
  const visible = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
  if (visible >= 0.6 * box.height) return JSON.stringify({});
  target.scrollIntoView({ block: 'center' });
  return JSON.stringify({ at: Math.round(window.__motion.elapsed()), mark: window.__motion.mark() });
})()`;

// The figure's own restart control: the first button that is not a mode
// toggle (mode toggles carry aria-pressed), or the last button when every
// one is a toggle.
const PRESS_RESTART = `(() => {
  const buttons = [...document.querySelectorAll('.viz-controls button')];
  const target = buttons.find((b) => !b.hasAttribute('aria-pressed')) || buttons[buttons.length - 1];
  if (!target) return null;
  const mark = window.__motion.mark();
  target.click();
  return { label: target.textContent.trim(), mark };
})()`;

export function judgeMotion(record, { reduced = false, restart = true, seconds = 10 } = {}) {
  const reasons = [];
  if (record.failed) return [`load failed: ${record.failed}`];
  const f = record.facts;
  if (!f.canvas || f.canvases !== 1) reasons.push(`expected one figure canvas, found ${f.canvases}`);
  if (f.samples < 5) reasons.push(`only ${f.samples} pixel samples`);
  if (f.colors < 3 || f.ink < 0.004) reasons.push(`the canvas is blank or nearly blank (${f.colors} colors, ${(f.ink * 100).toFixed(2)}% ink)`);
  if (reduced) {
    if (f.changes > 1) reasons.push(`the picture changed ${f.changes} times under reduced motion (it must paint once and hold)`);
    if (f.level !== 'still') reasons.push(`motion level is ${f.level}, not still, under reduced motion`);
  } else {
    if (f.changes < 3) reasons.push(`the picture changed only ${f.changes} time(s) in ${seconds}s: no visible animation`);
    if (restart) {
      if (!record.restart) reasons.push('no restart button in the figure controls');
      else if (record.restart.changes < 2) reasons.push(`pressing "${record.restart.label}" produced ${record.restart.changes} picture change(s): the restart control does not replay the figure`);
    }
  }
  if (f.errors.length) reasons.push(`sampler errors: ${f.errors.join(' | ')}`);
  if (record.errors.length) reasons.push(`${record.errors.length} console/runtime error(s): ${record.errors[0]}`);
  return reasons;
}

async function probe(api, base, pagePath, { seconds, width, reduced, restart }) {
  const page = await api.newPage();
  try {
    await page.send('Page.enable');
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: SAMPLER });
    const errors = await page.load(`${base}${pagePath}`, { width, height: 900, mobile: width < 700, reducedMotion: reduced });
    // A figure pauses while it is off screen, and on a phone the hero pushes
    // it below the fold. A reader scrolls to it; so does the sweep, and the
    // watch then starts from that moment instead of from navigation.
    const scrolled = JSON.parse(await page.evaluate(SCROLL_TO_FIGURE));
    const until = (scrolled.at || 0) + seconds * 1000;
    for (let guard = 0; guard < 400; guard += 1) {
      if (await page.evaluate(`window.__motion ? window.__motion.elapsed() : 0`) >= until) break;
      await sleep(250);
    }
    const facts = JSON.parse(await page.evaluate(`JSON.stringify(window.__motion.facts(${scrolled.mark || 0}))`));
    facts.scrolledAt = scrolled.at;
    let restartFacts = null;
    if (restart && !reduced) {
      const pressed = await page.evaluate(PRESS_RESTART);
      if (pressed) {
        await sleep(3200);
        const after = JSON.parse(await page.evaluate(`JSON.stringify(window.__motion.facts(${Math.max(0, pressed.mark - 1)}))`));
        restartFacts = { label: pressed.label, changes: after.changes, distinct: after.distinct };
      }
    }
    return { path: pagePath, width, reduced, facts, restart: restartFacts, errors: errors.filter((e) => !/willReadFrequently/.test(e)) };
  } catch (error) {
    return { path: pagePath, width, reduced, failed: error.message, errors: [] };
  } finally {
    await page.close().catch(() => {});
  }
}

export async function motionSweep(base, outFile, paths, { seconds = 10, width = 1200, workers = 6, reduced = false, restart = true, quiet = false } = {}) {
  mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
  writeFileSync(outFile, '');
  const queue = [...paths];
  const records = [];
  const count = Math.max(1, Math.min(workers, queue.length));
  const runWorker = (index) => withChrome(async (api) => {
    while (queue.length) {
      const pagePath = queue.shift();
      let record = await probe(api, base, pagePath, { seconds, width, reduced, restart });
      // One retry for a load that failed outright (a cold Chrome, a slow first paint).
      if (record.failed) record = await probe(api, base, pagePath, { seconds, width, reduced, restart });
      record.problems = judgeMotion(record, { reduced, restart, seconds });
      records.push(record);
      appendFileSync(outFile, JSON.stringify(record) + '\n');
      if (!quiet) {
        const f = record.facts;
        console.log(record.failed ? `${pagePath} FAILED ${record.failed}` : `${pagePath} changes=${f.changes} distinct=${f.distinct} first=${f.firstChange} last=${f.lastChange} ink=${f.ink} restart=${record.restart ? record.restart.changes : 'na'}${record.problems.length ? ` PROBLEM ${record.problems.join('; ')}` : ''}`);
      }
    }
  }, { port: 9340 + index, profile: path.join(os.tmpdir(), 'algonow-qa', `profile-motion-${9340 + index}`) });
  await Promise.all(Array.from({ length: count }, (_, index) => runWorker(index)));
  records.sort((a, b) => paths.indexOf(a.path) - paths.indexOf(b.path));
  writeFileSync(outFile, records.map((record) => JSON.stringify(record)).join('\n') + '\n');
  return records;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [base, outFile, ...rest] = process.argv.slice(2);
  if (!base || !outFile) {
    console.error('usage: motion-sweep.mjs <base> <outFile.jsonl> [--seconds N] [--width N] [--workers N] [--reduced] [--no-restart] <path|@file> ...');
    process.exit(2);
  }
  const options = {};
  const paths = [];
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg === '--reduced') options.reduced = true;
    else if (arg === '--no-restart') options.restart = false;
    else if (['--seconds', '--width', '--workers'].includes(arg)) options[arg.slice(2)] = Number(rest[++i]);
    else if (arg.startsWith('@')) paths.push(...readFileSync(arg.slice(1), 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
    else paths.push(arg);
  }
  const records = await motionSweep(base, outFile, paths, options);
  const failing = records.filter((record) => record.problems.length);
  console.log(`motion sweep done: ${records.length} pages at ${options.width || 1200}px${options.reduced ? ' (reduced motion)' : ''}, ${failing.length} with problems -> ${outFile}`);
  process.exitCode = failing.length ? 1 : 0;
}
