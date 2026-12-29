import { mediaUrl } from '../config/media.js';

// The original two-voice releases remain immutable. Only a verified suffix
// can become the playback source for a recording with a spoken preamble.
export function needsNarrationRange(manifest) {
  return Boolean(manifest?.playback || manifest?.segments?.[0]?.id?.endsWith('.00-disclosure'));
}

export function narrationRange(manifest, voice) {
  const track = manifest?.tracks?.[voice];
  const proof = manifest?.playback;
  const range = proof?.tracks?.[voice];
  if (!track || !proof || !range
    || proof.release_sha256 !== manifest.release_sha256
    || range.original_sha256 !== track.sha256
    || !/^[a-f0-9]{64}$/.test(range.sha256)
    || !Number.isSafeInteger(track.bytes)
    || !Number.isSafeInteger(range.cut_bytes)
    || range.cut_bytes <= 0 || range.cut_bytes >= track.bytes) {
    throw new Error('No verified recording range for this voice');
  }
  return {
    first: range.cut_bytes,
    total: track.bytes,
    sha256: range.sha256,
  };
}

export function playbackUrl(manifest, voice, mediaBaseUrl) {
  if (!needsNarrationRange(manifest)) {
    return mediaUrl(manifest.tracks[voice].object_key, mediaBaseUrl);
  }
  const { sha256 } = narrationRange(manifest, voice);
  return `/assets/lessons/${sha256}.mp3`;
}

export async function fetchNarrationRange(manifest, voice, url, signal, request = fetch) {
  const { first, total, sha256 } = narrationRange(manifest, voice);
  const response = await request(url, {
    headers: { Range: `bytes=${first}-${total - 1}` },
    credentials: 'omit',
    redirect: 'error',
    signal,
  });
  const span = response.headers.get('content-range');
  if (response.status !== 206 || response.headers.get('content-type') !== 'audio/mpeg'
    || span !== `bytes ${first}-${total - 1}/${total}`) {
    throw new Error('Unexpected narration response');
  }
  const audio = await response.arrayBuffer();
  if (audio.byteLength !== total - first) throw new Error('Incomplete narration');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', audio));
  const actual = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
  if (actual !== sha256) throw new Error('Narration integrity check failed');
  return new Blob([audio], { type: 'audio/mpeg' });
}
