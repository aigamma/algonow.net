import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildRecords } from '../scripts/embed-atlas.mjs';
import { batchesOf, generationOf, pointId } from '../scripts/atlas-ingest.mjs';
import { parseEmbeddings, retrieveAtlas, MODEL, DIM } from '../netlify/retrieval/atlas.mjs';
import { retrieve } from '../netlify/provenance/retrieve.mjs';
import { health, providerAttempt } from '../netlify/retrieval/control.mjs';
import { memory } from './counter-store.mjs';

const vector = Array(DIM).fill(0.1);
const embedding = { model: MODEL, data: [{ index: 0, data: [{ index: 0, embedding: vector }] }], usage: { total_tokens: 12 } };
const env = key => ({ VOYAGE_API_KEY: 'test', QDRANT_URL: 'https://qdrant.example/', QDRANT_API_KEY: 'read-only-test' })[key];
const records = buildRecords();

test('all catalog entries map uniquely, with bounded embedding batches and content-sensitive generations', () => {
  assert.equal(records.length, JSON.parse(readFileSync('src/data/atlas-summary.json', 'utf8')).total);
  assert.equal(new Set(records.map(r => pointId(r.id))).size, records.length);
  assert.equal(batchesOf(records).flat().length, records.length);
  for (const batch of batchesOf(records)) assert.ok(batch.length <= 64 && batch.reduce((n, r) => n + Buffer.byteLength(r.text), 0) <= 28000);
  assert.notEqual(generationOf(records), generationOf([{ ...records[0], text: 'changed' }, ...records.slice(1)]));
});

test('contextualized response indexing is honored and malformed vectors rejected', () => {
  const other = Array(DIM).fill(0.2);
  const two = { ...embedding, data: [{ index: 1, data: [{ index: 0, embedding: other }] }, ...embedding.data] };
  assert.deepEqual(parseEmbeddings(two, 2), [vector, other]);
  assert.throws(() => parseEmbeddings({ ...two, data: [two.data[0], two.data[0]] }, 2), /invalid_embeddings/);
  assert.throws(() => parseEmbeddings({ ...embedding, data: [{ index: 0, data: [{ index: 0, embedding: [0.1] }] }] }, 1), /invalid_embedding_dimension/);
});

function mock(rerankFails = false) {
  const calls = [];
  const fetcher = async (url, options) => {
    const body = JSON.parse(options.body); calls.push({ url: String(url), body });
    if (String(url).endsWith('/contextualizedembeddings')) {
      assert.equal(body.input_type, 'query'); assert.equal(body.enable_auto_chunking, false);
      assert.deepEqual(body.inputs, [['nearest points']]);
      return Response.json(embedding);
    }
    if (String(url).endsWith('/points/search')) return Response.json({ status: 'ok', result: records.slice(0, 3).map((r, i) => ({
      id: pointId(r.id), score: 0.9 - i / 10, payload: { ...r.payload, text: r.text, entry_id: r.id, content_sha256: r.hash, generation: 'a'.repeat(64) },
    })) });
    if (rerankFails) return new Response('unavailable', { status: 503 });
    return Response.json({ data: [{ index: 2, relevance_score: 0.8 }, { index: 0, relevance_score: 0.6 }],
      usage: { total_tokens: 75 } });
  };
  return { fetcher, calls };
}

test('filtered retrieval preserves provider ordering and exact selected records', async () => {
  const { fetcher, calls } = mock();
  const store = memory();
  const result = await retrieveAtlas({ query: 'nearest points', top_k: 2, category: 'geometry', tier: 1 },
    { env, fetcher, open: () => store });
  assert.equal(store.data.bins.reduce((n,b) => n + b.tokens, 0), 87);
  assert.equal(store.data.bins.reduce((n,b) => n + b.attempts, 0), 2);
  assert.equal(result.selected[0].id, pointId(records[2].id));
  assert.deepEqual(calls[1].body.filter.must, [{ key: 'category', match: { value: 'geometry' } }, { key: 'tier', match: { value: 1 } }]);
  assert.equal(result.config.ranking, 'rerank-2.5');
  assert.deepEqual(result.queryVector, vector);
});

test('rerank outage returns bounded dense results with explicit ranking state', async () => {
  const store = memory();
  const result = await retrieveAtlas({ query: 'nearest points', top_k: 2 }, { env, open: () => store, ...mock(true) });
  assert.equal(result.selected.length, 2); assert.equal(result.selected[0].id, pointId(records[0].id));
  assert.equal(result.config.ranking, 'dense'); assert.equal(result.config.rerank_status, 'unavailable');
  assert.equal((await health(() => store)).signals.partial, true);
});

test('unavailable counters prevent both public and signed retrieval from contacting a vendor', async () => {
  const { calls, fetcher } = mock();
  const args = { query: 'nearest points', top_k: 2 };
  await assert.rejects(retrieveAtlas(args, { env, fetcher }), /admission_unavailable/);
  await assert.rejects(retrieve(args, { env, fetcher }), /admission_unavailable/);
  await assert.rejects(retrieveAtlas(args, { env, fetcher, open: () => ({}) }), /admission_unavailable/);
  assert.equal(calls.length, 0);
});

test('signed and public queries share one limit, and reranking needs its own permit', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1800000000000 });
  const store = memory();
  const { fetcher, calls } = mock();
  const args = { query: 'nearest points', top_k: 2 };
  const context = { deploy: { context: 'deploy-preview' } };
  const open = ctx => { assert.equal(ctx, context); return store; };
  const query = (args, options) => retrieveAtlas(args, { ...options, open });
  await retrieve(args, { env, fetcher, context, query });
  assert.equal(calls.length, 3);
  for (let i = 0; i < 27; i++) await providerAttempt(store, () => embedding);
  const result = await retrieveAtlas(args, { env, fetcher, context, open });
  assert.equal(result.config.ranking, 'dense');
  assert.equal(calls.length, 5);
  assert.ok(calls.at(-1).url.endsWith('/points/search'));
  await assert.rejects(retrieve(args, { env, fetcher, context, query }), /provider_rate_limited/);
  assert.equal(calls.length, 5);
  assert.equal(store.data.bins[0].attempts, 30);
  assert.equal(store.data.bins[0].blockedBy.minute, 2);
});

test('invalid requests and unconfigured services make no external call', async () => {
  const fetcher = () => { throw new Error('unexpected_external_call'); };
  await assert.rejects(retrieveAtlas({ query: 'x', tier: 99 }, { env, fetcher }), /invalid_tier/);
  await assert.rejects(retrieveAtlas({ query: 'x' }, { env: () => '', fetcher }), /retrieval_not_configured/);
});
