// The legacy reference surface: preserve the atlas as navigable pages.
//
// Why a separate prerender step rather than Vite entries: 3,500 Rollup inputs
// would be unbuildable, and these pages need no JavaScript to read.
// They are read-only views of committed data, so they ship as static HTML
// with one shared stylesheet and no application bundle.
//
// Run after `vite build`. Emits into dist/.
import { readdirSync, readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { CATEGORIES, CATEGORY_OF_TOPIC } from '../src/data/atlas-categories.js';
import { REGISTRY_KEYS } from '../src/data/atlas-registry.js';
import { LIVE_SCENARIOS } from '../src/data/engineering.js';
import {
  PUZZLES,
  SITE_HOST,
  SITE_NAME,
  SOCIAL_CARD,
} from '../src/data/puzzles.js';
import { CONNECTED_SITES, CREATOR_LINK, HEADER_LINKS } from '../src/data/site-chrome.js';

const ATLAS = 'src/data/atlas';
const OUT = 'dist';
// The shared registry list, not a local copy: a registry file that this set
// misses would be prerendered as a topic of entries.
const REGISTRIES = new Set(REGISTRY_KEYS);

// ---------------------------------------------------------------- utilities

// Star and plus are load-bearing in algorithm names, not decoration: RRT and
// RRT*, B-tree and B+ tree, CFR and CFR+, HyperLogLog and HyperLogLog++ are
// different algorithms. Stripping the symbol collapses them onto one URL and
// silently overwrites one page with another, which is exactly what the first
// version of this script did. Encode them instead.
export function slugify(name) {
  return String(name)
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/\*/g, ' star ')
    .replace(/\+/g, ' plus ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const normPhrase = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

function dataNav() {
  const stable = HEADER_LINKS.map(
    (link) => `<a class="n${link.tone[0]}" href="${link.href}">${esc(link.label)}</a>`,
  ).join('');
  return `<nav class="dn" aria-label="Site">${stable}</nav>`;
}

// The same pair normalizer the atlas page and the live-pair check use, so a
// live lesson is recognized under possessive and punctuation variation.
const normPair = (s) =>
  String(s ?? '').toLowerCase().replace(/['’]s\b/g, '').replace(/[^a-z0-9+*]+/g, ' ').trim();

// Normalized (algorithm, heuristic) -> the preserved legacy lesson. Existing
// lessons keep their original URLs and links from the reference index.
const LIVE_LESSON = new Map(
  Object.values(PUZZLES).map((p) => [
    `${normPair(p.algorithm)}|${normPair(p.heuristic)}`,
    { path: `/${p.slug}/`, title: `${p.algorithm} × ${p.heuristic}` },
  ]),
);
const lessonOf = (a, h) => LIVE_LESSON.get(`${normPair(a)}|${normPair(h)}`);

function write(relPath, html) {
  const dir = `${OUT}/${relPath}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/index.html`, html);
}

// ---------------------------------------------------------------- load data

function loadAtlas() {
  const topics = [];
  const byAlgo = new Map();
  const byPhrase = new Map();
  for (const file of readdirSync(ATLAS).filter((f) => f.endsWith('.json')).sort()) {
    const key = file.replace('.json', '');
    if (REGISTRIES.has(key)) continue;
    const entries = JSON.parse(readFileSync(`${ATLAS}/${file}`, 'utf8'));
    topics.push({ key, entries });
    for (const e of entries) {
      const ak = e.a.toLowerCase();
      if (!byAlgo.has(ak)) byAlgo.set(ak, { display: e.a, pairs: [] });
      byAlgo.get(ak).pairs.push({ ...e, topic: key });
      const pk = normPhrase(e.d);
      if (!byPhrase.has(pk)) byPhrase.set(pk, { display: e.d, entries: [] });
      byPhrase.get(pk).entries.push({ ...e, topic: key });
    }
  }
  const problems = JSON.parse(readFileSync(`${ATLAS}/problems.json`, 'utf8'));
  const aliases = JSON.parse(readFileSync(`${ATLAS}/aliases.json`, 'utf8'));
  const merges = JSON.parse(readFileSync(`${ATLAS}/merges.json`, 'utf8'));
  return { topics, byAlgo, byPhrase, problems, aliases, merges };
}

// ---------------------------------------------------------------- templates

const STYLE = '/data.css';
const menuStyles = readFileSync('src/connected-sites.css', 'utf8');
const menu = '<details data-connected-sites><summary>Connected sites</summary><nav aria-label="Connected sites">'
  + CONNECTED_SITES.map(host => `<a href="https://${host}/">${host}</a>`).join('')
  + '</nav></details>';

function page({ title, description, canonical, crumbs, body, head = '' }) {
  title = `${title.replace(/ · algonow$/, '')} · Legacy atlas · algonow`;
  description = `Legacy algorithm reference. ${description}`;
  // Head hygiene on every data page: a favicon link (without it, browsers
  // probe /favicon.ico and 404) and, on indexable pages, the same Open Graph
  // and Twitter set the app pages carry so shares unfurl with real text. The
  // noindex stubs (alias redirects, retired-problem redirects, by-rivals)
  // stay minimal: og tags on a page that asks not to be indexed are noise.
  const noindex = head.includes('name="robots"');
  // Only the destination gets a view when an alias redirects.
  // The tracker already knows the four atlas directories. Keep the tag
  // small enough for the problem index's 12 KB budget.
  const counter = head.includes('http-equiv="refresh"') ? ''
    : '<script type="module" src="/stats/track.js"></script>\n';
  const og = noindex ? '' : `<meta property="og:type" content="website"><meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:url" content="${SITE_HOST}${canonical}"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}"><meta property="og:image" content="${SOCIAL_CARD.url}">
<meta property="og:image:secure_url" content="${SOCIAL_CARD.url}"><meta property="og:image:type" content="${SOCIAL_CARD.type}">
<meta property="og:image:width" content="${SOCIAL_CARD.width}"><meta property="og:image:height" content="${SOCIAL_CARD.height}">
<meta property="og:image:alt" content="${SOCIAL_CARD.alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SOCIAL_CARD.url}"><meta name="twitter:image:alt" content="${SOCIAL_CARD.alt}">
<meta name="theme-color" content="#0a0d13">
`;
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE_HOST}${canonical}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${STYLE}">
${og}${head}${counter}</head><body>
<header class="dh"><a class="wm" href="/"><span class="wa">algo</span>now<span class="wt">.net</span></a>${dataNav()}</header>
<main class="dw">
<nav class="legacy-nav" aria-label="Legacy reference"><strong>Legacy reference</strong><a href="/legacy/">lessons</a><a href="/atlas/">atlas</a><a href="/problem/">problems</a><a href="/category/">fields</a></nav>
<nav class="crumbs">${crumbs.map((c) => (c.href ? `<a href="${c.href}">${esc(c.label)}</a>` : `<span>${esc(c.label)}</span>`)).join('<i aria-hidden="true">/</i>')}</nav>
${body}
</main>
<footer class="df"><p>Preserved classic algorithm reference. <a href="/legacy/">Legacy lessons ▸</a> · <a href="/">AI engineering in Python ▸</a> · <a href="/stats/">Stats</a></p><a class="fa" href="${CREATOR_LINK.href}">${CREATOR_LINK.label}</a>${counter ? menu : ''}</footer>
</body></html>`;
}

function tierTag(t) {
  const label = t === 1 ? 'canon' : t === 2 ? 'standard' : 'specialist';
  return `<span class="tier t${t}">${label}</span>`;
}

function entryLine(e, { showAlgo = true } = {}) {
  const algo = showAlgo
    ? `<a class="ea" href="/algo/${slugify(e.a)}/">${esc(e.a)}</a>`
    : '';
  const heur = e.h ? `<span class="eh">${esc(e.h)}</span>` : '<span class="eh none">standalone</span>';
  const lesson = lessonOf(e.a, e.h);
  const lessonLink = lesson ? `<a class="lesson" href="${lesson.path}">legacy lesson ▸</a>` : '';
  return `<li>${algo}${heur}${tierTag(e.t)}${lessonLink}<a class="et" href="/topic/${e.topic}/">${esc(e.topic)}</a></li>`;
}

// ---------------------------------------------------------------- generate

function main() {
  if (!existsSync(OUT)) {
    console.error('FAIL prerender: dist/ missing, run `vite build` first');
    process.exit(1);
  }
  const { topics, byAlgo, byPhrase, problems, aliases, merges } = loadAtlas();

  // phrase -> problem slug, and problem slug -> its phrases
  const phraseOwner = new Map();
  for (const [slug, meta] of Object.entries(problems)) {
    if (slug.startsWith('_')) continue;
    for (const p of meta.phrases) phraseOwner.set(normPhrase(p), slug);
  }
  // canonical algorithm (lowercased) -> alias record
  const aliasOf = new Map();
  for (const [canonical, meta] of Object.entries(aliases)) {
    if (canonical.startsWith('_')) continue;
    aliasOf.set(canonical.toLowerCase(), { canonical, ...meta });
  }

  // problem slug -> entries that resolve to it
  const problemEntries = new Map();
  for (const [pk, info] of byPhrase) {
    const owner = phraseOwner.get(pk);
    if (!owner) continue;
    if (!problemEntries.has(owner)) problemEntries.set(owner, []);
    problemEntries.get(owner).push(...info.entries);
  }

  let count = 0;
  const shadowed = [];

  // Every real entry's slug, computed before writing anything, so alias
  // redirects can refuse to overwrite one. Also the collision oracle: two
  // distinct algorithm names landing on one slug means one page silently
  // replaces the other, so the build must stop rather than lie.
  const realSlugs = new Map();
  for (const [, info] of byAlgo) {
    const s = slugify(info.display);
    if (!realSlugs.has(s)) realSlugs.set(s, new Set());
    realSlugs.get(s).add(info.display);
  }
  const collisions = [...realSlugs.entries()].filter(([, names]) => names.size > 1);
  if (collisions.length) {
    for (const [s, names] of collisions) {
      console.error(`FAIL prerender: slug "${s}" claimed by ${[...names].join(' and ')}`);
    }
    process.exit(1);
  }

  // ---- /algo/<slug>/
  for (const [, info] of byAlgo) {
    const slug = slugify(info.display);
    const alias = aliasOf.get(info.display.toLowerCase());
    const topicsUsed = [...new Set(info.pairs.map((p) => p.topic))];
    const cat = CATEGORY_OF_TOPIC[topicsUsed[0]];
    const catMeta = CATEGORIES.find((c) => c.key === cat);

    // rivals: everything else attacking any problem this algorithm attacks
    const rivalNames = new Set();
    const problemsHit = new Set();
    for (const p of info.pairs) {
      const owner = phraseOwner.get(normPhrase(p.d));
      const pool = owner
        ? problemEntries.get(owner) ?? []
        : byPhrase.get(normPhrase(p.d))?.entries ?? [];
      if (owner) problemsHit.add(owner);
      for (const other of pool) {
        if (other.a.toLowerCase() !== info.display.toLowerCase()) rivalNames.add(other.a);
      }
    }
    const rivals = [...rivalNames].sort().slice(0, 24);

    const body = `
<h1>${esc(info.display)}</h1>
${alias?.aka?.length ? `<p class="aka">Also known as ${alias.aka.map((a) => `<b>${esc(a)}</b>`).join(', ')}. This is the canonical page; those names redirect here.</p>` : ''}
${alias?.note ? `<p class="note">${esc(alias.note)}</p>` : ''}
<section><h2>Pairings in the atlas</h2><ul class="entries">
${info.pairs.map((p) => {
  const lesson = lessonOf(p.a, p.h);
  return `<li><span class="eh">${p.h ? esc(p.h) : 'standalone'}</span>${tierTag(p.t)}<a class="ed" href="${problemHref(p, phraseOwner)}">${esc(p.d)}</a>${lesson ? `<a class="lesson" href="${lesson.path}">legacy lesson ▸</a>` : ''}<a class="et" href="/topic/${p.topic}/">${esc(p.topic)}</a></li>`;
}).join('\n')}
</ul></section>
${rivals.length ? `<section><h2>Rivals: other methods for the same problems</h2><ul class="rivals">
${rivals.map((r) => `<li><a href="/algo/${slugify(r)}/">${esc(r)}</a></li>`).join('')}
</ul></section>` : ''}
<section class="meta"><h2>Where it sits</h2><p>${topicsUsed.map((t) => `<a href="/topic/${t}/">${esc(t)}</a>`).join(', ')}${catMeta ? ` &middot; <a href="/category/${catMeta.key}/">${esc(catMeta.label)}</a>` : ''}</p></section>`;

    write(`algo/${slug}`, page({
      title: `${info.display} · algonow`,
      description: `${info.display}: its pairings, the problems it attacks, and the rival methods that attack the same problems.`,
      canonical: `/algo/${slug}/`,
      crumbs: [{ label: 'legacy', href: '/legacy/' }, { label: 'algorithms', href: '/atlas/' }, { label: info.display }],
      body,
    }));
    count++;

    // alias redirect pages, per the redirect doctrine in docs/ATLAS.md.
    // An alias must never overwrite a real entry's page: "Viterbi decoding"
    // is both an alias of "Viterbi algorithm" and its own catalog entry, and
    // writing the redirect would delete the entry page.
    for (const aka of alias?.aka ?? []) {
      const aslug = slugify(aka);
      if (aslug === slug) continue;
      if (realSlugs.has(aslug)) {
        shadowed.push(`${aka} -> ${aslug} (would shadow a real entry)`);
        continue;
      }
      write(`algo/${aslug}`, page({
        title: `${aka} · see ${info.display}`,
        description: `${aka} is another name for ${info.display}.`,
        canonical: `/algo/${slug}/`,
        crumbs: [{ label: 'legacy', href: '/legacy/' }, { label: info.display, href: `/algo/${slug}/` }],
        head: `<meta http-equiv="refresh" content="0; url=/algo/${slug}/"><meta name="robots" content="noindex,follow">`,
        body: `<h1>${esc(aka)}</h1><p class="aka">Another name for <a href="/algo/${slug}/"><b>${esc(info.display)}</b></a>. Redirecting.</p>`,
      }));
      count++;
    }
  }

  // ---- /problem/<slug>/
  const problemList = [];
  for (const [slug, meta] of Object.entries(problems)) {
    if (slug.startsWith('_')) continue;
    const entries = problemEntries.get(slug) ?? [];
    const byTopic = new Map();
    for (const e of entries) {
      if (!byTopic.has(e.topic)) byTopic.set(e.topic, []);
      byTopic.get(e.topic).push(e);
    }
    problemList.push({ slug, label: meta.label, n: entries.length });

    const body = `
<h1>${esc(meta.label)}</h1>
<p class="lede"><b>${entries.length}</b> method${entries.length === 1 ? '' : 's'} in the atlas attack this one problem. They are rivals: each wins something the others do not.</p>
<section><h2>Phrasings that mean this problem</h2><p class="phrases">${meta.phrases.map((p) => `<span>${esc(p)}</span>`).join('')}</p></section>
${[...byTopic.entries()].sort().map(([topic, es]) => `<section><h2><a href="/topic/${topic}/">${esc(topic)}</a></h2><ul class="entries">
${es.map((e) => entryLine(e)).join('\n')}
</ul></section>`).join('\n')}`;

    write(`problem/${slug}`, page({
      title: `${meta.label} · algonow`,
      description: `${entries.length} rival methods for ${meta.label}, with the topic and tier of each.`,
      canonical: `/problem/${slug}/`,
      crumbs: [{ label: 'legacy', href: '/legacy/' }, { label: 'problems', href: '/problem/' }, { label: meta.label }],
      body,
    }));
    count++;
  }

  // ---- retired problem slugs, per the merge manifest: every consolidated
  // problem keeps its old URL as a redirect to the survivor, so no inbound
  // link 404s. Mirrors the /algo/ alias-redirect practice: meta refresh,
  // canonical on the survivor, noindex. A retired slug that is still (or
  // again) a live problem would overwrite a real page, so the build stops.
  for (const m of merges.merges ?? []) {
    if (problems[m.retired] && !m.retired.startsWith('_')) {
      console.error(`FAIL prerender: merges.json retires "${m.retired}" but it is a live problem`);
      process.exit(1);
    }
    if (!problems[m.into]) {
      console.error(`FAIL prerender: merges.json sends "${m.retired}" to missing problem "${m.into}"`);
      process.exit(1);
    }
    const destLabel = problems[m.into].label;
    write(`problem/${m.retired}`, page({
      title: `${m.retiredLabel} · see ${destLabel}`,
      description: `${m.retiredLabel} was consolidated into ${destLabel}; its phrasings and methods live there.`,
      canonical: `/problem/${m.into}/`,
      crumbs: [{ label: 'legacy', href: '/legacy/' }, { label: 'problems', href: '/problem/' }, { label: destLabel, href: `/problem/${m.into}/` }],
      head: `<meta http-equiv="refresh" content="0; url=/problem/${m.into}/"><meta name="robots" content="noindex,follow">`,
      body: `<h1>${esc(m.retiredLabel)}</h1><p class="aka">Now part of <a href="/problem/${m.into}/"><b>${esc(destLabel)}</b></a>. The problems were one computational contract under two names; every phrasing and method moved there. Redirecting.</p>`,
    }));
    count++;
  }

  // ---- dist/_redirects: server-level 301s for the retired problem slugs.
  // The stub pages above stay as the belt (they work on any static host and
  // for a reader who saved the HTML), but Netlify should answer with a real
  // 301 before serving anything: it is the unambiguous permanent-move signal
  // for crawlers that already hold these URLs from a month of the sitemap.
  // The trailing ! forces the rule past shadowing, because the stub file
  // exists on disk and a non-forced rule would lose to it. Exact paths only:
  // a splat here could shadow live problem pages.
  writeFileSync(
    `${OUT}/_redirects`,
    (merges.merges ?? [])
      .map((m) => `/problem/${m.retired}/ /problem/${m.into}/ 301!`)
      .join('\n') + '\n',
  );

  // ---- /problem/ index
  // Alphabetical by canonical label, not by rival count: this is a lookup
  // index, a reader arrives knowing the problem's name, so findability beats
  // ranking. The count rides along on each row as a badge, an A-to-Z jump bar
  // makes six hundred problems navigable without JavaScript, and the lede's
  // statistics are derived from the data at build time, never hand-written.
  // A second static view at /problem/by-rivals/ serves the sort-by-depth
  // reading (canonical here, noindex, out of the sitemap).
  problemList.sort((a, b) => a.label.localeCompare(b.label, 'en'));
  const counts = problemList.map((p) => p.n).sort((a, b) => a - b);
  const meanRivals = counts.reduce((s, n) => s + n, 0) / counts.length;
  const medianRivals = counts.length % 2
    ? counts[(counts.length - 1) / 2]
    : (counts[counts.length / 2 - 1] + counts[counts.length / 2]) / 2;
  const letterOf = (label) => {
    const c = label[0].toUpperCase();
    return c >= 'A' && c <= 'Z' ? c : '#';
  };
  const letters = [...new Set(problemList.map((p) => letterOf(p.label)))];
  const azBar = `<nav class="az" aria-label="Jump to letter">${letters.map((l) => `<a href=#az-${l === '#' ? 'num' : l.toLowerCase()}>${l}</a>`).join('')}</nav>`;
  const sections = letters.map((l) => {
    const rows = problemList.filter((p) => letterOf(p.label) === l);
    // The base URL below makes these compact relative links resolve to the
    // same canonical paths. An li end tag is optional in HTML and omitting it
    // gives this 648-row static index room for the shared site chrome.
    // Flex layout gives each rival count its own column as a text node.
    // Keep the count in the document for readers without styles.
    return `<li id=az-${l === '#' ? 'num' : l.toLowerCase()}><h2>${l}</h2>${rows.map((p) => `<li><a href=${p.slug}/>${esc(p.label)}</a>${p.n}`).join('')}`;
  }).join('\n');
  const statsLede = `${problemList.length} problems. Rivals: ${meanRivals.toFixed(1)} mean · ` +
    `${medianRivals} median · ${counts[counts.length - 1]} maximum. ` +
    `<a href="by-rivals/">Most rivals</a> · <a href="/category/">categories</a>.`;
  write('problem', page({
    title: 'Every problem in the atlas · algonow',
    description: `${problemList.length} problems, each with the rival methods that attack it.`,
    canonical: '/problem/',
    crumbs: [{ label: 'legacy', href: '/legacy/' }, { label: 'problems' }],
    head: '<base href="/problem/">',
    body: `<h1>Problems</h1><p class="lede">${statsLede}</p>\n${azBar}\n<ul class="index">${sections}</ul>`,
  }));
  count++;

  // ---- /problem/by-rivals/ : the same inventory sorted by rival depth, for
  // inspecting the deepest comparisons. Static mirror of the index: canonical
  // points at /problem/, robots noindex, not in the sitemap.
  const byRivals = [...problemList].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'en'));
  write('problem/by-rivals', page({
    title: 'Problems by rival depth · algonow',
    description: 'Every problem in the atlas, deepest rival set first.',
    canonical: '/problem/',
    crumbs: [{ label: 'legacy', href: '/legacy/' }, { label: 'problems', href: '/problem/' }, { label: 'by rivals' }],
    head: '<base href="/problem/"><meta name="robots" content="noindex,follow">',
    body: `<h1>Problems by rival depth</h1><p class="lede">Deepest comparisons first. The same ${byRivals.length} problems <a href="/problem/">A to Z</a>.</p>
<ul class="index">${byRivals.map((p) => `<li><a href="${p.slug}/">${esc(p.label)}</a><b>${p.n}</b>`).join('')}</ul>`,
  }));
  count++;

  // ---- /topic/<slug>/
  for (const { key, entries } of topics) {
    const cat = CATEGORIES.find((c) => c.key === CATEGORY_OF_TOPIC[key]);
    const body = `<h1>${esc(key)}</h1>
<p class="lede"><b>${entries.length}</b> entries${cat ? ` in <a href="/category/${cat.key}/">${esc(cat.label)}</a>` : ''}.</p>
<ul class="entries">${entries.map((e) => entryLine({ ...e, topic: key })).join('\n')}</ul>`;
    write(`topic/${key}`, page({
      title: `${key} · algonow`,
      description: `${entries.length} algorithms and algorithm-heuristic pairs in ${key}.`,
      canonical: `/topic/${key}/`,
      crumbs: [{ label: 'legacy', href: '/legacy/' }, { label: cat ? cat.label : 'topics', href: cat ? `/category/${cat.key}/` : '/atlas/' }, { label: key }],
      body,
    }));
    count++;
  }

  // ---- /category/<slug>/ and index
  // Each category page also lists the problems attacked from inside it: this
  // is the category filter for the problem inventory, served as plain pages.
  // A problem can span categories (clustering has members in three), so the
  // per-category badge counts the methods within THIS category only.
  const catProblems = new Map(); // category key -> Map(problem slug -> in-category entry count)
  for (const [slug, entries] of problemEntries) {
    for (const e of entries) {
      const ck = CATEGORY_OF_TOPIC[e.topic];
      if (!ck) continue;
      if (!catProblems.has(ck)) catProblems.set(ck, new Map());
      const m = catProblems.get(ck);
      m.set(slug, (m.get(slug) ?? 0) + 1);
    }
  }
  for (const cat of CATEGORIES) {
    const rows = cat.topics.map((t) => ({
      t,
      n: topics.find((x) => x.key === t)?.entries.length ?? 0,
    }));
    const total = rows.reduce((s, r) => s + r.n, 0);
    const probRows = [...(catProblems.get(cat.key) ?? new Map()).entries()]
      .map(([slug, n]) => ({ slug, n, label: problems[slug]?.label ?? slug }))
      .sort((a, b) => a.label.localeCompare(b.label, 'en'));
    write(`category/${cat.key}`, page({
      title: `${cat.label} · algonow`,
      description: `${cat.blurb} ${total} entries across ${rows.length} topics.`,
      canonical: `/category/${cat.key}/`,
      crumbs: [{ label: 'legacy', href: '/legacy/' }, { label: 'categories', href: '/category/' }, { label: cat.label }],
      body: `<h1>${esc(cat.label)}</h1><p class="lede">${esc(cat.blurb)}</p>
<section><h2>Topics</h2><ul class="index">${rows.map((r) => `<li><a href="/topic/${r.t}/">${esc(r.t)}</a><b>${r.n}</b></li>`).join('')}</ul></section>
${probRows.length ? `<section><h2>Problems attacked from this category</h2><ul class="index">${probRows.map((p) => `<li><a href="/problem/${p.slug}/">${esc(p.label)}</a><b>${p.n}</b></li>`).join('')}</ul></section>` : ''}`,
    }));
    count++;
  }
  write('category', page({
    title: 'Categories · algonow',
    description: 'The twenty top-level fields of the atlas.',
    canonical: '/category/',
    crumbs: [{ label: 'legacy', href: '/legacy/' }, { label: 'categories' }],
    body: `<h1>Categories</h1><ul class="index">${CATEGORIES.map((c) => `<li><a href="/category/${c.key}/">${esc(c.label)}</a><b>${c.topics.length}</b></li>`).join('')}</ul>`,
  }));
  count += 1;

  writeFileSync(`${OUT}/data.css`, DATA_CSS + '\n' + menuStyles);

  // Stats is a standalone page copied by Vite. Use its source on every build
  // so rerunning the renderer cannot append a second disclosure.
  const stats = readFileSync('public/stats/index.html', 'utf8');
  if (!stats.includes('</footer>')) throw new Error('Missing Stats footer');
  writeFileSync(`${OUT}/stats/index.html`, stats.replace('</footer>', menu + '</footer>'));
  writeFileSync(`${OUT}/stats/stats.css`, readFileSync('public/stats/stats.css', 'utf8') + '\n' + menuStyles);
  // Keep the old helper URL available for cached pages, but retire their
  // classic-puzzle new badges now that the collection is a legacy archive.
  writeFileSync(
    `${OUT}/new-puzzles.js`,
    `document.querySelectorAll('.nn').forEach(e=>e.remove());`,
  );

  // ---- sitemaps. One file per 40,000 URLs, well inside the 50,000 limit,
  // plus an index. Alias redirect pages are deliberately excluded: they carry
  // noindex and a canonical pointing elsewhere, so listing them would ask
  // crawlers to fetch pages we have already told them to ignore.
  const urls = [
    '/',
    '/legacy/',
    '/atlas/',
    '/category/',
    '/problem/',
    ...LIVE_SCENARIOS.map((scenario) => scenario.href),
    ...Object.keys(PUZZLES),
    ...CATEGORIES.map((c) => `/category/${c.key}/`),
    ...topics.map((t) => `/topic/${t.key}/`),
    ...problemList.map((p) => `/problem/${p.slug}/`),
    ...[...byAlgo.values()].map((a) => `/algo/${slugify(a.display)}/`),
  ];
  const CHUNK = 40000;
  const files = [];
  for (let i = 0; i < urls.length; i += CHUNK) {
    const slice = urls.slice(i, i + CHUNK);
    const name = `sitemap-${files.length + 1}.xml`;
    writeFileSync(
      `${OUT}/${name}`,
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
        slice.map((u) => `<url><loc>${SITE_HOST}${u}</loc></url>`).join('\n')
      }\n</urlset>\n`,
    );
    files.push(name);
  }
  writeFileSync(
    `${OUT}/sitemap.xml`,
    `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
      files.map((f) => `<sitemap><loc>${SITE_HOST}/${f}</loc></sitemap>`).join('\n')
    }\n</sitemapindex>\n`,
  );

  return {
    count,
    algos: byAlgo.size,
    problems: problemList.length,
    topics: topics.length,
    shadowed,
    urls: urls.length,
    sitemaps: files.length,
  };
}

