// One private, durable store and one fixed policy.key for all credentials and
// instances of a paid boundary. Reserve before EACH physical provider attempt.
// Never forward receipts, request data or credentials to the status endpoint.
const windows = { minute: 60, hour: 3600, day: 86400 }
const names = Object.keys(windows)
const span = 10 // A bucket survives until its last event expires, at most 9 s extra.
const retained = 24
const safe = x => Number.isSafeInteger(x) && x >= 0
const timestamp = x => safe(x) && x <= 253402300799 // UTC through 9999, reject Date.now() milliseconds
const validId = x => typeof x === 'string' && /^[a-f0-9-]{36}$/.test(x)
function check(ok) {
  if (!ok) throw new Error('unavailable')
}
function settings(p) {
  const { sustainedMinutes = 5, sustainedAttempts = 10, repeatedBlocks = 3 } = p
  check(names.every(k => safe(p[k])))
  check([sustainedMinutes, sustainedAttempts, repeatedBlocks].every(x => safe(x) && x > 0))
  return { sustainedMinutes, sustainedAttempts, repeatedBlocks }
}
function bucket(t) {
  return { t, attempts: 0, pending: [], partial: 0, unpriced: 0, tokens: 0, nanoUsd: 0,
    blockedBy: { minute: 0, hour: 0, day: 0 } }
}

// Validate on both read and write. Missing, stale or malformed state cannot
// establish admission. A genuinely new key still needs an atomic first write.
function inspect(s, now) {
  check(s.v === 1 && safe(s.seq) && Array.isArray(s.recent) && s.recent.length === Math.min(s.seq, retained))
  check(s.recent.every(validId) && new Set(s.recent).size === s.recent.length)
  check([s.lastAttempt, s.lastBlocked].every(t => t === null || timestamp(t)))
  const latest = Math.max(s.lastAttempt ?? 0, s.lastBlocked ?? 0)
  check(latest - now <= 5 && Array.isArray(s.bins) && s.bins.length <= 8641)
  let previous = -1, operations = 0
  const pending = new Set()
  for (const b of s.bins) {
    check(safe(b.t) && Math.floor(b.t / span) > previous && b.t <= latest)
    previous = Math.floor(b.t / span)
    check([b.attempts, b.partial, b.unpriced, b.tokens, b.nanoUsd, ...names.map(k => b.blockedBy[k])].every(safe))
    check(Array.isArray(b.pending) && b.pending.length <= b.unpriced && b.unpriced <= b.attempts)
    check(b.partial <= b.attempts - b.pending.length)
    const denied = names.reduce((n, k) => n + b.blockedBy[k], 0)
    check(b.attempts + denied > 0)
    if (b.attempts) check(s.lastAttempt !== null && previous <= Math.floor(s.lastAttempt / span))
    if (denied) check(s.lastBlocked !== null && previous <= Math.floor(s.lastBlocked / span))
    operations += b.attempts + denied + (b.attempts - b.pending.length)
    for (const id of b.pending) {
      check(validId(id) && !pending.has(id))
      pending.add(id)
    }
  }
  check(pending.size <= 4096 && operations <= s.seq && (s.seq === 0 ? s.bins.length === 0 : s.bins.at(-1)?.t === latest))
  return Math.max(now, latest)
}
function totals(bins, cutoff) {
  const { t, ...sum } = bucket(0)
  sum.pending = 0
  const active = new Set()
  for (const b of bins) {
    if (b.t <= cutoff) continue
    if (b.attempts) active.add(Math.floor(b.t / 60))
    for (const k of ['attempts', 'partial', 'unpriced', 'tokens', 'nanoUsd']) sum[k] += b[k]
    sum.pending += b.pending.length
    for (const k of names) sum.blockedBy[k] += b.blockedBy[k]
  }
  sum.blocked = names.reduce((n, k) => n + sum.blockedBy[k], 0)
  check(Object.values(sum).every(x => x === sum.blockedBy || safe(x)))
  return { ...sum, activeMinutes: active.size }
}
async function read(store, key, now) {
  check(timestamp(now) && typeof key === 'string' && key.trim() && key.length <= 256)
  const entry = await store.getWithMetadata(key, { type: 'json', consistency: 'strong' })
  if (entry !== null) check(typeof entry.etag === 'string' && entry.etag.trim() && entry.etag !== '*')
  const s = entry === null
    ? { v: 1, seq: 0, recent: [], lastAttempt: null, lastBlocked: null, bins: [] }
    : structuredClone(entry.data)
  check(entry === null || s.seq > 0)
  const at = inspect(s, now)
  return { s, at, etag: entry?.etag }
}

