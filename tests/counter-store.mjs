import assert from 'node:assert/strict';

// The Netlify Blobs v10 JSON contract. Async calls can interleave.
export function memory(keyName = 'reference') {
  return {
    version: 0, data: null,
    async getWithMetadata(key, opts) {
      assert.equal(key, keyName)
      assert.deepEqual(opts, { type: 'json', consistency: 'strong' })
      return this.data === null ? null : { etag: String(this.version), data: structuredClone(this.data), metadata: {} }
    },
    async setJSON(key, data, cond) {
      assert.equal(key, keyName)
      if (cond.onlyIfNew ? this.version !== 0 : cond.onlyIfMatch !== String(this.version)) return { modified: false }
      assert.deepEqual(cond, this.version ? { onlyIfMatch: String(this.version) } : { onlyIfNew: true })
      this.data = structuredClone(data)
      return { modified: true, etag: String(++this.version) }
    },
  }
}
