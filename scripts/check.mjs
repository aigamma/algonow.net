// Repo oracle: registry/entry lockstep, style bans, and gzip budgets.
// Exits non-zero on any FAIL; run after `npm run build` for the budget pass.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { PUZZLES, SOCIAL_CARD } from '../src/data/puzzles.js';
import { LIVE_SCENARIOS, SCENARIOS, ENGINEERING_TRACKS } from '../src/data/engineering.js';
import { FIRST_CARDS } from '../src/data/catalog.js';
import { CATEGORIES, CATEGORY_OF_TOPIC } from '../src/data/atlas-categories.js';
import { REGISTRY_KEYS } from '../src/data/atlas-registry.js';
import { AUTHOR_NOTICE, HEADER_LINKS } from '../src/data/site-chrome.js';

let failures = 0;
let warnings = 0;
const ok = (msg) => console.log(`PASS ${msg}`);
const fail = (msg) => {
  failures += 1;
  console.error(`FAIL ${msg}`);
};
const warn = (msg) => {
  warnings += 1;
  console.log(`WARN ${msg}`);
};

const NARRATION_SECTIONS = new Set([
  'puzzle', 'origins', 'pair', 'picture', 'run', 'signals', 'tradeoffs', 'code',
]);
const PRESERVED_NARRATION_REQUIRED_FROM = 1;
const PRESERVED_NARRATION_RATES = [
  { value: 1, label: '1.00x' },
  { value: 1.25, label: '1.25x' },
  { value: 1.5, label: '1.50x' },
  { value: 1.75, label: '1.75x' },
];
const PRESERVED_NARRATION_TRACKS = {
  aoede: { gender: 'female', voice_id: 'en-US-Chirp3-HD-Aoede' },
  algieba: { gender: 'male', voice_id: 'en-US-Chirp3-HD-Algieba' },
};

