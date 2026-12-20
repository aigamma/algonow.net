// Explicit searches can resolve a published name without paid retrieval.
import { readFileSync } from 'node:fs';
import { exactIndex, exactMatches } from '../retrieval/exact.mjs';
import { retrieveAtlas, validateQuery } from '../retrieval/atlas.mjs';

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
});

let catalog;
function publishedIndex() {
  if (!catalog) {
    const rows = JSON.parse(readFileSync('build/atlas-exact.json', 'utf8'));
    catalog = exactIndex(rows);
  }
  return catalog;
}

export default async function handler(request, context) {
  if (request.method !== 'GET') return json(405, { error: 'method_not_allowed' });
  const url = new URL(request.url);
  const args = { query: url.searchParams.get('q') ?? '' };
  for (const key of ['category', 'topic', 'tier']) {
    const value = url.searchParams.get(key);
    if (value) args[key] = key === 'tier' ? Number(value) : value;
  }
  try {
    const checked = validateQuery(args);
    if (url.searchParams.get('mode') !== 'semantic') {
      const matches = exactMatches(publishedIndex(), checked);
      if (matches.length) return json(200, {
        available: true, query: checked.query, ranking: 'catalog_exact', results: matches,
      });
    }
    const result = await retrieveAtlas(checked, { env: key => Netlify.env.get(key), context });
    return json(200, { available: true, query: result.args.query, ranking: result.config.ranking,
      results: result.selected.map(({ payload: p }) => ({ algorithm: p.algorithm, heuristic: p.heuristic,
        problem: p.problem_label, topic: p.topic, category: p.category, tier: p.tier,
        rivals: (p.rivals ?? []).slice(0, 4), url: p.url })) });
  } catch (error) {
    if (error.message === 'provider_rate_limited') return json(429, { error: 'search_limited' });
    if (['invalid_query', 'invalid_filter', 'invalid_tier'].includes(error.message)) return json(400, { error: error.message });
    return json(200, { available: false, reason: 'Semantic search is temporarily unavailable. Local filtering remains available.', results: [] });
  }
}

// Netlify counts requests per client IP and domain. This is a burst control, not a shared spending cap.
export const config = {
  path: '/api/search',
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
