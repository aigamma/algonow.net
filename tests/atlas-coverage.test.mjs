import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { ALIAS, DIM, MODEL } from '../netlify/retrieval/atlas.mjs';
import { validateSummary } from '../netlify/retrieval/coverage.mjs';
import { auditAtlas, manifest, matchPoint, pointId } from '../netlify/retrieval/reuse.mjs';
import { checkAllowance, runIngestion } from '../scripts/atlas-ingest.mjs';
import { buildRecords } from '../scripts/embed-atlas.mjs';
import readCoverage from '../netlify/functions/atlas-coverage.mjs';
import deployed from '../netlify/functions/deploy-succeeded.mjs';

test('deployment and summary bundles have no path to paid embedding or reranking', async () => {
  for (const handler of ['deploy-succeeded', 'atlas-coverage', 'agent-health']) {
    const built = await build({ entryPoints: ['netlify/functions/' + handler + '.mjs'],
      platform: 'node', format: 'esm', bundle: true, packages: 'external', write: false, metafile: true });
    assert.ok(!Object.keys(built.metafile.inputs).some(name => name.endsWith('/atlas.mjs')));
    assert.doesNotMatch(built.outputFiles[0].text, /api\.voyageai\.com|VOYAGE_API_KEY|\/v1\/rerank/);
    if (handler !== 'deploy-succeeded') assert.doesNotMatch(built.outputFiles[0].text, /QDRANT_API_KEY|\.fly\.dev/);
  }
});

const sha = text => createHash('sha256').update(text).digest('hex');
const record = (i, text = 'entry ' + i) => ({ id: 'test-' + i, text, hash: sha(text) });
const point = r => ({
  id: pointId(r.id), vector: Array(DIM).fill(0.25),
  payload: { entry_id: r.id, content_sha256: r.hash, text: r.text, embedding_model: MODEL, generation: 'a'.repeat(64) },
});
const url = 'https://algonow-qdrant.fly.dev';
const key = 'fixture';
const rows = [record(1), record(2), record(3), record(4)];
function fixture(records, behavior = {}) {
  const calls = [];
  let aliasReads = 0;
  const fetcher = async (address, options) => {
    calls.push(address.pathname);
    assert.equal(address.origin, url);
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers['api-key'], key);
    assert.equal(options.signal.aborted, false);
    let result;
    if (address.pathname === '/aliases') {
      assert.equal(options.method, 'GET');
      const prefix = ++aliasReads > 1 && behavior.moved ? 'b' : 'a';
      result = { aliases: [{ alias_name: ALIAS, collection_name: ALIAS + '_' + prefix.repeat(16) }] };
    } else {
      assert.equal(address.pathname, '/collections/' + ALIAS + '/points');
      assert.equal(options.method, 'POST');
      const body = JSON.parse(options.body);
      assert.equal(body.with_vector, true);
      assert.ok(body.ids.length <= 128);
      result = records.filter(r => body.ids.includes(pointId(r.id))).map(point).reverse();
      if (behavior.edit) behavior.edit(result);
    }
    return Response.json({ status: 'ok', result });
  };
  return { url, key, fetcher, calls };
}

test('compare stored text and actual vectors, keeping only aggregate counts and integer planning bounds', async () => {
  const f = fixture([rows[0], record(2, 'older'), rows[3]], { edit: pts => { pts[0].vector = []; } });
  const result = await auditAtlas(manifest(rows), f);
  assert.deepEqual(result, { schema: 1, at: result.at, total: 4, reusable: 1, changed: 1,
    missing: 1, unusable: 1, fullTokens: 540, pendingTokens: 405 });
  assert.equal(f.calls.length, 3);
  assert.equal(validateSummary({ ...result, pendingTokens: 0 }), null);
  assert.equal(validateSummary({ ...result, reusable: 2 }), null);
  assert.equal(validateSummary({ ...result, total: Infinity }), null);
  assert.equal(JSON.stringify(result).includes('test-'), false);
});

