import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchNarrationRange, narrationRange, needsNarrationRange, playbackUrl } from '../../src/lib/narrationRange.js';
import { mediaUrl } from '../../src/config/media.js';
import {
  ROOT, assertPublicManifest, buildInstalledPlanForSlug, buildPlanForSlug, defaultReceiptPath,
  publicationIdentity, publicManifestPath, receiptObjectsForManifest, stableJson, writeFileAtomic,
} from './release-contract.mjs';

const json = file => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
const digest = data => createHash('sha256').update(data).digest('hex');
const ranges = json('src/data/narration-ranges.json');
const cache = path.join(ROOT, 'build', 'narration', 'lesson-audio');

function bind(manifest, slug) {
  if (!needsNarrationRange(manifest)) return manifest;
  const playback = ranges[slug];
  const bound = { ...manifest, playback };
  for (const voice of ['aoede', 'algieba']) narrationRange(bound, voice);
  return bound;
}

// Both delivery modes must match the same two-voice publication contract.
// An archived release can satisfy a new plan only if its verified suffix
// contains precisely the authored text and segments of the current plan.
export async function verifyPlaybackEdition(original, plan) {
  const { slug } = plan;
  const archived = needsNarrationRange(original);
  const installed = archived ? await buildInstalledPlanForSlug(slug) : plan;
  assertPublicManifest(original, installed);
  const manifest = bind(original, slug);
  if (archived) {
    assert.equal(manifest.playback.source_sha256, plan.sourceHash, slug);
    assert.equal(manifest.playback.source_characters, plan.charactersPerVoice, slug);
    assert.deepEqual(plan.segments, original.segments.slice(1), slug);
  }
  const receipt = json(defaultReceiptPath(slug));
  const expected = publicationIdentity(receiptObjectsForManifest(original));
  assert.deepEqual(publicationIdentity(receipt.objects), expected, slug);
  assert.equal(receipt.publication_sha256, digest(stableJson(expected)), slug);
  assert.equal(receipt.cloudfront_distribution_domain, 'd1odatz89tx6pl.cloudfront.net');
  return { manifest, installed, receipt };
}

export async function planForClassification(original, plan) {
  if (!needsNarrationRange(original)) return plan;
  // Edited text is a new release. A damaged proof for unchanged text must
  // fail verification before a paid request can be made.
  if (stableJson(original.segments.slice(1)) !== stableJson(plan.segments)) return plan;
  return (await verifyPlaybackEdition(original, plan)).installed;
}

async function inventory(direct = []) {
  const rows = [];
  for (const name of fs.readdirSync(path.join(ROOT, 'src/data/narration'))) {
    if (!name.endsWith('.json')) continue;
    const slug = name.slice(0, -5);
    const original = json(publicManifestPath(slug));
    const plan = await buildPlanForSlug(slug);
    const { manifest, receipt } = await verifyPlaybackEdition(original, plan);
    if (!needsNarrationRange(original)) {
      direct.push(manifest);
      continue;
    }
    for (const voice of ['aoede', 'algieba']) {
      const url = mediaUrl(manifest.tracks[voice].object_key, 'https://' + receipt.cloudfront_distribution_domain);
      const asset = playbackUrl(manifest, voice).slice(1);
      const proof = narrationRange(manifest, voice);
      rows.push({ manifest, voice, url, asset, proof });
    }
  }
  return rows;
}

function valid(file, proof) {
  return fs.existsSync(file) && fs.statSync(file).size === proof.total - proof.first
    && digest(fs.readFileSync(file)) === proof.sha256;
}

async function prepare({ manifest, voice, url, asset, proof }) {
  const file = path.join(cache, path.basename(asset));
  if (valid(file, proof)) return file;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const clip = await fetchNarrationRange(manifest, voice, url, AbortSignal.timeout(60_000));
      writeFileAtomic(file, Buffer.from(await clip.arrayBuffer()));
      assert(valid(file, proof), asset);
      return file;
    } catch (error) {
      if (attempt === 3) throw new Error('Cannot verify ' + asset, { cause: error });
      await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
    }
  }
}

export async function materialize({ out = path.join(ROOT, 'dist'), check = false } = {}) {
  const direct = [];
  const rows = await inventory(direct);
  const count = rows.length;
  if (check) {
    const files = fs.readdirSync(path.join(out, 'assets', 'lessons')).sort();
    assert.deepEqual(files, rows.map(row => path.basename(row.asset)).sort());
    const chunks = fs.readdirSync(path.join(out, 'assets'));
    const chunkFor = manifest => {
      const slug = manifest.content_id.slice('puzzle:'.length);
      const file = chunks.find(name => name.startsWith('narration-' + slug + '-') && name.endsWith('.js'));
      assert(file, 'Missing narration chunk for ' + slug);
      return fs.readFileSync(path.join(out, 'assets', file), 'utf8');
    };
    for (const { manifest, proof } of rows) {
      assert(chunkFor(manifest).includes(proof.sha256), 'Missing verified MP3 for ' + manifest.content_id);
    }
    for (const manifest of direct) {
      const code = chunkFor(manifest);
      assert(!code.includes('cut_bytes'), 'Unexpected trim for ' + manifest.content_id);
      for (const track of Object.values(manifest.tracks)) {
        assert(code.includes(track.object_key) && code.includes(track.sha256), manifest.content_id);
      }
    }
  }
  if (!check) {
    fs.mkdirSync(path.join(out, 'assets', 'lessons'), { recursive: true });
    fs.mkdirSync(cache, { recursive: true });
  }
  // A cold checkout retrieves only the approved public ranges. Warm builds
  // reuse the ignored cache after checking every digest again.
  const workers = Array.from({ length: 6 }, async () => {
    while (rows.length) {
      const row = rows.pop();
      const dist = path.join(out, row.asset);
      if (!check) fs.copyFileSync(await prepare(row), dist);
      assert(valid(dist, row.proof), 'Missing or invalid lesson recording ' + row.asset);
    }
  });
  await Promise.all(workers);
  console.log('Verified ' + count + ' lesson assets and ' + direct.length * 2 + ' direct recording references');
}

// Ship the selected track as a native same-origin asset. No position-based
// skip or runtime fallback to the longer recording can expose the preamble.
export function playbackRangesPlugin() {
  return {
    name: 'verified-narration-ranges',
    enforce: 'pre',
    transform(code, id) {
      const match = id.replaceAll('\\', '/').match(/\/src\/data\/narration\/([a-z0-9-]+)\.json$/);
      if (!match) return null;
      const manifest = JSON.parse(code);
      if (!needsNarrationRange(manifest)) return null;
      return { code: JSON.stringify(bind(manifest, match[1])), map: null };
    },
    async writeBundle(options) {
      await materialize({ out: options.dir });
    },
    async configureServer(server) {
      const files = new Map((await inventory()).map(row => ['/' + row.asset, row]));
      server.middlewares.use(async (req, res, next) => {
        const row = files.get(req.url?.split('?')[0]);
        if (!row) return next();
        try {
          const file = await prepare(row);
          req.url = '/' + path.relative(ROOT, file).replaceAll('\\', '/');
          next();
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await materialize({ check: process.argv.includes('--check') });
}
