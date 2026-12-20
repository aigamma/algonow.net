import test from 'node:test'
import assert from 'node:assert/strict'
import { reserve, complete, status } from '../netlify/retrieval/admission.mjs'
import { memory } from './counter-store.mjs'

const p = { key: 'reference', minute: 2, hour: 3, day: 4 }
const t = 1_800_000_000

test('first read is empty, exact boundaries for isolated events, stale readings stay distinguishable', async () => {
  const store = memory()
  const blank = await status(store, p, t)
  assert.equal(blank.available, true)
  assert.equal(blank.initialized, false)
  assert.equal(blank.lastAttempt, null)
  assert.equal(store.version, 0)
  for (const [dt, reason] of [[0,'ok'],[0,'ok'],[0,'minute'],[60,'ok'],[121,'hour'],[3600,'ok'],[3700,'day']]) {
    assert.equal((await reserve(store, p, t + dt)).reason, reason)
  }
  const r = await status(store, p, t + 3700)
  assert.equal(r.lastAttempt, t + 3600)
  assert.equal(r.lastBlocked, t + 3700)
  assert.equal(r.day.attempts, 4)
  assert.equal(r.hour.attempts, 1)
  assert.deepEqual(r.day.blockedBy, { minute: 1, hour: 1, day: 1 })
  const stale = await status(store, p, t + 90100)
  assert.equal(stale.day.attempts, 0)
  assert.equal(stale.day.blocked, 0)
  assert.equal(stale.initialized, true)
  assert.equal(stale.lastAttempt, t + 3600)
  assert.equal((await reserve(store, p, t + 90100)).allowed, true)
  assert.equal(store.data.bins.length, 1)
})

test('conservative buckets never free capacity early, even across aligned boundaries', async () => {
  for (const [name, window] of [['minute',60], ['hour',3600], ['day',86400]]) {
    const store = memory()
    const policy = { ...p, minute: 5, hour: 5, day: 5, [name]: 2 }
    await reserve(store, policy, t)
    await reserve(store, policy, t + 9)
    for (const dt of [window - 1, window, window + 8]) {
      assert.equal((await reserve(store, policy, t + dt)).reason, name)
    }
    assert.equal((await reserve(store, policy, t + window + 9)).allowed, true)
  }
})

test('all credentials share the cap under simultaneous first writes, completions are single-use', async () => {
  const store = memory()
  const decisions = await Promise.all(Array.from({ length: 10 }, () => reserve(store, p, t)))
  const wins = decisions.filter(r => r.allowed)
  assert.equal(wins.length, 2)
  assert.equal(decisions.filter(r => r.reason === 'minute').length, 8)
  const usage = { tokens: 50, nanoUsd: 19, detail: 'never-serialize-input' }
  const records = await Promise.all(wins.flatMap(r => [1, 2].map(() => complete(store, r.receipt, usage, t + 3))))
  assert.equal(records.filter(r => r.recorded).length, 2)
  const r = await status(store, p, t + 4)
  assert.equal(r.minute.tokens, 100)
  assert.equal(r.minute.nanoUsd, 38)
  assert.equal(r.hour.pending, 0)
  assert.equal(r.signals.unpriced, false)
  assert.equal(r.signals.repeatedBlocks, true)
  assert.equal(JSON.stringify(store.data).includes(usage.detail), false)
  assert.equal(JSON.stringify(r).includes(wins[0].receipt.id), false)
})

test('multi-day rolling limits against exact admission times and an independent window count', async () => {
  const store = memory()
  const policy = { ...p, minute: 2, hour: 5, day: 13 }
  const allowed = []
  let at = t
  for (let i = 0; i < 140; i++) {
    at += [1, 1, 8, 57, 103, 3700, 5011, 2, 5900][i % 9]
    const r = await reserve(store, policy, at)
    assert.notEqual(r.reason, 'unavailable')
    if (r.allowed) allowed.push(at)
    const report = await status(store, policy, at)
    for (const [k, w] of [['minute',60], ['hour',3600], ['day',86400]]) {
      const exact = allowed.filter(x => x > at - w).length
      const upper = allowed.filter(x => x > at - w - 9).length
      assert.ok(exact <= policy[k])
      assert.ok(exact <= report[k].attempts && report[k].attempts <= upper)
    }
  }
  assert.ok(allowed.length > 24)
})

