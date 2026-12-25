// Capture a classic page's figure at chosen moments under a chosen motion
// level. The calm default rests two minutes between acts, so a later act of a
// multi-act figure is out of reach of a quick capture; at the standard level
// the rest is three seconds and act two arrives in under a minute.
//
//   node scripts/qa/shot-at.mjs <base> <outDir> <level> <path>@<ms>[,<ms>...] ...
//
// level is one of still, calm, slow, standard. Times are milliseconds after
// the page has loaded with that level stored. One PNG per moment. PRESS=n in
// the environment presses the figure's restart control n times before timing.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { withChrome } from './cdp.mjs';

const [base, outDir, level, ...specs] = process.argv.slice(2);
if (!base || !outDir || !['still', 'calm', 'slow', 'standard'].includes(level) || !specs.length) {
  console.error('usage: shot-at.mjs <base> <outDir> <still|calm|slow|standard> <path>@<ms>[,<ms>...] ...');
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });
const safe = (value) => value.replace(/[^a-z0-9.-]/gi, '_');

await withChrome(async (api) => {
  for (const spec of specs) {
    const [pagePath, times = '3000'] = spec.split('@');
    const page = await api.newPage();
    try {
      await page.send('Page.enable');
      // The preference is read when the first figure mounts, so it has to be
      // in storage before any page script runs.
      await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('algonow:motion', ${JSON.stringify(level)}); } catch (e) {}` });
      const errors = await page.load(`${base}${pagePath}`, { width: 1200, height: 900 });
      // PRESS=n presses the figure's own restart control n times first, which
      // moves it on to its n-th next instance (a second scene, a harder case).
      for (let press = 0; press < Number(process.env.PRESS || 0); press += 1) {
        await page.evaluate(`(() => { const buttons = [...document.querySelectorAll('.viz-controls button')]; const target = buttons.find((b) => !b.hasAttribute('aria-pressed')) || buttons[buttons.length - 1]; if (target) target.click(); })()`);
        await sleep(120);
      }
      let elapsed = 0;
      for (const moment of times.split(',').map(Number)) {
        await sleep(Math.max(0, moment - elapsed));
        elapsed = moment;
        const rect = await page.evaluate(`(() => { const el = document.querySelector('.viz-frame'); if (!el) return null; el.scrollIntoView({ block: 'start' }); const r = el.getBoundingClientRect(); return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height }; })()`);
        if (!rect) { console.log(`NOFIGURE ${pagePath}`); break; }
        const file = path.join(outDir, `${safe(pagePath)}-${level}-${moment}.png`);
        writeFileSync(file, await page.screenshot({ clip: { x: Math.max(0, rect.x - 8), y: Math.max(0, rect.y - 8), width: Math.min(1200, rect.w + 16), height: Math.min(4000, rect.h + 16), scale: 1 }, captureBeyondViewport: true }));
        console.log(`SHOT ${file}${errors.length ? ` ERRORS ${errors.length}: ${errors[0]}` : ''}`);
      }
    } finally {
      await page.close();
    }
  }
}, { port: 9360 });