// The SDK can retry a PUT whose response was lost. A short journal of random
// operation nonces makes conflicts distinguishable from our own committed PUT.
// Confirm the exact write by strong read, even on modified:true. Never retry
// across a gap larger than the journal, which could double-count the operation.
async function change(store, key, now, apply) {
  const id = crypto.randomUUID()
  let current = await read(store, key, now)
  for (let i = 0; i < 12; i++) {
    const { s, at, etag } = current
    s.bins = s.bins.filter(b => b.t > at - windows.day)
    const result = apply(s, at, id)
    if (result.recorded === false) return result
    s.seq++
    s.recent.push(id)
    s.recent = s.recent.slice(-retained)
    inspect(s, at)
    totals(s.bins, -1)
    const write = await store.setJSON(key, s, etag ? { onlyIfMatch: etag } : { onlyIfNew: true })
    check(typeof write?.modified === 'boolean')
    current = await read(store, key, now)
    const offset = current.s.seq - s.seq
    check(offset >= 0 && offset < retained)
    if (current.s.recent.at(-1 - offset) === id) return result
    check(!write.modified)
  }
  throw new Error('unavailable')
}

export async function reserve(store, policy, nowSeconds) {
  try {
    settings(policy)
    const { key } = policy
    return await change(store, key, nowSeconds, (s, at, id) => {
      const reason = names.find(k => totals(s.bins, at - windows[k]).attempts >= policy[k])
      if (!s.bins.length || Math.floor(s.bins.at(-1).t / span) !== Math.floor(at / span)) s.bins.push(bucket(at))
      const b = s.bins.at(-1)
      b.t = at
      if (reason) {
        b.blockedBy[reason]++
        s.lastBlocked = at
        return { allowed: false, reason }
      }
      s.lastAttempt = at
      b.attempts++
      b.unpriced++
      b.pending.push(id)
      return { allowed: true, reason: 'ok', receipt: { key, id } }
    })
  } catch {
    return { allowed: false, reason: 'unavailable' }
  }
}

// Attribute usage to admission time. Failure, missing prices and incomplete
// responses never release quota. Supply only nonnegative integer estimates.
export async function complete(store, receipt, usage, nowSeconds) {
  try {
    const { key, id } = receipt
    const { tokens, nanoUsd, partial = false } = usage
    check(validId(id) && typeof partial === 'boolean')
    check([tokens, nanoUsd].every(x => x == null || safe(x)))
    return await change(store, key, nowSeconds, s => {
      const b = s.bins.find(b => b.pending.includes(id))
      if (!b) return { recorded: false, reason: 'not_pending' }
      b.pending.splice(b.pending.indexOf(id), 1)
      b.tokens += tokens ?? 0
      b.nanoUsd += nanoUsd ?? 0
      if (partial || (tokens == null && nanoUsd == null)) b.partial++
      if (nanoUsd != null && !partial) b.unpriced--
      return { recorded: true, reason: 'ok' }
    })
  } catch {
    return { recorded: false, reason: 'unavailable' }
  }
}

export async function status(store, policy, nowSeconds) {
  try {
    const { sustainedMinutes, sustainedAttempts, repeatedBlocks } = settings(policy)
    const { s, at, etag } = await read(store, policy.key, nowSeconds)
    const counts = Object.fromEntries(names.map(k => [k, totals(s.bins, at - windows[k])]))
    const h = counts.hour
    return {
      available: true, initialized: Boolean(etag), lastAttempt: s.lastAttempt, lastBlocked: s.lastBlocked,
      ...counts,
      signals: {
        sustained: h.activeMinutes >= sustainedMinutes && h.attempts >= sustainedAttempts,
        repeatedBlocks: h.blocked >= repeatedBlocks, unpriced: h.unpriced > 0, partial: h.partial > 0,
      },
    }
  } catch {
    return { available: false }
  }
}
