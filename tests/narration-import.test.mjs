import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { checkPage, indexReceipts, readResponse } from '../scripts/narration/import-reviewed-responses.mjs';
import { buildPilotPlan } from '../scripts/narration/release-contract.mjs';
import { buildReviewArtifact, sha256 } from '../scripts/narration/puzzle-narration-pipeline.mjs';

const plan = buildPilotPlan();
const page = {
  slug: plan.slug, source_sha256: plan.sourceHash, recipe_sha256: plan.recipeHash,
  release_sha256: plan.releaseHash, approval_sha256: buildReviewArtifact(plan).approval_sha256,
  requests: plan.requests,
};

test('the reviewed speech must match the title-first plan down to request order', () => {
  checkPage(page, plan);
  for (const field of ['source_sha256', 'recipe_sha256', 'release_sha256', 'approval_sha256']) {
    assert.throws(() => checkPage({ ...page, [field]: sha256('changed') }, plan));
  }
  assert.throws(() => checkPage({ ...page, requests: page.requests.slice(1) }, plan));
});

test('ledger import pins voice, text, release, cache location, length and every audio byte', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'algonow-offline-test-'));
  const request = plan.requests[0];
  const requestKey = sha256(JSON.stringify(['algonow.net', 1, 'MP3', 'en-US-Chirp3-HD-Aoede', request.text]));
  const file = path.join(temp, requestKey + '.mp3');
  const body = Buffer.from('example');
  const row = {
    slug: plan.slug, slot: 'aoede', index: 1, release_sha256: plan.releaseHash,
    request_key: requestKey, sha256: request.sha256, bytes: body.length,
    audio_sha256: sha256(body), path: file,
  };
  const read = data => readResponse(temp, plan, 'aoede', request, data);
  try {
    fs.writeFileSync(file, body);
    assert.deepEqual(read(row), body);
    assert.throws(() => indexReceipts([row, row]));
    assert.throws(() => read(undefined));
    for (const field of Object.keys(row)) assert.throws(() => read({ ...row, [field]: 'other' }));
    assert.throws(() => readResponse(temp, plan, 'algieba', request, { ...row, slot: 'algieba' }));
    assert.throws(() => readResponse(path.dirname(temp), plan, 'aoede', request, row));
    fs.writeFileSync(file, Buffer.from('changed'));
    assert.throws(() => read(row));
  } finally {
    fs.rmSync(file, { force: true });
    fs.rmdirSync(temp);
  }
});
