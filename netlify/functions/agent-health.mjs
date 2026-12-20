import { health, siteStore } from '../retrieval/control.mjs';

export const config = { path: '/api/agent-health' };

export default async function handler(request, context) {
  const headers = { 'Cache-Control': 'no-store' };
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET' } });
  const report = await health(() => siteStore(context));
  return Response.json(report, { status: report.available ? 200 : 503, headers });
}
