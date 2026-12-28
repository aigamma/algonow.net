import math, random, sys, collections
sys.path.insert(0, '.')
from explore127b import world, OPTIONS

def stats(seed, **kw):
    truth, gold, answers, kinds = world(seed, **kw)
    n, M = len(gold), len(answers)
    wrong = {i for i in range(n) if gold[i] != truth[i]}
    miss = [sum(1 for a in answers if a[i] != gold[i]) for i in range(n)]
    def top_other(i):
        counts = collections.Counter(a[i] for a in answers if a[i] != gold[i])
        if not counts: return (0, None)
        best = max(sorted(counts), key=lambda o: counts[o])
        return (counts[best], best)
    agree = [top_other(i) for i in range(n)]
    by_miss = sorted(range(n), key=lambda i: (-miss[i], i))
    by_both = sorted(range(n), key=lambda i: (-miss[i], -agree[i][0], i))
    by_agree_then_miss = sorted(range(n), key=lambda i: (-agree[i][0], -miss[i], i))
    k = len(wrong)
    out = {'wrong': k}
    for name, ranked in (('miss', by_miss), ('miss+agree', by_both), ('agree+miss', by_agree_then_miss)):
        out[name] = [len(wrong & set(ranked[:kk])) for kk in (k, 2 * k, 3 * k)]
    # suggestion: plurality of non-gold answers
    reviewed = by_miss[:k]
    found = [i for i in reviewed if i in wrong]
    out['suggestion right on found'] = (sum(1 for i in found if agree[i][1] == truth[i]), len(found))
    # auto relabel top k to the suggestion
    fixed = sum(1 for i in reviewed if i in wrong and agree[i][1] == truth[i])
    spoiled = sum(1 for i in reviewed if i not in wrong)
    out['auto relabel: fixed, spoiled'] = (fixed, spoiled)
    relabeled = list(gold)
    for i in reviewed:
        if agree[i][1]: relabeled[i] = agree[i][1]
    acc = lambda labels: [round(100 * sum(1 for i in range(n) if a[i] == labels[i]) / n, 1) for a in answers]
    out['acc gold'] = acc(gold); out['acc truth'] = acc(truth); out['acc relabeled'] = acc(relabeled)
    corrected = [truth[i] if i in set(found) else gold[i] for i in range(n)]
    out['acc after review of k'] = acc(corrected)
    out['wrong labels left'] = k - len(found)
    out['relabel wrong labels after'] = sum(1 for i in range(n) if relabeled[i] != truth[i])
    # random sample baseline
    rng = random.Random(seed + 99)
    hits = []
    for _ in range(2000):
        pool = list(range(n)); picked = set()
        while len(picked) < k:
            picked.add(int(rng.random() * n))
        hits.append(len(picked & wrong))
    out['random sample of k: mean found, share with none'] = (round(sum(hits) / len(hits), 2), round(hits.count(0) / len(hits), 3))
    # pair flips between gold and truth
    g, t = acc(gold), acc(truth)
    flips = sum(1 for a in range(M) for b in range(a + 1, M) if (g[a] - g[b]) * (t[a] - t[b]) < 0)
    out['pair flips'] = flips
    return out

for label, kw in (('base', {}), ('close skills', dict(low=0.6, high=0.7)), ('3 models', dict(models=3)), ('15 models', dict(models=15)), ('10 percent wrong', dict(wrong_share=0.10))):
    print('==', label)
    for key, value in stats(12701, **kw).items():
        print('  ', key, value)
flips = [stats(12700 + s, low=0.6, high=0.7)['pair flips'] for s in range(1, 21)]
print('pair flips, close skills, 20 worlds', flips, sum(1 for f in flips if f))
flips = [stats(12700 + s)['pair flips'] for s in range(1, 21)]
print('pair flips, base, 20 worlds', flips, sum(1 for f in flips if f))
