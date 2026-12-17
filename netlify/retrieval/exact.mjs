// Preserve punctuation that distinguishes methods such as A* and algorithms containing "+".
const keyOf = text => text.normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' ');

export function publicRows(records) {
  return records.map(({ payload: p }) => ({
    algorithm: p.algorithm, heuristic: p.heuristic, problem: p.problem_label, topic: p.topic,
    category: p.category, tier: p.tier, rivals: (p.rivals ?? []).slice(0, 4), url: p.url, aliases: p.aliases,
  }));
}

export function exactIndex(rows) {
  const index = new Map();
  for (const { aliases, ...entry } of rows) {
    for (const term of new Set([entry.algorithm, ...aliases].map(keyOf))) {
      if (!term) continue;
      if (!index.has(term)) index.set(term, []);
      index.get(term).push(entry);
    }
  }
  return index;
}

export function exactMatches(index, { query, category, tier, topic, top_k }) {
  const key = keyOf(query);
  return (index.get(key) || [])
    .filter(r => (!category || category === r.category) && (!tier || tier === r.tier) && (!topic || topic === r.topic))
    .sort((a, b) => Number(keyOf(b.algorithm) === key) - Number(keyOf(a.algorithm) === key))
    .slice(0, top_k);
}