test('distributed below-minute activity, unknown prices and partial costs remain visible', async () => {
  const store = memory()
  const policy = { ...p, minute: 3, hour: 11, day: 15 }
  for (let i = 0; i < 10; i++) {
    const at = t + i * 30
    const { receipt } = await reserve(store, policy, at)
    const usage = i === 0 ? { tokens: 7 } : i === 1 ? { partial: true, nanoUsd: 8 } : { tokens: 2, nanoUsd: 0 }
    if (i !== 9) assert.equal((await complete(store, receipt, usage, at)).recorded, true)
  }
  const r = await status(store, policy, t + 290)
  assert.deepEqual(r.signals, { sustained: true, repeatedBlocks: false, unpriced: true, partial: true })
  assert.equal(r.hour.activeMinutes, 5)
  assert.equal(r.hour.blocked, 0)
  assert.equal(r.hour.unpriced, 3)
  assert.equal(r.hour.partial, 1)
  assert.equal(r.hour.pending, 1)
  assert.equal(r.hour.tokens, 21)
  assert.equal(r.hour.nanoUsd, 8)
  assert.equal((await status(store, { ...policy, sustainedMinutes: 6 }, t + 290)).signals.sustained, false)
  assert.equal((await status(store, policy, t + 3870)).signals.unpriced, false)
})

test('usage belongs to the original attempt, unsuccessful calls also consume quota', async () => {
  const store = memory()
  const a = await reserve(store, p, t)
  const b = await reserve(store, p, t + 10)
  assert.equal((await complete(store, a.receipt, {}, t + 30)).recorded, true)
  assert.equal((await reserve(store, p, t + 31)).reason, 'minute')
  assert.equal((await complete(store, b.receipt, { tokens: 5, nanoUsd: 7 }, t + 100)).recorded, true)
  const r = await status(store, p, t + 100)
  assert.equal(r.minute.nanoUsd, 0)
  assert.equal(r.hour.nanoUsd, 7)
  assert.equal(r.hour.partial, 1)
  const late = await reserve(store, p, t + 200)
  assert.equal((await complete(store, late.receipt, { tokens: 3 }, t + 86600)).reason, 'not_pending')
})

test('conditional write retries and false positive write responses never issue extra permits', async () => {
  const store = memory()
  const put = store.setJSON
  store.setJSON = async (...args) => {
    await put.apply(store, args) // lost reply then SDK retransmits the same conditional body
    return put.apply(store, args)
  }
  const r = await reserve(store, p, t)
  assert.equal(r.reason, 'ok')
  assert.equal((await complete(store, r.receipt, { tokens: 8 }, t)).recorded, true)
  assert.equal((await status(store, p, t)).day.attempts, 1)
  assert.equal((await status(store, p, t)).day.tokens, 8)
  store.setJSON = async () => ({ modified: true, etag: '' })
  assert.equal((await reserve(store, p, t)).reason, 'unavailable')
  assert.equal((await reserve({ ...memory(), setJSON: store.setJSON }, p, t)).allowed, false)
})

test('invalid clock, policy, JSON, failures and ambiguous writes fail closed', async () => {
  const store = memory()
  for (const value of [undefined, -1, NaN, Infinity, 0.1, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal((await reserve(store, { ...p, hour: value }, t)).reason, 'unavailable')
    assert.equal((await reserve(store, p, value)).reason, 'unavailable')
  }
  assert.equal((await reserve(store, { ...p, day: 0 }, t)).reason, 'day')
  assert.equal((await reserve(store, p, t - 20)).reason, 'unavailable')
  assert.equal((await reserve(store, p, t * 1000)).reason, 'unavailable')
  const fail = async () => { throw new Error('not-for-output') }
  for (const broken of [
    { ...store, getWithMetadata: fail }, { ...store, setJSON: fail },
    { ...store, getWithMetadata: async () => ({ data: store.data }) },
    { ...store, setJSON: async () => ({}) }, { ...store, data: {} },
  ]) {
    assert.deepEqual(await reserve(broken, p, t), { allowed: false, reason: 'unavailable' })
  }
  store.data.bins[0].attempts = -1
  assert.deepEqual(await status(store, p, t), { available: false })
  assert.equal((await reserve(store, p, t)).allowed, false)
})

test('unsafe usage cannot corrupt totals or silently clear the pending marker', async () => {
  const store = memory()
  const a = await reserve(store, p, t)
  const b = await reserve(store, p, t + 25)
  for (const usage of [{ tokens: -1 }, { tokens: '1' }, { nanoUsd: 1.5 }, { partial: 1 }]) {
    assert.equal((await complete(store, a.receipt, usage, t + 30)).recorded, false)
  }
  assert.equal((await complete(store, a.receipt, { tokens: Number.MAX_SAFE_INTEGER }, t + 30)).recorded, true)
  assert.equal((await complete(store, b.receipt, { tokens: 1 }, t + 30)).recorded, false)
  const r = await status(store, p, t + 31)
  assert.equal(r.day.pending, 1)
  assert.equal(r.day.tokens, Number.MAX_SAFE_INTEGER)
})
