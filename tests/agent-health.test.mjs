import assert from 'node:assert/strict';
import test from 'node:test';
import handler, { config } from '../netlify/functions/agent-health.mjs';
import { health, providerAttempt, siteStore } from '../netlify/retrieval/control.mjs';
import { memory } from './counter-store.mjs';

const at = 1800000000;
const ok = () => ({ usage: { total_tokens: 11 } });
const quiet = { sustained: false, repeatedBlocks: false, partial: false };

test('production shares a strong site store while previews use the deploy store', () => {
  const site = opts => ({ site: true, ...opts });
  const preview = opts => ({ site: false, ...opts });
  for (const context of ['production', 'deploy-preview', 'branch-deploy']) {
    assert.deepEqual(siteStore({ deploy: { context } }, site, preview),
      { site: context === 'production', name: 'algonow-spend-v1', consistency: 'strong' });
  }
  assert.throws(() => siteStore({}, site, preview), /admission_unavailable/);
});

test('health has no request inputs and reveals only booleans on failed and initial reads', async () => {
  assert.equal(config.path, '/api/agent-health');
  const url = 'https://example.test/api/agent-health';
  const post = await handler(new Request(url, { method: 'POST' }), {});
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('cache-control'), 'no-store');
  const response = await handler(new Request(url + '?key=ignore'), {});
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const payload = await response.json();
  assert.ok(Math.abs(payload.checkedAt - Date.now()/1000) < 2);
  assert.deepEqual(payload, { schema: 1, site: 9, checkedAt: payload.checkedAt, available: false, initialized: false, signals: quiet });
  const store = memory();
  assert.deepEqual(await health(() => store, at),
    { schema: 1, site: 9, checkedAt: at, available: true, initialized: false, signals: quiet });
  assert.equal(store.version, 0);
});

test('open, failed and unreported requests count as partial without leaking inputs or costs', async () => {
  const store = memory();
  const open = () => store;
  let pending;
  await providerAttempt(store, async () => { pending = await health(open, at); return ok(); }, () => at);
  assert.equal(pending.signals.partial, true);
  assert.equal((await health(open, at)).signals.partial, false);
  await assert.rejects(providerAttempt(store, () => { throw Error('provider failed'); }, () => at));
  await providerAttempt(store, () => ({ usage: { total_tokens: 'not a count' } }), () => at);
  assert.equal(store.data.bins[0].partial, 2);
  assert.deepEqual(await health(open, at), { schema: 1, site: 9, checkedAt: at, available: true,
    initialized: true, signals: { ...quiet, partial: true } });
  assert.deepEqual((await health(open, at + 3600)).signals, quiet);
});

test('the live policy shares rolling 30, 180 and 720 ceilings and reports sustained use and repeated blocks', async () => {
  const store = memory();
  let calls = 0;
  const run = when => providerAttempt(store, () => { calls++; return ok(); }, () => when);
  for (let hour = 0; hour < 4; hour++) {
    const start = at + 3600 * hour;
    for (let minute = 0; minute < 6; minute++) {
      for (let k = 0; k < 30; k++) await run(start + minute * 60);
    }
    await assert.rejects(run(start + 300), /provider_rate_limited/);
    await assert.rejects(run(start + 360), /provider_rate_limited/);
    await assert.rejects(run(start + 420), /provider_rate_limited/);
    assert.deepEqual((await health(() => store, start + 420)).signals,
      { sustained: true, repeatedBlocks: true, partial: false });
  }
  await assert.rejects(run(at + 14400), /provider_rate_limited/);
  assert.equal(store.data.bins.at(-1).blockedBy.day, 1);
  assert.equal(calls, 720);
  await run(at + 86400);
  assert.equal(calls, 721);
});
