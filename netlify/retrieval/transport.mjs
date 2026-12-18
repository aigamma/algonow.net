// Index contract shared by ingestion, inventory and retrieval. Importing
// the index format does not pull model calls into the inventory function.
import spec from './index-spec.json' with { type: 'json' };
export const { alias: ALIAS, model: MODEL, dimension: DIM } = spec;

export async function requestJson(fetcher, url, options, maximum = 8 * 1024 * 1024) {
  const response = await fetcher(url, { ...options, redirect: 'error' });
  if (!response.ok) throw new Error('upstream_status_' + response.status);
  const reader = response.body.getReader();
  const parts = []; let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maximum) { await reader.cancel(); throw new Error('upstream_response_too_large'); }
      parts.push(value);
    }
  } finally { reader.releaseLock(); }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
