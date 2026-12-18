// A data-only boundary for the public reader. No database or model client.
export function validateSummary(input) {
  if (input?.schema !== 1 || typeof input.at !== 'string' || !Number.isFinite(Date.parse(input.at))) return null;
  const { total, reusable, changed, missing, unusable, fullTokens, pendingTokens } = input;
  if (![total, reusable, changed, missing, unusable, fullTokens, pendingTokens].every(n => Number.isSafeInteger(n) && n >= 0)
    || !total || total > 5000 || reusable + changed + missing + unusable !== total
    || fullTokens < 129 * total || fullTokens > 28128 * total
    || pendingTokens > fullTokens - 129 * reusable || pendingTokens > 28128 * (total - reusable)
    || pendingTokens < 129 * (total - reusable)) return null;
  return { schema: 1, at: new Date(input.at).toISOString(), total, reusable, changed, missing, unusable, fullTokens, pendingTokens };
}
