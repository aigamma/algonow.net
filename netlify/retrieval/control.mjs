import { getStore, getDeployStore } from '@netlify/blobs';
import { reserve, complete, status } from './admission.mjs';

const policy = { key: 'reference', minute: 30, hour: 180, day: 720 };
const unix = () => Math.floor(Date.now() / 1000);

export function siteStore(context, production = getStore, preview = getDeployStore) {
  const scope = context?.deploy?.context;
  if (!scope) throw new Error('admission_unavailable');
  return (scope === 'production' ? production : preview)({ name: 'algonow-spend-v1', consistency: 'strong' });
}

// Public and authenticated retrieval spend the same allowance. A lost response
// still consumes one attempt. Missing usage never implies a free request.
export async function providerAttempt(store, request, clock = unix) {
  const permit = await reserve(store, policy, clock());
  if (!permit.allowed || !permit.receipt) {
    throw new Error(permit.reason === 'unavailable' ? 'admission_unavailable' : 'provider_rate_limited');
  }
  let tokens;
  try {
    const body = await request();
    const total = body?.usage?.total_tokens;
    if (Number.isSafeInteger(total) && total >= 0) tokens = total;
    return body;
  } finally {
    await complete(store, permit.receipt, { tokens, partial: tokens === undefined }, clock());
  }
}

export async function health(open, checkedAt = unix()) {
  let state;
  try { state = await status(open(), policy, checkedAt); } catch { /* No storage details in the response. */ }
  const available = state?.available === true;
  return {
    schema: 1, site: 9, checkedAt, available, initialized: available && state.initialized,
    signals: {
      sustained: available && state.signals.sustained,
      repeatedBlocks: available && state.signals.repeatedBlocks,
      partial: available && (state.hour.pending > 0 || state.hour.partial > 0),
    },
  };
}
