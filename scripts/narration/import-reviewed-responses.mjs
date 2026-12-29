// Offline adapter for receipts from the portfolio speech ledger. The only
// operations here are local verification, native assembly and persistence.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ROOT, TRACK_IDS, assertSlug, buildPlanForSlug, loadLocalRelease,
} from './release-contract.mjs';
import {
  APPROVED_BILLING_PROJECT, PUZZLE_NARRATION_VOICES, acquireGenerationLock,
  analyzeMp3WithFfmpeg, assembleNarrationRequestParts, assertFfmpegAvailable,
  buildReviewArtifact, finalizeLocalRelease, persistGeneratedRequestPart,
  persistGeneratedTrack, sha256, summarizeNarrationAttemptJournal, validateMp3Audio,
} from './puzzle-narration-pipeline.mjs';

function pinnedJson(file, digest) {
  const bytes = fs.readFileSync(file);
  assert.equal(sha256(bytes), digest, 'Private file differs from the reviewed hash');
  return JSON.parse(bytes);
}

function key(slug, slot, index) {
  return JSON.stringify([slug, slot, index]);
}

export function indexReceipts(requests) {
  const rows = new Map();
  for (const row of requests) {
    const id = key(row.slug, row.slot, row.index);
    assert(!rows.has(id), 'Duplicate speech receipt ' + id);
    rows.set(id, row);
  }
  return rows;
}

export function readResponse(cache, plan, slot, request, row) {
  const id = key(plan.slug, slot, request.index);
  assert(row && key(row.slug, row.slot, row.index) === id, 'Missing speech receipt ' + id);
  assert.equal(row.release_sha256, plan.releaseHash, id);
  assert.equal(row.sha256, request.sha256, id);
  const voice = PUZZLE_NARRATION_VOICES[slot].voice_id;
  const expected = sha256(JSON.stringify(['algonow.net', 1, 'MP3', voice, request.text]));
  assert.equal(row.request_key, expected, id);
  assert(path.isAbsolute(row.path), id);
  const file = path.join(fs.realpathSync(cache), expected + '.mp3');
  assert.equal(fs.realpathSync(row.path), file, id);
  assert(fs.statSync(file).isFile(), id);
  const bytes = fs.readFileSync(file);
  assert.equal(bytes.length, row.bytes, id);
  assert.equal(sha256(bytes), row.audio_sha256, id);
  return bytes;
}

export function checkPage(page, plan) {
  const { slug } = plan;
  assert.equal(page.slug, slug);
  assert.equal(page.source_sha256, plan.sourceHash, slug);
  assert.equal(page.recipe_sha256, plan.recipeHash, slug);
  assert.equal(page.release_sha256, plan.releaseHash, slug);
  assert.equal(page.approval_sha256, buildReviewArtifact(plan).approval_sha256, slug);
  assert.deepEqual(page.requests, plan.requests, slug);
}

function importPage(plan, rows, cache) {
  const context = { root: ROOT, plan };
  assert.equal(summarizeNarrationAttemptJournal(context).attempt_count, 0,
    plan.slug + ' already has native provider attempts');
  // Reuse the decoder measurements only for identical, verified bytes.
  const measurements = new Map();
  function analyzer(audio) {
    const digest = sha256(audio);
    if (!measurements.has(digest)) measurements.set(digest, analyzeMp3WithFfmpeg(audio));
    return measurements.get(digest);
  }
  const validateAudio = (bytes, options) => validateMp3Audio(bytes, { ...options, analyzer });
  const chosen = new Map();
  // Check both complete recordings before writing any local part.
  for (const slot of TRACK_IDS) {
    const parts = plan.requests.map(request => {
      const id = key(plan.slug, slot, request.index);
      const audio = readResponse(cache, plan, slot, request, rows.get(id));
      validateAudio(audio, { expectedCharacters: request.characters, label: id });
      return { request, audio };
    });
    chosen.set(slot, parts);
  }
  const hashes = {};
  for (const [trackId, responses] of chosen) {
    const options = { ...context, trackId, validateAudio };
    const audio = responses.length === 1 ? responses[0].audio : assembleNarrationRequestParts({
      plan, trackId, analyzer,
      parts: responses.map(part => persistGeneratedRequestPart({ ...options, ...part })),
    });
    hashes[trackId] = persistGeneratedTrack({ ...options, audio }).sha256;
  }
  finalizeLocalRelease({ ...context, validateAudio });
  const { tracks } = loadLocalRelease(context);
  for (const slot of TRACK_IDS) assert.equal(tracks[slot].sha256, hashes[slot], plan.slug);
  return hashes;
}

export async function importResponses([planFile, planHash, receiptFile, receiptHash, cache, ...selection]) {
  assert(cache, 'Supply plan file and hash, responses file and hash, cache directory and optional slugs');
  const reviewed = pinnedJson(planFile, planHash);
  assert.equal(reviewed.site, 'algonow.net');
  assert.equal(reviewed.project, APPROVED_BILLING_PROJECT);
  for (const slot of TRACK_IDS) assert.equal(reviewed.voices[slot], PUZZLE_NARRATION_VOICES[slot].voice_id);
  const rows = indexReceipts(pinnedJson(receiptFile, receiptHash).requests);
  const pages = new Map(reviewed.pages.map(page => [assertSlug(page.slug), page]));
  assert(pages.size && pages.size === reviewed.pages.length, 'Missing or duplicate page');
  const slugs = selection.length ? selection : [...pages.keys()];
  assert.equal(new Set(slugs).size, slugs.length, 'Duplicate selected page');
  const plans = [];
  for (const slug of slugs) {
    assert(pages.has(slug), 'Unreviewed page ' + slug);
    const plan = await buildPlanForSlug(slug);
    checkPage(pages.get(slug), plan);
    plans.push(plan);
  }
  if (!selection.length) {
    assert.equal(rows.size, plans.reduce((n, plan) => n + plan.plannedRequestCount, 0),
      'Wrong number of receipts');
  }
  assertFfmpegAvailable();
  const lock = acquireGenerationLock({ root: ROOT, selection: 'offline-import' });
  try {
    for (const plan of plans) {
      const tracks = importPage(plan, rows, cache);
      console.log(JSON.stringify({ slug: plan.slug, release: plan.releaseHash, tracks }));
    }
  } finally {
    lock.release();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await importResponses(process.argv.slice(2));
}
