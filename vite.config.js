import { fileURLToPath } from 'node:url';
import { playbackRangesPlugin } from './scripts/narration/playback-ranges.mjs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { publishedScenariosPlugin } from './scripts/published-scenarios.mjs';
import { LIVE_SCENARIOS } from './src/data/engineering.js';
import {
  PUZZLES,
  SOCIAL_CARD,
  VITE_ENTRIES,
  SITE_HOST,
  SITE_NAME,
} from './src/data/puzzles.js';

// The sitemap is owned by scripts/prerender.mjs, which emits a chunked
// sitemapindex over the full data surface AFTER the Vite build. An earlier
// in-build generator lived here and was dead code with a live failure mode:
// its ~10-URL urlset was overwritten on every normal build, but any
// vite-build-only deploy would have silently shipped it as the whole sitemap.

// Promote each entry HTML's <title> + <meta name="description"> into canonical
// link, Open Graph / Twitter tags, and JSON-LD. Puzzle pages emit a
// LearningResource (teaches the pair, programmingLanguage Python); the
// homepage emits WebSite.
function seoChromePlugin() {
  return {
    name: 'seo-chrome',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const titleMatch = html.match(/<title>([^<]+)<\/title>/);
        // The capture must run to the MATCHING quote, not the first quote of
        // either kind: with the old [^"'] class, an apostrophe inside a
        // double-quoted description ("Dijkstra's...") truncated og:description,
        // twitter:description, and the JSON-LD on every page that shipped one.
        const descMatch = html.match(
          /<meta\s+name=["']description["']\s+content=(["'])(.*?)\1/i
        );
        if (!titleMatch || !descMatch) return html;

        const rawPath = (ctx.path || '/').split('?')[0].split('#')[0];
        const path = rawPath.endsWith('/index.html')
          ? rawPath.slice(0, -'index.html'.length)
          : rawPath;
        const url = `${SITE_HOST}${path}`;
        // The captured text is HTML as written in the entry, entities and
        // all. Decode it once so the attributes and the JSON-LD below carry
        // exactly one layer of escaping: before this, a scaffolded &#39;
        // reached og:title as &amp;#39; and the JSON-LD name as &#39;.
        const titleText = unescapeHtml(titleMatch[1]);
        const descText = unescapeHtml(descMatch[2]);
        const title = escapeAttr(titleText);
        const desc = escapeAttr(descText);

        const puzzle = PUZZLES[path];
        const scenario = LIVE_SCENARIOS.find((entry) => entry.href === path);
        const group = scenario ? 'AI scenarios' : puzzle ? 'Legacy lessons'
          : { '/': 'Home', '/legacy/': 'Legacy lessons', '/atlas/': 'Atlas' }[path];
        const counter = group
          ? `<script type="module" src="/stats/track.js" data-page-group="${group}"></script>\n`
          : '';
        const jsonLd = scenario
          ? {
              '@context': 'https://schema.org', '@type': 'LearningResource',
              url, name: titleText, description: descText,
              learningResourceType: 'coding exercise', educationalLevel: scenario.difficulty,
              teaches: scenario.skills, programmingLanguage: 'Python', isAccessibleForFree: true,
            }
          : puzzle
          ? {
              '@context': 'https://schema.org',
              '@type': 'LearningResource',
              url,
              name: titleText,
              description: descText,
              learningResourceType: 'lesson',
              educationalLevel: 'intermediate',
              teaches: [puzzle.algorithm, puzzle.heuristic, puzzle.domain],
              programmingLanguage: 'Python',
              isAccessibleForFree: true,
              image: SOCIAL_CARD.url,
            }
          : path === '/'
            ? {
                '@context': 'https://schema.org',
                '@type': 'WebSite',
                name: SITE_NAME,
                url: SITE_HOST,
                description: descText,
                image: SOCIAL_CARD.url,
              }
            : null;
        const jsonLdTag = jsonLd
          ? `    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>\n`
          : '';

        const inject = `    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${desc}" />
    <meta property="og:image" content="${SOCIAL_CARD.url}" />
    <meta property="og:image:secure_url" content="${SOCIAL_CARD.url}" />
    <meta property="og:image:type" content="${SOCIAL_CARD.type}" />
    <meta property="og:image:width" content="${SOCIAL_CARD.width}" />
    <meta property="og:image:height" content="${SOCIAL_CARD.height}" />
    <meta property="og:image:alt" content="${SOCIAL_CARD.alt}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${desc}" />
    <meta name="twitter:image" content="${SOCIAL_CARD.url}" />
    <meta name="twitter:image:alt" content="${SOCIAL_CARD.alt}" />
    <meta name="theme-color" content="#0a0d13" />
${jsonLdTag}${counter}`;

        // Scaffolds may already declare a canonical. Emit exactly one using
        // the same derived route as the build and discovery registry.
        return html.replace(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/gi, '')
          .replace('</head>', `${inject}  </head>`);
      },
    },
  };
}

function escapeAttr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// The five entities an entry's title or description can carry; &amp; last so
// a literal "&amp;#39;" in the source stays the literal text it was.
function unescapeHtml(s) {
  return String(s)
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

// Multi-page build: one entry per pair plus the homepage. The input map is
// derived from the registry; adding a page never edits this file.
export default defineConfig({
  plugins: [playbackRangesPlugin(), publishedScenariosPlugin(), react(), seoChromePlugin()],
  build: {
    rollupOptions: {
      input: Object.fromEntries(
        Object.entries({ ...VITE_ENTRIES, ...Object.fromEntries(LIVE_SCENARIOS.map(s => [s.vite, s.html])) }).map(([entry, html]) => [
          entry,
          fileURLToPath(new URL(`./${html}`, import.meta.url)),
        ])
      ),
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react-dom/')) return 'vendor';
          if (id.includes('node_modules/react/')) return 'vendor';
          if (id.includes('node_modules/scheduler/')) return 'vendor';
          // Vite's helper for a dynamic import goes with the code that every
          // page loads. Rollup adds a manual chunk's dependencies to that chunk,
          // so with no rule of its own the helper went into Home's catalog
          // once the catalog loaded its practice areas (2026-12-29), and every
          // page of the site then downloaded the catalog for the helper alone.
          if (id === '\0vite/preload-helper.js') return 'vendor';
          // Keep each dependency-free recorded-narration manifest independently
          // cacheable, outside the lesson's code and authored text chunk.
          const manifest = id.replace(/\\/g, '/').match(/\/src\/data\/narration\/([a-z0-9-]+)\.json$/);
          if (manifest) return `narration-${manifest[1]}`;
          // Home's scenario catalog (the registry as scripts/published-scenarios.mjs
          // trims it) stays a chunk of its own, so that its growth with the catalog
          // shows as one line of the budget report instead of hiding inside the
          // homepage's code. The small fixed part that scenario pages share with
          // Home gets a name of its own for the same reason.
          const file = id.replace(/\\/g, '/').split('?')[0];
          if (file.endsWith('/src/data/engineering.js')) return 'catalog-engineering';
          // Since 2026-12-29 Home's catalog is the module the build writes in
          // place of src/data/catalog.js, with the first cards only, and the
          // records of each practice area load from a chunk of their own.
          if (id === '\0scenario-catalog') return 'catalog-engineering';
          if (id.startsWith('\0scenario-catalog-area:')) return `catalog-area-${id.slice('\0scenario-catalog-area:'.length)}`;
          if (file.endsWith('/src/data/engineering-meta.js')) return 'engineering-meta';
          return undefined;
        },
      },
    },
  },
});