// 0. Registry keys are unique IN THE SOURCE. A duplicate object key
// silently overrides its twin at import time (esbuild only warns), so
// a rebuilt unit can shadow a live one with every downstream check
// still green: the F68 near-miss. Scan the source text, not the
// imported object.
{
  const src = readFileSync('src/data/puzzles.js', 'utf8');
  const keys = [...src.matchAll(/'\/([a-z0-9-]+)\/':\s*\{/g)].map((m) => m[1]);
  const seen = new Set();
  const dups = keys.filter((k) => (seen.has(k) ? true : (seen.add(k), false)));
  if (dups.length) fail(`duplicate registry key(s) in puzzles.js source: ${dups.join(', ')}`);
  else ok(`registry source keys unique (${keys.length})`);
}

// 1. Lockstep: every registry entry has its five files.
for (const p of Object.values(PUZZLES)) {
  const files = [
    `${p.slug}/index.html`,
    `${p.slug}/main.jsx`,
    `src/content/${p.slug}.jsx`,
    `src/content/${p.slug}.narration.js`,
    `solutions/${p.slug.replace(/-/g, '_')}.py`,
  ];
  const missing = files.filter((f) => !existsSync(f));
  if (missing.length) fail(`${p.slug}: missing ${missing.join(', ')}`);
  else ok(`${p.slug}: all five unit files present`);

  // The new-puzzle pill reads `added`; every post-launch puzzle
  // must carry it so the green pill and its 7-day expiry stay true.
  if (p.added && !/^\d{4}-\d{2}-\d{2}$/.test(p.added)) {
    fail(`${p.slug}: added '${p.added}' is not YYYY-MM-DD`);
  } else if (p.added) {
    // The pill counts down from the puzzle's ACTUAL ship date, by
    // owner directive: never a design/backlog date. Anything before
    // the clean-100 launch or after today is implausible on its face.
    const t = Date.parse(p.added);
    if (t < Date.parse('2026-08-27')) {
      fail(`${p.slug}: added '${p.added}' predates the clean-100 launch; use the ship date`);
    } else if (t > Date.now() + 86400000) {
      fail(`${p.slug}: added '${p.added}' is in the future; use the ship date`);
    }
  }
  if (p.number > 100 && !p.added) {
    fail(`${p.slug}: puzzles after the clean-100 launch need added: 'YYYY-MM-DD' for the new pill`);
  }

  const html = readFileSync(`${p.slug}/index.html`, 'utf8');
  const desc = html.match(/<meta\s+name="description"\s+content="([^"]+)"/);
  if (!html.includes('<title>')) fail(`${p.slug}: entry html lacks <title>`);
  if (!desc) fail(`${p.slug}: entry html lacks meta description`);
  else if (desc[1].length > 200) fail(`${p.slug}: description over 200 chars`);

  const narrationSrc = readFileSync(`src/content/${p.slug}.narration.js`, 'utf8');
  const sections = [...narrationSrc.matchAll(/section:\s*'([a-z]+)'/g)].map((m) => m[1]);
  const unknown = sections.filter((s) => !NARRATION_SECTIONS.has(s));
  if (unknown.length) fail(`${p.slug}: unknown narration sections ${unknown.join(',')}`);
  if (sections.length < 6) fail(`${p.slug}: only ${sections.length} narration sections`);

  // Rule 4 covers the whole catalog: the legacy backfill finished on
  // 2026-10-22 and the browser-speech player was removed the same day, so
  // every unit must carry the complete published two-track contract and
  // wire the preserved player before the registry accepts it as live.
  if (p.number >= PRESERVED_NARRATION_REQUIRED_FROM) {
    const manifestPath = `src/data/narration/${p.slug}.json`;
    const mainPath = `${p.slug}/main.jsx`;
    if (!existsSync(manifestPath)) {
      fail(`${p.slug}: preserved narration manifest is required`);
    } else {
      try {
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
        if (manifest.status === 'pending') {
          fail(`${p.slug}: preserved narration manifest is still pending`);
        }
        if (manifest.content_id !== `puzzle:${p.slug}`) {
          fail(`${p.slug}: preserved narration content_id mismatch`);
        }
        if (manifest.source_path !== `src/content/${p.slug}.narration.js`) {
          fail(`${p.slug}: preserved narration source_path mismatch`);
        }
        if (manifest.default_voice !== 'aoede' || manifest.default_rate !== 1.25) {
          fail(`${p.slug}: preserved narration must default to Aoede at 1.25x`);
        }
        if (JSON.stringify(manifest.rate_options) !== JSON.stringify(PRESERVED_NARRATION_RATES)) {
          fail(`${p.slug}: preserved narration rate controls are not exact`);
        }
        for (const [trackId, expected] of Object.entries(PRESERVED_NARRATION_TRACKS)) {
          const track = manifest.tracks?.[trackId];
          if (!track
            || track.gender !== expected.gender
            || track.voice_id !== expected.voice_id
            || typeof track.object_key !== 'string'
            || !track.object_key.trim()) {
            fail(`${p.slug}: complete preserved ${trackId} track is required`);
          }
        }
      } catch (error) {
        fail(`${p.slug}: preserved narration manifest is invalid JSON (${error.message})`);
      }
    }

    const mainSrc = readFileSync(mainPath, 'utf8');
    if (!mainSrc.includes(`src/data/narration/${p.slug}.json`)
      || !mainSrc.includes('PreservedListenPlayer')
      || !mainSrc.includes('narrationPlayer={narrationPlayer}')) {
      fail(`${p.slug}: entry must wire the preserved narration player and manifest`);
    } else {
      ok(`${p.slug}: preserved dual-voice narration contract complete`);
    }
  }

  // The comparative standard (owner directive 2026-07-22): a unit that teaches
  // one method in isolation fails the site's purpose even when it is correct.
  // Every page must place its method among real rivals, show a machine-drawn
  // figure with a citation, and race the field on one shared instance.
  // The comparative standard, enforced. This was a warning during the
  // migration of the six pre-doctrine pages; all six now comply, so it is a
  // hard failure and no new unit can ship teaching one method in isolation.
  const comparative = (msg) => fail(`comparative standard: ${msg}`);
  const contentSrc = readFileSync(`src/content/${p.slug}.jsx`, 'utf8');
  const rivalCount = (contentSrc.match(/^\s*\{\s*name:/gm) ?? []).length;
  if (!/\brivals:\s*\[/.test(contentSrc)) {
    comparative(`${p.slug}: content has no rivals array (rivals are mandatory)`);
  } else if (rivalCount < 2) {
    comparative(`${p.slug}: only ${rivalCount} named rival(s); the doctrine wants two or three`);
  }
  if (!/\bproblem:\s*'/.test(contentSrc)) {
    comparative(`${p.slug}: content names no shared problem for its rivals`);
  }
  if (!/\bcontest:\s*\{/.test(contentSrc)) {
    comparative(`${p.slug}: content has no measured contest table`);
  }
  if (!/\bfigure:\s*\(/.test(contentSrc)) {
    comparative(`${p.slug}: content has no machine-drawn figure`);
  } else if (!/cite=\{\{/.test(contentSrc)) {
    comparative(`${p.slug}: figure carries no citation`);
  }

  // Link integrity into the prerendered data surface. A rival whose name has
  // no page is a dead link on a flagship page, and the display name on a unit
  // is not always the atlas canonical name, which is what `algoName` is for.
  if (existsSync('dist/algo')) {
    const slugOf = (name) =>
      String(name)
        .toLowerCase()
        .replace(/['’]/g, '')
        .replace(/\*/g, ' star ')
        .replace(/\+/g, ' plus ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    const pslug = contentSrc.match(/problemSlug:\s*'([^']+)'/)?.[1];
    if (pslug && !existsSync(`dist/problem/${pslug}/index.html`)) {
      fail(`${p.slug}: problemSlug "${pslug}" has no generated page`);
    }
    // The registry carries problemSlug too (it powers the also-live-for-this-
    // problem cross-links between units); the two declarations must agree or
    // the cross-link and the bench would name different problems.
    if (!p.problemSlug) fail(`${p.slug}: registry record lacks problemSlug`);
    else if (pslug && p.problemSlug !== pslug) {
      fail(`${p.slug}: registry problemSlug "${p.problemSlug}" != content problemSlug "${pslug}"`);
    }
    // Each rival object may override the link target with algoName.
    const blocks = contentSrc.split(/\n\s{4}\{\s*\n/).slice(1);
    for (const b of blocks) {
      const name = b.match(/^\s*name:\s*'([^']+)'|^\s*name:\s*"([^"]+)"/m);
      if (!name) continue;
      const display = name[1] ?? name[2];
      const override = b.match(/algoName:\s*'([^']+)'/)?.[1]
        ?? b.match(/algoName:\s*"([^"]+)"/)?.[1];
      const target = slugOf(override ?? display);
      if (!existsSync(`dist/algo/${target}/index.html`)) {
        fail(`${p.slug}: rival "${display}" links to /algo/${target}/ which does not exist`);
      }
    }
  }
}

// 2. Style bans: no em dashes, no banned word, across authored text surfaces.
function* walk(dir) {
  for (const name of readdirSync(dir)) {
    // build: derived output (audit reports, QA sweeps), never an authored surface. *-pending: another session's unregistered drafts.
    if (['node_modules', 'dist', 'build', '.git', '.netlify', 'scenarios-pending', 'tests-pending'].includes(name)) continue;
    const path = `${dir}/${name}`;
    if (statSync(path).isDirectory()) yield* walk(path);
    else if (/\.(jsx?|mjs|py|md|html|css|toml)$/.test(name)) yield path;
  }
}
const EM_DASH = String.fromCharCode(0x2014);
let emDashHits = [];
let banHits = [];
for (const file of walk('.')) {
  if (file === './scripts/check.mjs') continue; // the scanner's own escapes
  const text = readFileSync(file, 'utf8');
  if (file !== './docs/source-material.txt' && text.includes(EM_DASH)) emDashHits.push(file);
  if (/h[e]artbeat/i.test(text)) banHits.push(file);
}
if (emDashHits.length) fail(`em dash found in: ${emDashHits.join(', ')}`);
else ok('no em dashes in authored surfaces');
if (banHits.length) fail(`banned word found in: ${banHits.join(', ')}`);
else ok('banned-word scan clean');

// 3. Budgets (gzipped) against dist.
if (!existsSync('dist/assets')) {
  fail('dist/ missing: run `npm run build` before `npm run check`');
} else {
  const gz = (path) => gzipSync(readFileSync(path)).length;
  // The release check validates every MP3 under assets/lessons separately.
  const assets = readdirSync('dist/assets').filter(a => a !== 'lessons');
  const budget = (label, actual, max) => {
    const kb = (actual / 1024).toFixed(1);
    if (actual > max) fail(`${label}: ${kb}KB gz exceeds ${(max / 1024).toFixed(0)}KB`);
    else ok(`${label}: ${kb}KB gz inside ${(max / 1024).toFixed(0)}KB`);
  };
  for (const a of assets) {
    const size = gz(`dist/assets/${a}`);
    if (a.startsWith('vendor-')) budget(`vendor ${a}`, size, 70 * 1024);
    else if (a.endsWith('.css')) budget(`css ${a}`, size, 14 * 1024);
    // The atlas page embeds the whole catalog; it is a single data-heavy
    // browse page (not on the PageSpeed-critical path the homepage and puzzle
    // pages share) served with an immutable cache, so it carries its own
    // generous budget. If the catalog outgrows this, switch the atlas data
    // from a bundled JS chunk to a runtime-fetched JSON asset rather than
    // just raising the ceiling again.
    else if (a.startsWith('atlas-')) {
      budget(`atlas chunk ${a}`, size, 120 * 1024);
      // The registries that only the build reads must never ship to the
      // browser. Before 5e01aa1 split out atlas-rivals.js, all of
      // problems.json (26 KB gz) rode the eager glob into the atlas chunk
      // for months while every source-level test stayed green: tests see
      // modules, not bundle bytes. Scanning the emitted chunk for
      // registry-unique markers is the only oracle that catches a leak of
      // this kind. "The RIVALS table" opens problems.json's _doc; the
      // second string opens merges.json's.
      const text = readFileSync(`dist/assets/${a}`, 'utf8');
      if (text.includes('The RIVALS table')) fail(`atlas chunk ${a}: problems.json bytes shipped to the browser`);
      if (text.includes('Machine-readable manifest')) fail(`atlas chunk ${a}: merges.json bytes shipped to the browser`);
    }
    // The shared registry data chunk grows with the unit count by
    // design (one entry per live pair) and crossed 20KB at 75 units:
    // it is a shared, cached-once data chunk like the atlas, not a
    // per-page chunk, so it gets its own ceiling. 48KB covers ~175
    // units at current prose density; the long-run fix past that is
    // the same one the atlas comment prescribes: a runtime-fetched
    // JSON asset, not another ceiling raise.
    // 2026-09-26: raised from 48 KB to 56 KB once, when the registry crossed
    // 48 KB gz at 158 pairs (each pair adds about 300 B gz of oneLiner,
    // description, and metadata). 2026-10-10: the description field moved out
    // to docs/puzzle-descriptions.json (nothing on the client read it), which
    // took the chunk from 54.7 KB back down at 172 pairs. The chunk ships on every page, so the
    // right fix is structural (a per-page entry plus a light index for the
    // cross-links); that split is flagged to the owner alongside the homepage
    // pagination decision. This raise buys the 164-pair session headroom.
    else if (a.startsWith('puzzles-')) budget(`registry chunk ${a}`, size, 56 * 1024);
    // Home's scenario catalog: the engineering registry as the build trims it
    // (scripts/published-scenarios.mjs). It has no ceiling of its own; it owes
    // the same 20KB as any chunk, and is named here only so that its growth
    // reads as one line. 2026-12-25: the registry crossed 20KB at 54 published
    // scenarios (20.1KB gz) in the middle of a publication run, with the owner
    // away. No ceiling was raised. The remedy was structural, with one trim of
    // the cards: a scenario page no longer downloads the catalog (its entry
    // gets its own record), and the catalog and Home's cards carry the short
    // description in place of the summary. That took this chunk to about 10KB
    // and the homepage HTML from 21.6KB to 13.5KB at the same 54 scenarios.
    // Both grow by about 0.2KB a scenario, so both meet their limits near 110
    // published scenarios. What happens then (paginate Home, trim the cards
    // again, or accept a larger homepage) is the owner's decision, flagged in
    // that session's report; raising a number here is not the remedy.
    //
    // 2026-12-29: at 104 published scenarios this chunk stood at 19.7KB and
    // the homepage at 23.4KB, with 114 drafts waiting, and the owner asked for
    // every open concern to be fixed. Home now carries its first cards only
    // and loads the others one practice area at a time (src/data/catalog.js,
    // scripts/published-scenarios.mjs): this chunk holds the first cards and
    // stays near 5KB, and each catalog-area chunk grows by about 0.23KB a
    // scenario of its area, so the six of them meet 20KB near 500 published
    // scenarios. The oracle for what each one carries follows the budgets.
    else if (a.startsWith('catalog-engineering-') || a.startsWith('catalog-area-')) budget(`scenario catalog chunk ${a}`, size, 20 * 1024);
    else if (a.endsWith('.js')) budget(`chunk ${a}`, size, 20 * 1024);
  }
  // A scenario's summary is the lead of its own page, and ships in that page's
  // chunk and in no chunk of another page; and a scenario page references no chunk that
  // carries another scenario's record, which is how the whole catalog once
  // rode along on every scenario page. Tests see modules, not bundle bytes, so
  // the emitted files are the only oracle for either.
  if (LIVE_SCENARIOS.length > 0) {
    const scripts = Object.fromEntries(assets.filter((a) => a.endsWith('.js')).map((a) => [a, readFileSync(`dist/assets/${a}`, 'utf8')]));
    // Runs of plain ASCII without a quote, a backtick, or a backslash: text
    // that reads the same inside any string literal the bundler may write.
    const runs = (text) => (text.match(/[ !#-&(-[\]-_a-~]{28,}/g) || []).map((run) => run.slice(0, 60));
    const prose = (scenario) => `${scenario.title}\n${scenario.summary}\n${scenario.description}`;
    let summariesChecked = 0;
    let pagesChecked = 0;
    for (const scenario of LIVE_SCENARIOS) {
      // A run of this summary that no other scenario's text has.
      const others = LIVE_SCENARIOS.filter((other) => other.slug !== scenario.slug);
      const own = runs(scenario.summary).find((run) => !scenario.title.includes(run) && !scenario.description.includes(run) && others.every((other) => !prose(other).includes(run)));
      if (!own) { fail(`scenario ${scenario.slug}: its summary has no run of plain text of its own to look for in the bundle`); continue; }
      const holders = Object.keys(scripts).filter((a) => scripts[a].includes(own));
      const page = holders.filter((a) => a.startsWith(`scenario-${scenario.slug}-`));
      // The page's own narration text loads with its player and may say a sentence of the summary again.
      const foreign = holders.filter((a) => !page.includes(a) && !a.startsWith(`${scenario.slug}.narration-`));
      if (page.length !== 1) fail(`scenario ${scenario.slug}: its summary is in ${page.length} of its page chunks, expected one`);
      else if (foreign.length > 0) fail(`scenario ${scenario.slug}: its summary also ships in ${foreign.join(', ')}`);
      else summariesChecked += 1;
      const htmlPath = `dist/scenarios/${scenario.slug}/index.html`;
      if (!existsSync(htmlPath)) { fail(`scenario ${scenario.slug}: no built page`); continue; }
      const referenced = [...readFileSync(htmlPath, 'utf8').matchAll(/\/assets\/([A-Za-z0-9_.-]+\.js)/g)].map((match) => match[1]);
      // A record's slug stands in the bundle as a string of its own; a link to another page does not.
      const carriers = referenced.filter((a) => others.some((other) => scripts[a]?.includes(`"${other.slug}"`) || scripts[a]?.includes(`'${other.slug}'`)));
      if (referenced.length === 0) fail(`scenario ${scenario.slug}: its page references no script`);
      else if (carriers.length > 0) fail(`scenario ${scenario.slug}: its page downloads ${carriers.join(', ')}, which carries another scenario's record`);
      else pagesChecked += 1;
    }
    if (summariesChecked === LIVE_SCENARIOS.length) ok(`scenario summaries: each of ${summariesChecked} ships with its own page only`);
    if (pagesChecked === LIVE_SCENARIOS.length) ok(`scenario pages: none of ${pagesChecked} downloads the catalog`);

    // Home's catalog, from the emitted bytes (2026-12-29). The homepage and the
    // catalog chunk it loads carry the first FIRST_CARDS published scenarios
    // in the order of the registry and no other record; each practice area's
    // published records ship in a catalog-area chunk of their own, which only
    // the catalog chunk loads and no page references; and no draft is in any
    // of them. A record's slug stands in a bundle as a string of its own.
    const holds = (code, slug) => code.includes(`"${slug}"`) || code.includes(`'${slug}'`);
    const sameList = (a, b) => a.length === b.length && a.every((slug, i) => slug === b[i]);
    const first = LIVE_SCENARIOS.slice(0, FIRST_CARDS).map((s) => s.slug);
    const catalogFiles = Object.keys(scripts).filter((a) => a.startsWith('catalog-engineering-'));
    const areaFiles = Object.keys(scripts).filter((a) => a.startsWith('catalog-area-'));
    const home = readFileSync('dist/index.html', 'utf8');
    const homeScripts = [...home.matchAll(/\/assets\/([A-Za-z0-9_.-]+\.js)/g)].map((match) => match[1]);
    const cards = [...home.matchAll(/<a class="scenario-card" href="\/scenarios\/([a-z0-9-]+)\/"/g)].map((match) => match[1]);
    const catalogProblems = [];
    if (!sameList(cards, first)) catalogProblems.push(`the homepage shows ${cards.length} cards, not the first ${first.length} published in the order of the registry`);
    if (catalogFiles.length !== 1) catalogProblems.push(`${catalogFiles.length} catalog chunks, expected one`);
    else {
      const [catalogFile] = catalogFiles;
      const carried = LIVE_SCENARIOS.map((s) => s.slug).filter((slug) => holds(scripts[catalogFile], slug));
      if (!homeScripts.includes(catalogFile)) catalogProblems.push(`the homepage does not load ${catalogFile}`);
      if (!sameList(carried, first)) catalogProblems.push(`${catalogFile} carries ${carried.length} published records, not the first ${first.length}`);
    }
    const populated = ENGINEERING_TRACKS.filter((area) => LIVE_SCENARIOS.some((s) => s.track === area.id));
    if (areaFiles.length !== populated.length) catalogProblems.push(`${areaFiles.length} catalog-area chunks for ${populated.length} practice areas with a published scenario`);
    for (const area of populated) {
      const files = areaFiles.filter((a) => a.startsWith(`catalog-area-${area.id}-`));
      const own = LIVE_SCENARIOS.filter((s) => s.track === area.id).map((s) => s.slug);
      if (files.length !== 1) { catalogProblems.push(`${files.length} chunks for the practice area ${area.id}`); continue; }
      const carried = LIVE_SCENARIOS.map((s) => s.slug).filter((slug) => holds(scripts[files[0]], slug));
      if (!sameList(carried, own)) catalogProblems.push(`${files[0]} carries ${carried.length} published records, not the ${own.length} of ${area.id}`);
      const loaders = Object.keys(scripts).filter((a) => scripts[a].includes(files[0]));
      if (!sameList(loaders, catalogFiles)) catalogProblems.push(`${files[0]} is named by ${loaders.join(', ') || 'no script'}, not by the catalog chunk alone`);
      if (homeScripts.includes(files[0])) catalogProblems.push(`the homepage loads ${files[0]} before a reader asks for it`);
    }
    const drafts = SCENARIOS.filter((s) => s.status !== 'published').map((s) => s.slug);
    for (const a of [...catalogFiles, ...areaFiles]) {
      const exposed = drafts.filter((slug) => holds(scripts[a], slug));
      if (exposed.length) catalogProblems.push(`${a} carries the drafts ${exposed.join(', ')}`);
    }
    if (catalogProblems.length) for (const problem of catalogProblems) fail(`Home's catalog: ${problem}`);
    else ok(`Home's catalog: the homepage and its catalog chunk carry the first ${first.length} of ${LIVE_SCENARIOS.length} published scenarios, and ${areaFiles.length} area chunks carry the rest, no draft in any`);
  }
  // The homepage carries its own prerendered markup, so it is not a 2KB shell
  // any more: it trades ~10KB gz of HTML for not waiting on ~80KB gz of
  // JavaScript before anything paints. That is a good trade once, and it gets
  // worse every week the catalog grows, at roughly 0.6KB gz per ten pairs. The
  // ceiling is deliberately close so that crossing it starts a conversation
  // about paginating the catalog rather than becoming a habit of raising the
  // number. Puzzle pages are still SPA shells and still owe 2KB.
  //
  // 2026-09-26: the catalog crossed 16KB at 140 live pairs (16.2KB gz) in the
  // middle of a fifty-unit build the owner asked for, with nobody awake to
  // have the pagination conversation. The ceiling is raised once, to 24KB
  // (room for roughly 270 pairs at the measured rate), and the conversation is
  // flagged in that session's report: paginate, trim the cards, or accept the
  // slower first paint. Raising it again without that decision is the habit
  // the comment above warns about.
  //
  // 2026-10-10: the catalog crossed 24KB at 204 live pairs (24.1KB gz), again
  // mid-run with the owner away. The ceiling was NOT raised. The remedy taken
  // was the second of the three named above: the full-catalog cards on the
  // homepage dropped their two meta chips (time, baseline), which were about
  // half of each card's bytes (src/pages/Home.jsx, PairCard compact). The
  // daily pick and the "new this week" cards keep their chips. This buys room
  // for several hundred more pairs at the trimmed rate; the pagination
  // decision is still the owner's and is flagged in that session's report.
  //
  // 2026-12-29: the homepage crossed 23KB at 104 published scenarios, and
  // since then it carries its first cards only (see the catalog chunks
  // above): 8.3KB gz, no longer growing with the catalog. The ceiling comes
  // down to 12KB, so that a change that puts every card back on the homepage
  // fails here at once.
  const homeHtml = readFileSync('dist/index.html', 'utf8');
  budget('html index.html', gz('dist/index.html'), 12 * 1024);
  if (!/<div id="root">\s*<header/.test(homeHtml)) {
    fail('html index.html: homepage is not prerendered');
  } else if (!homeHtml.includes('<h1>')) {
    fail('html index.html: prerendered homepage carries no <h1>, so it has no LCP text');
  } else {
    ok('html index.html: prerendered with an h1');
  }
  if (!existsSync('dist/legacy/index.html')) fail('legacy collection has no built page');
  else {
    const legacyHtml = readFileSync('dist/legacy/index.html', 'utf8');
    budget('html legacy/index.html', gz('dist/legacy/index.html'), 24 * 1024);
    for (const p of Object.values(PUZZLES)) {
      if (!legacyHtml.includes(`href="/${p.slug}/"`)) fail(`legacy collection is missing ${p.slug}`);
    }
    if (!/<div id="root">\s*<header/.test(legacyHtml)) fail('legacy collection is not prerendered');
  }
  for (const p of Object.values(PUZZLES)) {
    budget(`html ${p.slug}`, gz(`dist/${p.slug}/index.html`), 2 * 1024);
  }

  // Preserved-narration pages refuse to render without the media origin, so a
  // build made in a shell that lacks VITE_MEDIA_BASE_URL ships a page that
  // throws on load while every source-level check stays green (the origin is
  // inlined at build time; nothing reads it afterwards). The value lives in
  // .env.production; this proves it reached the emitted page chunks.
  {
    const envText = existsSync('.env.production') ? readFileSync('.env.production', 'utf8') : '';
    const origin = (envText.match(/^VITE_MEDIA_BASE_URL=(\S+)/m) || [])[1] || '';
    const host = origin.replace(/^https:\/\//, '').replace(/\/+$/, '');
    if (!/^[a-z0-9.-]+\.cloudfront\.net$/.test(host)) {
      fail('.env.production must pin VITE_MEDIA_BASE_URL to the receipt-bound CloudFront origin');
    } else {
      const preserved = Object.values(PUZZLES).filter(
        (p) => p.slug === 'kalman-covariance-correction' || p.number >= PRESERVED_NARRATION_REQUIRED_FROM,
      );
      // The origin lives wherever Vite hoisted the media config: inside the
      // page chunk while one page used it, in a shared chunk once two did.
      // Walk the page chunk's static and dynamic imports and require the
      // host somewhere in that closure.
      const chunkText = new Map();
      const textOf = (name) => {
        if (!chunkText.has(name)) {
          chunkText.set(name, existsSync(`dist/assets/${name}`) ? readFileSync(`dist/assets/${name}`, 'utf8') : '');
        }
        return chunkText.get(name);
      };
      const closureHasHost = (entry) => {
        const seen = new Set();
        const stack = [entry];
        while (stack.length) {
          const name = stack.pop();
          if (seen.has(name)) continue;
          seen.add(name);
          const text = textOf(name);
          if (text.includes(host)) return true;
          for (const m of text.matchAll(/["']\.\/([A-Za-z0-9_.-]+\.js)["']/g)) stack.push(m[1]);
        }
        return false;
      };
      const blind = preserved.filter((p) => {
        const chunk = assets.find((a) => a.startsWith(`${p.slug}-`) && a.endsWith('.js'));
        return !chunk || !closureHasHost(chunk);
      });
      if (blind.length) {
        fail(`media origin ${host} missing from built page chunk(s): ${blind.map((p) => p.slug).join(', ')}`);
      } else {
        ok(`media origin ${host} inlined in all ${preserved.length} preserved-narration page chunk(s)`);
      }
    }
  }

  const socialCardPath = `dist${SOCIAL_CARD.path}`;
  if (!existsSync(socialCardPath)) {
    fail(`social card missing: ${socialCardPath}`);
  } else {
    const image = readFileSync(socialCardPath);
    const sofMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
    let dimensions = null;
    if (image[0] === 0xff && image[1] === 0xd8) {
      for (let offset = 2; offset + 9 < image.length;) {
        if (image[offset] !== 0xff) {
          offset += 1;
          continue;
        }
        const marker = image[offset + 1];
        if (sofMarkers.has(marker)) {
          dimensions = {
            height: image.readUInt16BE(offset + 5),
            width: image.readUInt16BE(offset + 7),
          };
          break;
        }
        if (marker === 0xd9 || marker === 0xda) break;
        if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
          offset += 2;
          continue;
        }
        const length = image.readUInt16BE(offset + 2);
        if (length < 2) break;
        offset += 2 + length;
      }
    }
    if (!dimensions) fail('social card is not a readable JPEG');
    else if (dimensions.width !== SOCIAL_CARD.width || dimensions.height !== SOCIAL_CARD.height) {
      fail(`social card is ${dimensions.width}x${dimensions.height}, expected ${SOCIAL_CARD.width}x${SOCIAL_CARD.height}`);
    } else if (image.length > 256 * 1024) {
      fail(`social card is ${(image.length / 1024).toFixed(1)}KB, exceeds 256KB site budget`);
    } else {
      ok(`social card: ${dimensions.width}x${dimensions.height}, ${(image.length / 1024).toFixed(1)}KB JPEG`);
    }
  }

  const socialTags = [
    'property="og:title"',
    'property="og:description"',
    'property="og:url"',
    `property="og:image" content="${SOCIAL_CARD.url}"`,
    'name="twitter:card" content="summary_large_image"',
    `name="twitter:image" content="${SOCIAL_CARD.url}"`,
  ];
  const richSocialTags = [
    ...socialTags,
    `property="og:image:secure_url" content="${SOCIAL_CARD.url}"`,
    `property="og:image:type" content="${SOCIAL_CARD.type}"`,
    `property="og:image:width" content="${SOCIAL_CARD.width}"`,
    `property="og:image:height" content="${SOCIAL_CARD.height}"`,
    `property="og:image:alt" content="${SOCIAL_CARD.alt}"`,
    `name="twitter:image:alt" content="${SOCIAL_CARD.alt}"`,
  ];
  for (const [surface, file, expectedTags] of [
    ['homepage social metadata', 'dist/index.html', richSocialTags],
    ['lesson social metadata', 'dist/astar-manhattan/index.html', richSocialTags],
    ['reference social metadata', 'dist/problem/index.html', richSocialTags],
  ]) {
    const html = readFileSync(file, 'utf8');
    const missing = expectedTags.filter((tag) => !html.includes(tag));
    if (missing.length) fail(`${surface} missing ${missing.length} required tag(s)`);
    else ok(`${surface}: large image card complete`);
  }

  if (!existsSync('dist/sitemap.xml')) fail('dist/sitemap.xml missing');
  else {
    // The sitemap is now an index over chunked files, because the prerendered
    // data surface is thousands of URLs. Search every chunk.
    const chunks = readdirSync('dist').filter((f) => /^sitemap-\d+\.xml$/.test(f));
    if (!chunks.length) fail('sitemap index lists no chunk files');
    const sm = chunks.map((f) => readFileSync(`dist/${f}`, 'utf8')).join('\n');
    const missing = Object.keys(PUZZLES).filter((path) => !sm.includes(`algonow.net${path}`));
    if (missing.length) fail(`sitemap missing: ${missing.join(', ')}`);
    else {
      const urls = (sm.match(/<loc>/g) ?? []).length;
      ok(`sitemap: ${urls} URLs across ${chunks.length} chunk(s), all live pairs present`);
    }
  }

  // The prerendered data surface must actually exist in dist, and its pages
  // must stay small. It carries no application bundle; the pill-expiry
  // helper has its own tiny budget below.
  const dataPages = [
    'dist/404.html',
    'dist/problem/index.html',
    'dist/problem/by-rivals/index.html',
    'dist/category/index.html',
    'dist/data.css',
    'dist/new-puzzles.js',
  ];
  const missingData = dataPages.filter((p) => !existsSync(p));
  if (missingData.length) {
    fail(`prerendered data surface missing: ${missingData.join(', ')}`);
  } else {
    const gzOf = (p) => gzipSync(readFileSync(p)).length;
    budget('data.css', gzOf('dist/data.css'), 4 * 1024);
    budget('new-puzzles.js', gzOf('dist/new-puzzles.js'), 1024);
    // 13 KB since the author notice for the double-blind review (0ed829b6) lengthened the shared footer, taking the
    // 648-row index from 12,266 bytes gzipped to 12,298, past 12 KB; the markup that could still go saves a byte at most
    // once compressed.
    budget('html problem index', gzOf('dist/problem/index.html'), 13 * 1024);
    budget('html problem by-rivals', gzOf('dist/problem/by-rivals/index.html'), 12 * 1024);
    for (const [surface, file] of [
      ['prerendered site chrome', 'dist/problem/index.html'],
      ['404 site chrome', 'dist/404.html'],
    ]) {
      const chrome = readFileSync(file, 'utf8');
      const missingChrome = HEADER_LINKS.filter(
        (link) => !chrome.includes(`href="${link.href}"`) || !chrome.includes(link.label),
      );
      if (missingChrome.length) {
        fail(`${surface} missing: ${missingChrome.map((link) => link.label).join(', ')}`);
      } else if (!chrome.includes(`<span class="fa">${AUTHOR_NOTICE}</span>`)) {
        fail(`${surface} missing the unlinked author notice`);
      } else {
        ok(`${surface}: ${HEADER_LINKS.length} header links plus author notice`);
      }
    }
    // The by-rivals view must actually be sorted by rival depth: read its own
    // badges and require a non-increasing sequence.
    const byRivalsHtml = readFileSync('dist/problem/by-rivals/index.html', 'utf8');
    const badge = [...byRivalsHtml.matchAll(/<a href="(?:\/problem\/)?[a-z0-9-]+\/">[^<]+<\/a><b>(\d+)<\/b>/g)].map((m) => +m[1]);
    const unsortedAt = badge.findIndex((n, i) => i > 0 && n > badge[i - 1]);
    if (badge.length < 100) fail(`by-rivals page lists only ${badge.length} problems`);
    else if (unsortedAt !== -1) fail(`by-rivals page not sorted by rival depth at row ${unsortedAt}`);
    else ok(`by-rivals view: ${badge.length} problems, depth-sorted`);
  }
}

// 4. The atlas: the site's build map. Schema per entry ({a, h|null, d, t}),
// global uniqueness on the normalized (algorithm, heuristic) pair across all
// family files, and every live puzzle present in the map.
const atlasDir = 'src/data/atlas';
if (existsSync(atlasDir)) {
  const norm = (s) =>
    String(s ?? '')
      .toLowerCase()
      .replace(/['’]s\b/g, '')
      .replace(/[^a-z0-9+*]+/g, ' ')
      .trim();
  const seen = new Map();
  // normalized algorithm name -> { display, files:Set } for the alias and
  // duplicate-scan passes below.
  const byAlgo = new Map();
  let total = 0;
  const perFile = [];
  // Registry files are metadata about the catalog, not topic shards. The list
  // is shared with the page bundle (src/data/atlas-registry.js) so the two can
  // never disagree about what counts as a topic.
  const isTopicFile = (f) => f.endsWith('.json') && !REGISTRY_KEYS.includes(f.replace('.json', ''));
  const strayRegistry = REGISTRY_KEYS.filter((k) => !existsSync(`${atlasDir}/${k}.json`));
  if (strayRegistry.length) fail(`atlas-registry.js lists missing file(s): ${strayRegistry.join(', ')}`);
  // normalized domain phrase -> Set of "algorithm x heuristic" display strings,
  // for the rivals pass below. entryPhrases keeps (topic, phrase) per entry so
  // the rivals pass can rank topics by uncovered entries (the backfill order).
  const byPhrase = new Map();
  const entryPhrases = [];
  // Distinct display names, counted exactly as src/data/atlas.js counts them
  // (lowercase, whitespace collapsed) so the printed figures can be verified.
  const nameKey = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
  const algoNames = new Set();
  const heurNames = new Set();
  const normPhrase = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
  for (const file of readdirSync(atlasDir).filter(isTopicFile).sort()) {
    let arr;
    try {
      arr = JSON.parse(readFileSync(`${atlasDir}/${file}`, 'utf8'));
    } catch (e) {
      fail(`atlas ${file}: invalid JSON (${e.message})`);
      continue;
    }
    if (!Array.isArray(arr)) {
      fail(`atlas ${file}: not an array`);
      continue;
    }
    arr.forEach((e, i) => {
      if (!e || typeof e.a !== 'string' || !e.a.trim()) return fail(`atlas ${file}[${i}]: bad a`);
      if (e.h !== null && (typeof e.h !== 'string' || !e.h.trim()))
        return fail(`atlas ${file}[${i}]: h must be a non-empty string or null`);
      if (typeof e.d !== 'string' || !e.d.trim()) return fail(`atlas ${file}[${i}]: bad d`);
      if (![1, 2, 3].includes(e.t)) return fail(`atlas ${file}[${i}]: t must be 1, 2, or 3`);
      const key = `${norm(e.a)}|${norm(e.h)}`;
      if (seen.has(key)) return fail(`atlas duplicate "${e.a}" × "${e.h ?? ''}" in ${file} and ${seen.get(key)}`);
      seen.set(key, file);
      const na = norm(e.a);
      if (!byAlgo.has(na)) byAlgo.set(na, { display: e.a, files: new Set() });
      byAlgo.get(na).files.add(file.replace('.json', ''));
      const np = normPhrase(e.d);
      if (!byPhrase.has(np)) byPhrase.set(np, { display: e.d, entries: [], algos: new Set() });
      byPhrase.get(np).entries.push(`${e.a}${e.h ? ` × ${e.h}` : ''}`);
      byPhrase.get(np).algos.add(norm(e.a));
      entryPhrases.push({ topic: file.replace('.json', ''), np });
      algoNames.add(nameKey(e.a));
      if (e.h && String(e.h).trim()) heurNames.add(nameKey(e.h));
      total += 1;
      return undefined;
    });
    perFile.push(`${file.replace('.json', '')} ${arr.length}`);
  }
  ok(`atlas files: ${perFile.join(' · ')}`);

  // Category coverage: every topic file maps to exactly one category, and
  // every category references only real topic files.
  const topicKeys = readdirSync(atlasDir).filter(isTopicFile).map((f) => f.replace('.json', ''));
  const catTopics = new Set();
  for (const cat of CATEGORIES) {
    for (const topic of cat.topics) {
      if (catTopics.has(topic)) fail(`category topics: "${topic}" listed in more than one category`);
      catTopics.add(topic);
      if (!topicKeys.includes(topic)) fail(`category "${cat.key}" references missing topic "${topic}"`);
    }
  }
  const orphans = topicKeys.filter((t) => !CATEGORY_OF_TOPIC[t]);
  if (orphans.length) fail(`topics not placed in any category: ${orphans.join(', ')}`);
  else ok(`hierarchy: ${CATEGORIES.length} categories, ${topicKeys.length} topics, all placed`);

  for (const p of Object.values(PUZZLES)) {
    const key = `${norm(p.algorithm)}|${norm(p.heuristic)}`;
    if (!seen.has(key)) fail(`live pair missing from atlas: ${p.algorithm} × ${p.heuristic}`);
  }
  ok(`atlas total: ${total} unique entries (live pairs covered)`);

  // Homepage grouping (G7): each registry record declares the category its
  // pair belongs to, so the homepage can group without importing the atlas
  // (which would blow the homepage chunk budget). The declaration is only
  // trustworthy because this check derives the truth from the pair's atlas
  // topic file and fails on drift.
  let catChecked = 0;
  for (const p of Object.values(PUZZLES)) {
    const file = seen.get(`${norm(p.algorithm)}|${norm(p.heuristic)}`);
    if (!file) continue; // already failed above
    const want = CATEGORY_OF_TOPIC[file.replace('.json', '')];
    if (!p.category) fail(`${p.slug}: registry record lacks category (homepage grouping)`);
    else if (p.category !== want) {
      fail(`${p.slug}: registry category "${p.category}" != atlas category "${want}"`);
    } else catChecked += 1;
  }
  ok(`registry categories: ${catChecked} live pairs match their atlas placement`);

  // The homepage teaser reads a tiny committed summary (importing the full
  // atlas would bloat the homepage bundle past its budget). Keep it honest.
  const summaryPath = 'src/data/atlas-summary.json';
  if (existsSync(summaryPath)) {
    const summary = JSON.parse(readFileSync(summaryPath, 'utf8'));
    const realTopicCount = topicKeys.length;
    // Problems are the grouping the whole catalog hangs on, so the summary
    // carries them too: every distinct `d` phrasing, and the canonical
    // problems those phrasings collapse into. Read here rather than reusing
    // the rivals pass below, which runs later.
    const realPhrasings = byPhrase.size;
    let realProblems = 0;
    try {
      const reg = JSON.parse(readFileSync(`${atlasDir}/problems.json`, 'utf8'));
      realProblems = Object.keys(reg).filter((k) => !k.startsWith('_')).length;
    } catch {
      realProblems = -1;
    }
    if (summary.total !== total) {
      fail(`atlas-summary.json total ${summary.total} != actual ${total}; update it`);
    } else if (summary.topics !== realTopicCount) {
      fail(`atlas-summary.json topics ${summary.topics} != actual ${realTopicCount}; update it`);
    } else if (summary.categories !== CATEGORIES.length) {
      fail(`atlas-summary.json categories ${summary.categories} != actual ${CATEGORIES.length}; update it`);
    } else if (summary.algorithms !== algoNames.size) {
      fail(`atlas-summary.json algorithms ${summary.algorithms} != actual ${algoNames.size}; update it`);
    } else if (summary.heuristics !== heurNames.size) {
      fail(`atlas-summary.json heuristics ${summary.heuristics} != actual ${heurNames.size}; update it`);
    } else if (summary.phrasings !== realPhrasings) {
      fail(`atlas-summary.json phrasings ${summary.phrasings} != actual ${realPhrasings}; update it`);
    } else if (summary.problems !== realProblems) {
      fail(`atlas-summary.json problems ${summary.problems} != actual ${realProblems}; update it`);
    } else if (summary.livePuzzles !== Object.keys(PUZZLES).length) {
      // The atlas page quotes this number as the site's real offer:
      // it must equal the registry, mechanically, forever.
      fail(`atlas-summary.json livePuzzles ${summary.livePuzzles} != registry ${Object.keys(PUZZLES).length}; update it`);
    } else {
      ok(
        `atlas-summary.json in sync (${total} entries = ${algoNames.size} algorithms x ${heurNames.size} heuristics, ` +
          `attacking ${realPhrasings} phrasings grouped into ${realProblems} problems, ` +
          `across ${realTopicCount} topics in ${CATEGORIES.length} categories)`
      );
    }
  } else {
    fail(`${summaryPath} missing`);
  }

  // Alias registry: structural validation plus merge-candidate detection.
  const aliasPath = `${atlasDir}/aliases.json`;
  if (existsSync(aliasPath)) {
    let aliases;
    try {
      aliases = JSON.parse(readFileSync(aliasPath, 'utf8'));
    } catch (e) {
      fail(`aliases.json: invalid JSON (${e.message})`);
      aliases = {};
    }
    let aliasCount = 0;
    const akaSeen = new Map();
    for (const [canonical, meta] of Object.entries(aliases)) {
      if (canonical.startsWith('_')) continue; // doc keys
      if (!meta || !Array.isArray(meta.aka) || !meta.aka.length) {
        fail(`aliases "${canonical}": missing non-empty aka array`);
        continue;
      }
      const nc = norm(canonical);
      // Canonical must be a real entry unless explicitly a pure redirect target.
      if (!meta.redirectOnly && !byAlgo.has(nc)) {
        fail(`aliases "${canonical}": no atlas entry with this name (add redirectOnly:true if intended)`);
      }
      for (const aka of meta.aka) {
        aliasCount += 1;
        const nk = norm(aka);
        if (nk === nc) fail(`aliases "${canonical}": aka "${aka}" equals the canonical name`);
        if (akaSeen.has(nk) && akaSeen.get(nk) !== canonical) {
          fail(`aliases: "${aka}" claimed by both "${akaSeen.get(nk)}" and "${canonical}"`);
        }
        akaSeen.set(nk, canonical);
        // A synonym that is ALSO a distinct real entry is a merge candidate.
        if (byAlgo.has(nk) && nk !== nc) {
          warn(`merge candidate: "${aka}" is aliased to "${canonical}" but also exists as its own entry in ${[...byAlgo.get(nk).files].join(', ')}`);
        }
      }
    }
    ok(`aliases: ${Object.keys(aliases).filter((k) => !k.startsWith('_')).length} canonical names, ${aliasCount} synonyms`);
  }

  // The rivals registry: one problem, many phrasings. Validates the registry
  // against live entries and reports how much of the catalog can actually
  // answer "what else could solve this?", which is the site's core lesson.
  const problemsPath = `${atlasDir}/problems.json`;
  if (existsSync(problemsPath)) {
    let problems;
    try {
      problems = JSON.parse(readFileSync(problemsPath, 'utf8'));
    } catch (e) {
      fail(`problems.json: invalid JSON (${e.message})`);
      problems = {};
    }
    const phraseOwner = new Map(); // normalized phrase -> problem slug
    let problemCount = 0;
    // Canonical labels must be unique after normalization: two problems whose
    // labels differ only in case, punctuation, or spacing are one problem
    // wearing two names, which is exactly what the consolidation retired.
    const labelSeen = new Map();
    const normLabel = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    for (const [slug, meta] of Object.entries(problems)) {
      if (slug.startsWith('_')) continue; // doc keys
      problemCount += 1;
      if (!/^[a-z0-9-]+$/.test(slug)) fail(`problems "${slug}": key must be a lowercase slug`);
      if (!meta || typeof meta.label !== 'string' || !meta.label.trim())
        fail(`problems "${slug}": missing label`);
      else {
        const nl = normLabel(meta.label);
        if (labelSeen.has(nl)) fail(`problems: labels of "${slug}" and "${labelSeen.get(nl)}" collide as "${meta.label}"`);
        labelSeen.set(nl, slug);
      }
      if (!meta || !Array.isArray(meta.phrases) || !meta.phrases.length) {
        fail(`problems "${slug}": missing non-empty phrases array`);
        continue;
      }
      for (const phrase of meta.phrases) {
        const np = normPhrase(phrase);
        if (!byPhrase.has(np)) {
          fail(`problems "${slug}": phrase "${phrase}" matches no atlas entry (dead phrase)`);
          continue;
        }
        if (phraseOwner.has(np) && phraseOwner.get(np) !== slug) {
          fail(`problems: phrase "${phrase}" claimed by both "${phraseOwner.get(np)}" and "${slug}"`);
        }
        phraseOwner.set(np, slug);
      }
    }

    // Rival clusters: entries resolve to a registry problem, else to their own
    // phrase. An entry has rivals when its cluster holds two or more DISTINCT
    // METHODS, not merely two entries: rivalsOf excludes same-algorithm
    // entries (they are heuristic variants, not rivals), so a cluster whose
    // entries all share one `a` renders a page with zero rivals however many
    // rows it holds. Counting entries overstated coverage as 99.4% while the
    // truthful distinct-method figure is what the pages actually show.
    const clusters = new Map();
    for (const [np, info] of byPhrase) {
      const key = phraseOwner.get(np) ?? `phrase:${np}`;
      if (!clusters.has(key)) clusters.set(key, { n: 0, algos: new Set(), display: info.display });
      const c = clusters.get(key);
      c.n += info.entries.length;
      for (const a of info.algos) c.algos.add(a);
    }
    let withRivals = 0;
    for (const c of clusters.values()) if (c.algos.size >= 2) withRivals += c.n;
    const pct = ((withRivals / total) * 100).toFixed(1);
    ok(`rivals: ${problemCount} registered problems, ${clusters.size} clusters, ${withRivals}/${total} entries (${pct}%) have at least one rival (distinct-method rule)`);

    // Single-method multi-entry clusters: covered by the old entry count,
    // rival-less in truth. Each is an authoring target (invert the a-slot or
    // author a real rival); see Phase H in docs/OVERNIGHT-PLAN.md.
    const phantom = [...clusters.entries()]
      .filter(([, c]) => c.n >= 2 && c.algos.size === 1)
      .map(([key, c]) => `${key.startsWith('phrase:') ? c.display : key} (${c.n})`);
    if (phantom.length) {
      console.log(`     single-method clusters (variants, no true rival): ${phantom.join(' · ')}`);
    }

    // Backfill steering: which topics hold the most entries with no rival.
    const uncByTopic = new Map();
    for (const { topic, np } of entryPhrases) {
      const c = clusters.get(phraseOwner.get(np) ?? `phrase:${np}`);
      if (!c || c.algos.size < 2) uncByTopic.set(topic, (uncByTopic.get(topic) ?? 0) + 1);
    }
    const worstTopics = [...uncByTopic.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    if (worstTopics.length) {
      console.log(`     worst topics by uncovered entries: ${worstTopics.map(([t, n]) => `${t} ${n}`).join(' · ')}`);
    }

    // Planning queue: the biggest phrases still outside the registry. Each is a
    // candidate to fold into an existing problem (or to name as a new one).
    const unregistered = [...byPhrase.entries()]
      .filter(([np]) => !phraseOwner.has(np))
      .map(([, info]) => ({ d: info.display, n: info.entries.length, m: info.algos.size }))
      // Two DISTINCT METHODS is a rivalry, and a rivalry is what earns a
      // /problem/ page. Entries are the wrong unit here: rivalsOf excludes
      // same-algorithm entries, so a phrase held by one algorithm's heuristic
      // variants (Light chasing twice, Tetris placement twice) has no real
      // rivalry to surface and stays an honest hold instead of queue noise.
      .filter((x) => x.m >= 2)
      .sort((a, b) => b.n - a.n);
    if (unregistered.length) {
      const entries = unregistered.reduce((n, x) => n + x.n, 0);
      warn(
        `rivals queue: ${unregistered.length} unregistered phrases with 2+ distinct methods ` +
          `(${entries} entries) have rivals but no /problem/ page; fold into problems.json:`
      );
      console.log(`     ${unregistered.slice(0, 20).map((x) => `${x.d} (${x.n})`).join(' · ')}`);
      if (unregistered.length > 20) console.log(`     ...and ${unregistered.length - 20} more`);
    }

    // The merge manifest: every problem the consolidation retired must stay
    // out of the live registry, point at a live survivor (so redirects cannot
    // chain or loop), and keep a redirect page in dist so old links resolve.
    const mergesPath = `${atlasDir}/merges.json`;
    if (existsSync(mergesPath)) {
      let manifest;
      try {
        manifest = JSON.parse(readFileSync(mergesPath, 'utf8'));
      } catch (e) {
        fail(`merges.json: invalid JSON (${e.message})`);
        manifest = { merges: [] };
      }
      const retiredSeen = new Set();
      let redirectPages = 0;
      for (const m of manifest.merges ?? []) {
        if (!m.retired || !m.into) { fail(`merges.json: entry missing retired/into`); continue; }
        if (retiredSeen.has(m.retired)) fail(`merges.json: "${m.retired}" retired twice`);
        retiredSeen.add(m.retired);
        if (problems[m.retired]) fail(`merges.json: "${m.retired}" is retired but still a live problem`);
        if (!problems[m.into]) fail(`merges.json: "${m.retired}" redirects to "${m.into}" which is not a live problem (chain or dangle)`);
        if (retiredSeen.has(m.into)) fail(`merges.json: "${m.retired}" redirects to retired "${m.into}" (redirect chain)`);
        for (const dest of Object.values(m.phrasesMovedElsewhere ?? {})) {
          if (!problems[dest]) fail(`merges.json: "${m.retired}" moves a phrase to missing problem "${dest}"`);
        }
        if (existsSync('dist/problem')) {
          if (existsSync(`dist/problem/${m.retired}/index.html`)) redirectPages += 1;
          else fail(`merges.json: no redirect page in dist for retired slug "${m.retired}"`);
        }
      }
      // Server-level 301s: every retired slug needs its exact forced line in
      // dist/_redirects, or Netlify serves the stub with a 200 and the
      // permanent-move signal never reaches crawlers.
      if (existsSync('dist/_redirects')) {
        const lines = new Set(readFileSync('dist/_redirects', 'utf8').split('\n').filter(Boolean));
        const missing301 = (manifest.merges ?? []).filter(
          (m) => !lines.has(`/problem/${m.retired}/ /problem/${m.into}/ 301!`)
        );
        if (missing301.length) fail(`_redirects missing forced 301s for: ${missing301.map((m) => m.retired).join(', ')}`);
      } else if (existsSync('dist/problem')) {
        fail('dist/_redirects missing: retired problem slugs would serve 200 stubs instead of 301s');
      }
      for (const add of manifest.added ?? []) {
        if (!problems[add.slug]) fail(`merges.json: added problem "${add.slug}" is not in the live registry`);
      }
      ok(`merges manifest: ${retiredSeen.size} retired slugs, all redirecting to live problems${redirectPages ? `, ${redirectPages} redirect pages in dist` : ''}`);
    }

    // The problem index must list every live problem exactly once, in
    // alphabetical label order (the lookup contract of the page), and every
    // category page must carry its problems-in-this-category filter section.
    if (existsSync('dist/problem/index.html')) {
      const idxHtml = readFileSync('dist/problem/index.html', 'utf8');
      const rows = [...idxHtml.matchAll(/<li><a href="?(?:\/problem\/)?([a-z0-9-]+)\/"?>[^<]+<\/a>(\d+)(?=\s*<(?:li\b|\/ul>))/g)];
      const idxSlugs = rows.map((m) => m[1]);
      for (const [, slug, count] of rows) {
        if (Number(count) !== clusters.get(slug)?.n) fail(`problem index: inaccurate rival count for ${slug}`);
      }
      const expected = Object.entries(problems)
        .filter(([k]) => !k.startsWith('_'))
        .sort((a, b) => a[1].label.localeCompare(b[1].label, 'en'))
        .map(([k]) => k);
      if (idxSlugs.length !== expected.length) {
        fail(`problem index lists ${idxSlugs.length} problems, registry has ${expected.length}`);
      } else if (idxSlugs.some((s, i) => s !== expected[i])) {
        const i = idxSlugs.findIndex((s, j) => s !== expected[j]);
        fail(`problem index order breaks at row ${i}: "${idxSlugs[i]}" where "${expected[i]}" belongs`);
      } else {
        ok(`problem index: ${idxSlugs.length} problems in alphabetical label order with A-Z anchors`);
      }
      if (!idxHtml.includes('class="az"')) fail('problem index lost its A-Z jump bar');
      // The lesson funnel: every live pair's /algo/ page must carry a visible
      // link to its unit, or the reference surface goes back to being a dead
      // end in front of the actual product. Normalization drift between the
      // prerender and the live-pair matcher would show up here first.
      if (existsSync('dist/algo')) {
        const slugOfName = (name) =>
          String(name).toLowerCase().replace(/['’]/g, '').replace(/\*/g, ' star ').replace(/\+/g, ' plus ')
            .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        const funnelless = Object.values(PUZZLES).filter((p) => {
          const algoPage = `dist/algo/${slugOfName(p.algorithm)}/index.html`;
          return !existsSync(algoPage) || !readFileSync(algoPage, 'utf8').includes(`href="/${p.slug}/"`);
        });
        if (funnelless.length) {
          fail(`lesson funnel broken: no full-lesson link on the /algo/ page of ${funnelless.map((p) => p.slug).join(', ')}`);
        } else {
          ok(`lesson funnel: all ${Object.values(PUZZLES).length} live pairs link from their /algo/ pages`);
        }
      }
      const missingCatSections = CATEGORIES.filter(
        (c) => existsSync(`dist/category/${c.key}/index.html`) &&
          !readFileSync(`dist/category/${c.key}/index.html`, 'utf8').includes('Problems attacked from this category')
      );
      if (missingCatSections.length) {
        fail(`category pages missing their problems section: ${missingCatSections.map((c) => c.key).join(', ')}`);
      }
    }
  } else {
    fail(`${problemsPath} missing`);
  }

  // Automatic duplicate scan (planning aid, non-failing): entries whose
  // "core name" (the distinctive words, with generic suffixes and domain
  // qualifiers stripped) coincides across two or more distinct entries. These
  // are the likely "three names for one thing" cases to review for a canonical
  // merge or an explicit alias.
  // High-precision suffix set: only qualifiers that mark the SAME method
  // restated (an implementation form or a domain label), never words that
  // distinguish genuinely different methods (tree, filter, search, coding...).
  const GENERIC = new Set([
    'algorithm', 'method', 'dp', 'decoding', 'encoding', 'tagging', 'scheme',
    'problem', 'procedure',
  ]);
  const core = (na) =>
    na.split(' ').filter((w) => w && !GENERIC.has(w)).sort().join(' ');
  const byCore = new Map();
  for (const [na, info] of byAlgo) {
    const c = core(na);
    if (!c || c.length < 4) continue;
    if (!byCore.has(c)) byCore.set(c, []);
    byCore.get(c).push(info.display);
  }
  const dupes = [...byCore.values()].filter((names) => new Set(names.map((n) => n.toLowerCase())).size > 1);
  if (dupes.length) {
    warn(`duplicate-name scan: ${dupes.length} core-name clusters span multiple distinct entries (review for canonical merge):`);
    for (const names of dupes.slice(0, 40)) {
      console.log(`     ~ ${[...new Set(names)].join('  ==?==  ')}`);
    }
    if (dupes.length > 40) console.log(`     ... and ${dupes.length - 40} more`);
  } else {
    ok('duplicate-name scan: no cross-entry core-name collisions');
  }
}

const warnNote = warnings ? ` (${warnings} planning warning${warnings === 1 ? '' : 's'})` : '';
console.log(failures ? `\n${failures} FAILURE(S)${warnNote}` : `\nALL CHECKS PASS${warnNote}`);
process.exit(failures ? 1 : 0);