function problemHref(pair, phraseOwner) {
  const owner = phraseOwner.get(normPhrase(pair.d));
  return owner ? `/problem/${owner}/` : `/topic/${pair.topic}/`;
}

const DATA_CSS = `:root{--bg:#0b0e14;--panel:#111725;--ink:#e8edf7;--dim:#9aa5bd;--line:#232c40;--algo:#5da2ff;--heur:#f0b94b;--path:#62d98a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;overflow-wrap:anywhere}
a{color:var(--algo);text-decoration:none}a:hover{text-decoration:underline}
.dh{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:1rem 1.25rem;border-bottom:1px solid var(--line);flex-wrap:wrap}
.wm{display:inline-flex;align-items:center;min-height:1.46rem;font-size:1.2rem;font-weight:700;letter-spacing:-.02em;line-height:1;color:var(--ink)}.wm .wa{color:var(--algo)}.wm .wt{color:var(--heur)}
.dn{display:flex;align-items:center;gap:.4rem;min-width:0;overflow-x:auto;scrollbar-width:none}.dn::-webkit-scrollbar{display:none}.dn a{flex:none;border:1px solid;border-radius:99px;padding:.12rem .55rem;font:700 .82rem/1.45 ui-monospace,monospace}.dn a:hover{text-decoration:none}.dn .nb{color:var(--algo);border-color:rgba(93,162,255,.5);background:rgba(93,162,255,.09)}.dn .nw{color:var(--ink);border-color:rgba(232,237,247,.34);background:rgba(232,237,247,.055)}.dn .nn{color:var(--path);border-color:rgba(98,217,138,.5);background:rgba(98,217,138,.1)}
.dw{max-width:60rem;margin:0 auto;padding:1.5rem 1.25rem 3rem}
.legacy-nav{display:flex;flex-wrap:wrap;gap:.4rem 1rem;margin-bottom:1rem;font-size:.88rem}.legacy-nav strong{color:var(--dim);font-weight:600}
.crumbs{font:12px/1.4 ui-monospace,monospace;color:var(--dim);margin-bottom:1.25rem}.crumbs i{margin:0 .5rem;font-style:normal;opacity:.5}
h1{font-size:1.9rem;letter-spacing:-.02em;margin:.2rem 0 .6rem}
h2{font:12px/1.4 ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--dim);margin:1.8rem 0 .7rem}
.lede{color:var(--dim);margin:0 0 1rem}.lede b{color:var(--ink)}
.aka{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:.75rem .9rem;color:var(--dim);font-size:.92rem}
.aka b{color:var(--ink)}.note{color:var(--dim);font-size:.88rem;font-style:italic}
ul{list-style:none;margin:0;padding:0}
.entries li{display:flex;flex-wrap:wrap;gap:.5rem;align-items:baseline;padding:.5rem .1rem;border-bottom:1px solid var(--line)}
.entries li>*{min-width:0;max-width:100%}
.ea{font-weight:600}.eh{color:var(--heur);font-size:.9rem}.eh.none{color:var(--dim)}
.ed{color:var(--dim);font-size:.88rem}.et{margin-left:auto;font:11px/1 ui-monospace,monospace;color:#8e99b3}
.tier{font:10px/1 ui-monospace,monospace;text-transform:uppercase;letter-spacing:.1em;border:1px solid var(--line);border-radius:99px;padding:.2rem .45rem;color:var(--dim)}
.lesson{font:11px/1 ui-monospace,monospace;color:var(--path);border:1px solid rgba(98,217,138,.4);border-radius:99px;padding:.2rem .5rem;white-space:nowrap}
.t1{color:var(--path);border-color:rgba(98,217,138,.4)}.t2{color:var(--algo);border-color:rgba(93,162,255,.35)}
.phrases span{display:inline-block;max-width:100%;background:var(--panel);border:1px solid var(--line);border-radius:99px;padding:.2rem .6rem;margin:0 .35rem .35rem 0;font-size:.82rem;color:var(--dim)}
.rivals{display:flex;flex-wrap:wrap;gap:.4rem}.rivals li{min-width:0;max-width:100%;background:var(--panel);border:1px solid var(--line);border-radius:99px;padding:.25rem .7rem;font-size:.88rem}
.index li{font-variant-numeric:tabular-nums;display:flex;justify-content:space-between;gap:1rem;padding:.5rem .1rem;border-bottom:1px solid var(--line)}
.index li>a{min-width:0}
.index li[id]{display:block;padding:0;border:0;scroll-margin-top:1rem}
.index b{color:var(--dim);font:12px/1.6 ui-monospace,monospace;background:var(--panel);border:1px solid var(--line);border-radius:99px;padding:.1rem .55rem;flex:none}
.az{display:flex;flex-wrap:wrap;gap:.25rem;margin:0 0 .5rem}
.az a{font:13px/1 ui-monospace,monospace;color:var(--dim);border:1px solid var(--line);border-radius:8px;padding:.35rem .55rem;min-width:2.1em;text-align:center}
.az a:hover{color:var(--algo);border-color:var(--algo);text-decoration:none}
.meta p{color:var(--dim);font-size:.9rem}
.df{border-top:1px solid var(--line);padding:1.25rem;color:var(--dim);font-size:.85rem;text-align:center}.fa{display:block;margin-top:.7rem;font-size:.9rem;font-weight:700;letter-spacing:.04em}
@media(max-width:700px){.dn{order:3;flex-basis:100%;padding-bottom:.08rem}.et{margin-left:0}}`;

const stats = main();
console.log(
  `PASS prerender: ${stats.count} pages (${stats.algos} algorithms, ` +
  `${stats.problems} problems, ${stats.topics} topics, ${CATEGORIES.length} categories)`,
);
console.log(
  `PASS sitemap: ${stats.urls} indexable URLs across ${stats.sitemaps} sitemap file(s)`,
);
for (const s of stats.shadowed) {
  console.log(`WARN prerender: alias page skipped, ${s}`);
}
