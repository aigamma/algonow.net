import { getDeployStore } from '@netlify/blobs';
import { validateSummary } from '../retrieval/coverage.mjs';

export default async function coverage(request, context, store = getDeployStore) {
  if (request.method !== 'GET') return new Response(null, { status: 405 });
  try {
    const summary = validateSummary(await store('atlas-health').get('coverage', { type: 'json' }));
    if (summary) return Response.json(summary, { headers: { 'cache-control': 'public, max-age=60' } });
  } catch { /* Keep the store and its diagnostics private. */ }
  return Response.json({ available: false }, { status: 503, headers: { 'cache-control': 'no-store' } });
}

export const config = {
  path: '/api/atlas-coverage',
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
