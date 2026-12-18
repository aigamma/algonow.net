import { createHash } from 'node:crypto';
import { ALIAS, DIM, MODEL, requestJson } from './atlas.mjs';

const sha = value => createHash('sha256').update(value).digest('hex');
export const pointId = id => sha(id).slice(0, 32).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
const validHash = h => typeof h === 'string' && /^[a-f0-9]{64}$/.test(h);
export const validVector = v => Array.isArray(v) && v.length === DIM && v.every(Number.isFinite) && v.some(x => x !== 0);

export function manifest(records) {
  return records.map(({ id, hash, text }) => {
    if (sha(text) !== hash) throw new Error('record_hash_mismatch');
    return { id, hash, bytes: Buffer.byteLength(text) };
  });
}

// Keep the paid writer and the read-only comparison on the same reuse rule.
// A matching hash alone cannot establish that the right vector is present.
export function matchPoint(point, record) {
  if (!point) return 'missing';
  const p = point.payload;
  if (point.id !== pointId(record.id) || p?.entry_id !== record.id ||
      typeof p.text !== 'string' || sha(p.text) !== p.content_sha256 ||
      !validHash(p.generation) || p.embedding_model !== MODEL || !validVector(point.vector)) return 'unusable';
  return p.content_sha256 === record.hash ? 'reusable' : 'changed';
}

export function validateSummary(input) {
  if (input?.schema !== 1 || typeof input.at !== 'string' || !Number.isFinite(Date.parse(input.at))) return null;
  const { total, reusable, changed, missing, unusable, fullTokens, pendingTokens } = input;
  if (![total, reusable, changed, missing, unusable, fullTokens, pendingTokens].every(n => Number.isSafeInteger(n) && n >= 0)
    || !total || total > 5000 || reusable + changed + missing + unusable !== total
    || fullTokens < 129 * total || fullTokens > 28128 * total
    || pendingTokens > fullTokens - 129 * reusable || pendingTokens > 28128 * (total - reusable)
    || pendingTokens < 129 * (total - reusable)) return null;
  return { schema: 1, at: new Date(input.at).toISOString(), total, reusable, changed, missing, unusable, fullTokens, pendingTokens };
}

// Read only the published alias. No embedding client, arbitrary target, cache
// mutation or Qdrant write is reachable from the deployment comparison.
export async function auditAtlas(rows, { url, key, fetcher = fetch, signal = AbortSignal.timeout(45000) }) {
  if (!['https://algonow-qdrant.fly.dev', 'https://algonow-qdrant.fly.dev/'].includes(url) || !key) throw new Error('invalid_atlas_settings');
  if (!Array.isArray(rows) || !rows.length || rows.length > 5000 ||
    rows.some(r => typeof r?.id !== 'string' || !r.id || !validHash(r.hash) ||
      !Number.isSafeInteger(r.bytes) || r.bytes < 1 || r.bytes > 28000) ||
    new Set(rows.map(r => pointId(r.id))).size !== rows.length) throw new Error('invalid_atlas_manifest');

  async function read(path, body) {
    const response = await requestJson(fetcher, new URL(path, url), {
      method: body ? 'POST' : 'GET', signal,
      headers: { 'content-type': 'application/json', 'api-key': key },
      ...(body && { body: JSON.stringify(body) }),
    });
    if (response.status !== 'ok') throw new Error('atlas_read_failed');
    return response.result;
  }
  async function active() {
    const selected = (await read('aliases')).aliases?.filter(a => a.alias_name === ALIAS);
    if (selected?.length !== 1 || !/^algonow_atlas_[0-9a-f]{16}$/.test(selected[0].collection_name)) throw new Error('invalid_active_alias');
    return selected[0].collection_name;
  }
  const collection = await active();
  const counts = { total: rows.length, reusable: 0, changed: 0, missing: 0, unusable: 0, fullTokens: 0, pendingTokens: 0 };
  let generation;
  async function compare(batch) {
    const ids = batch.map(r => pointId(r.id));
    const points = await read('collections/' + ALIAS + '/points', {
      ids, with_vector: true, with_payload: ['entry_id', 'generation', 'text', 'content_sha256', 'embedding_model'],
    });
    if (!Array.isArray(points)) throw new Error('invalid_point_response');
    const index = new Map();
    for (const point of points) {
      if (!ids.includes(point?.id) || index.has(point.id)) throw new Error('unexpected_point');
      const name = point.payload?.generation;
      if (!validHash(name) || ALIAS + '_' + name.slice(0, 16) !== collection || (generation && name !== generation)) {
        throw new Error('inconsistent_generation');
      }
      generation = name;
      index.set(point.id, point);
    }
    for (const record of batch) {
      const state = matchPoint(index.get(pointId(record.id)), record);
      counts[state]++;
      counts.fullTokens += record.bytes + 128;
      if (state !== 'reusable') counts.pendingTokens += record.bytes + 128;
    }
  }
  // At most three outstanding reads. A partial walk never produces a report.
  for (let i = 0; i < rows.length; i += 384) {
    await Promise.all([0, 128, 256].filter(offset => i + offset < rows.length)
      .map(offset => compare(rows.slice(i + offset, i + offset + 128))));
  }
  if (await active() !== collection) throw new Error('active_alias_changed');
  const result = validateSummary({ schema: 1, at: new Date().toISOString(), ...counts });
  if (!result) throw new Error('invalid_atlas_summary');
  return result;
}
