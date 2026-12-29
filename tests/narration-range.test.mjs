import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { needsNarrationRange, narrationRange, fetchNarrationRange, playbackUrl } from '../src/lib/narrationRange.js';
import { classifyPuzzleNarration } from '../scripts/narration/puzzle-narration-pipeline.mjs';
import { playbackRangesPlugin, planForClassification, verifyPlaybackEdition } from '../scripts/narration/playback-ranges.mjs';
import { buildPlanForSlug } from '../scripts/narration/release-contract.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const body = Buffer.from('lesson');
const file = Buffer.from('prefixlesson');
const manifest = {
  release_sha256: hash('test'),
  segments: [{ id: 'test.00-disclosure' }],
  tracks: { aoede: { bytes: file.length, sha256: hash(file) } },
  playback: {
    release_sha256: hash('test'),
    tracks: { aoede: { original_sha256: hash(file), cut_bytes: 6, sha256: hash(body) } },
  },
};
const url = 'https://media.example.test/track.mp3';

test('only verified speech is playable from a new immutable asset', async () => {
  const blob = await fetchNarrationRange(manifest, 'aoede', url, undefined, async (source, options) => {
    assert.equal(source, url);
    assert.deepEqual(options.headers, { Range: 'bytes=6-11' });
    assert.equal(options.credentials, 'omit');
    return new Response(body, { status: 206, headers: { 'content-type': 'audio/mpeg', 'content-range': 'bytes 6-11/12' } });
  });
  assert.equal(blob.type, 'audio/mpeg');
  assert.equal(playbackUrl(manifest, 'aoede', 'https://media.example.test'), '/assets/lessons/' + hash(body) + '.mp3');
  assert.deepEqual(Buffer.from(await blob.arrayBuffer()), body);
  assert.equal(needsNarrationRange({ segments: [{ id: 'example.01-puzzle' }] }), false);
  assert.equal(needsNarrationRange({ ...manifest, playback: undefined }), true);
  assert.throws(() => narrationRange({ ...manifest, playback: undefined }, 'aoede'));
  assert.throws(() => narrationRange({ ...manifest, release_sha256: hash('other') }, 'aoede'));
  assert.throws(() => narrationRange(manifest, 'algieba'));
});

test('a full response, wrong range, truncation or equal-size mutation fails closed', async () => {
  for (const [data, status, span] of [
    [file, 200], [body, 206, 'bytes 0-5/12'], [body.subarray(1), 206, 'bytes 6-11/12'],
    [Buffer.from('foobar'), 206, 'bytes 6-11/12'],
  ]) {
    await assert.rejects(fetchNarrationRange(manifest, 'aoede', url, undefined, async () => new Response(data, {
      status,
      headers: { 'content-type': 'audio/mpeg', ...(span ? { 'content-range': span } : {}) },
    })));
  }
});

test('a new title-first release ignores the previous edition’s archived cuts', () => {
  const direct = {
    segments: [{ id: 'test.01-puzzle' }],
    tracks: { aoede: { object_key: 'fresh/aoede.mp3' }, algieba: { object_key: 'fresh/algieba.mp3' } },
  };
  const plugin = playbackRangesPlugin();
  assert.equal(plugin.transform(JSON.stringify(direct), '/src/data/narration/test.json'), null);
  for (const voice of Object.keys(direct.tracks)) {
    assert.equal(playbackUrl(direct, voice, 'https://media.example.test'), 'https://media.example.test/fresh/' + voice + '.mp3');
  }
});

test('every published edition matches the authored text and leaves no pending speech', async () => {
  const plugin = playbackRangesPlugin();
  const dir = new URL('../src/data/narration/', import.meta.url);
  const { readdirSync } = await import('node:fs');
  for (const name of readdirSync(dir).filter(name => name.endsWith('.json'))) {
    const slug = name.slice(0, -5);
    const raw = readFileSync(new URL(name, dir), 'utf8');
    const original = JSON.parse(raw);
    const fresh = await buildPlanForSlug(slug);
    assert.equal(fresh.segments.some(s => s.id.endsWith('.00-disclosure')), false);
    await verifyPlaybackEdition(original, fresh);
    const plan = await planForClassification(original, fresh);
    const state = classifyPuzzleNarration({ plan, publishedManifest: original });
    assert.equal(state.classification, 'published-current', slug);
    assert.equal(state.pendingRequestCount, 0, slug);
    if (!needsNarrationRange(original)) continue;
    const changed = { ...fresh, segments: fresh.segments.slice(1) };
    assert.equal(await planForClassification(original, changed), changed);
    await assert.rejects(planForClassification({ ...original, release_sha256: hash('bad') }, fresh));
    const { code } = plugin.transform(raw, '/src/data/narration/' + name);
    const delivered = JSON.parse(code);
    assert.equal(delivered.playback.source_sha256, fresh.sourceHash, slug);
    assert.equal(delivered.playback.source_characters, fresh.charactersPerVoice, slug);
    assert.deepEqual(fresh.segments, original.segments.slice(1), slug);
    for (const voice of ['aoede', 'algieba']) {
      const proof = narrationRange(delivered, voice);
      assert.notEqual(proof.sha256, original.tracks[voice].sha256, slug);
    }
  }
});