test('model, text, entry identity, zero, nonfinite and short vectors cannot pass on a matching hash', () => {
  const p = point(rows[0]);
  for (const change of [{ embedding_model: 'other' }, { text: 'different' }, { entry_id: 'wrong' }]) {
    assert.equal(matchPoint({ ...p, payload: { ...p.payload, ...change } }, rows[0]), 'unusable');
  }
  for (const vector of [[], Array(DIM).fill(0), Array(DIM).fill(Infinity)]) {
    assert.equal(matchPoint({ ...p, vector }, rows[0]), 'unusable');
  }
  assert.throws(() => manifest([{ ...rows[0], text: 'different' }]), /record_hash_mismatch/);
});

test('duplicate, unrequested, mixed or unstable responses cannot become an assessment', async () => {
  for (const edit of [pts => pts.push(pts[0]), pts => pts.push(point(record(9))),
    pts => { pts[0].payload.generation = 'a'.repeat(16) + 'f'.repeat(48); }]) {
    await assert.rejects(auditAtlas(manifest(rows), fixture(rows, { edit })), /unexpected_point|inconsistent_generation/);
  }
  await assert.rejects(auditAtlas(manifest(rows), fixture(rows, { moved: true })), /active_alias_changed/);
  await assert.rejects(auditAtlas(manifest(rows), { ...fixture(rows), url: 'https://unexpected.invalid' }), /invalid_atlas_settings/);
  const f = fixture(rows, { edit: () => { throw new Error('read_failed'); } });
  await assert.rejects(auditAtlas(manifest(rows), f), /read_failed/);
});

test('the full atlas can be audited without a model, a mutable request or a writer', async () => {
  const records = buildRecords();
  const mock = fixture(records);
  const audit = await runIngestion(records, { argv: ['--verify-reuse'],
    env: { QDRANT_URL: url, QDRANT_API_KEY: key }, fetcher: mock.fetcher });
  assert.equal(audit.reusable, records.length);
  assert.equal(audit.pendingTokens, 0);
  assert.equal(mock.calls.length, 2 + Math.ceil(records.length / 128));
  assert.equal(audit.fullTokens, records.reduce((sum, r) => sum + Buffer.byteLength(r.text) + 128, 0));
});

test('incremental limits can reject an entire run before any write, cache update or embedding', async () => {
  const env = { QDRANT_URL: url, QDRANT_API_KEY: key, VOYAGE_API_KEY: 'unused' };
  for (const args of [['--max-embeddings', '2'], ['--max-new-tokens', '404']]) {
    const f = fixture([rows[0]]);
    await assert.rejects(runIngestion(rows, { argv: ['--i-am-paying', ...args], env, fetcher: f.fetcher }), /incremental_budget_exceeded/);
    assert.equal(f.calls.length, 3);
  }
  await assert.rejects(runIngestion(rows, { argv: ['--verify-reuse', '--i-am-paying'], env }), /incompatible_ingestion_modes/);
  const limits = { embeddings: 3, tokens: 405 };
  assert.doesNotThrow(() => checkAllowance(3, 405, limits));
  assert.throws(() => checkAllowance(4, 405, limits));
  assert.throws(() => checkAllowance(3, 406, limits));
});

test('only a matched production deploy may run the comparison, and the public endpoint serves stored counts only', async () => {
  const event = { json: async () => ({ payload: { id: 'one' } }) };
  await deployed(event, { deploy: { id: 'one', context: 'deploy-preview' } });
  await deployed(event, { deploy: { id: 'two', context: 'production' } });
  const req = new Request('https://algonow.net/api/atlas-coverage');
  const summary = await auditAtlas(manifest(rows), fixture(rows));
  const read = value => () => ({ get: async () => value });
  const response = await readCoverage(req, {}, read({ ...summary, url: 'private', extra: 'private' }));
  assert.deepEqual(await response.json(), summary);
  assert.equal((await readCoverage(req, {}, read(null))).status, 503);
  assert.equal((await readCoverage(req, {}, read({ ...summary, missing: 8 }))).status, 503);
  assert.equal((await readCoverage(new Request(req, { method: 'POST' }), {}, read(null))).status, 405);
  const config = readFileSync('netlify.toml', 'utf8');
  assert.match(config, /deploy-succeeded[\s\S]+build\/atlas-manifest\.json/);
});
