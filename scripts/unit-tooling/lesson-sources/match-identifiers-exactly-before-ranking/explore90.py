import sys, time
sys.path.insert(0, 'repo/scenarios/match-identifiers-exactly-before-ranking/python/src')
sys.path.insert(0, 'repo/scenarios/match-identifiers-exactly-before-ranking/python/tests')
from lesson_support import *
from exact_ids.solution import CHUNKS, QUERIES, K, identifiers, by_similarity, by_identifier
t = time.time()
for q, scores in QUERIES.items():
    assert identifiers(q) == identifiers_another_way(q)
    assert by_identifier(q, CHUNKS, scores, K) == by_identifier_another_way(q, CHUNKS, scores, K)
for c in CHUNKS:
    assert identifiers(c) == identifiers_another_way(c), c
ps, codes = pages()
qs = queries(codes)
vec = [triples(p) for p in ps]
wds = [words(p) for p in ps]
ids = [identifiers(p) for p in ps]
print('pages', len(ps), 'queries', len(qs), {k: sum(1 for q in qs if q[0] == k) for k in ('known', 'unknown', 'plain')})
res = {'known': dict(sim1=0, sim2=0, own_sim=0, rule1=0, rule_own=0, kw1=0, fuse1=0, rule_n=0), 'unknown': dict(sim_other=0, rule_none=0, kw_other=0, fuse_other=0), 'plain': dict(same=0)}
for kind, code, text in qs:
    qv = triples(text)
    scores = [cosine(qv, v) for v in vec]
    sim = by_similarity(scores, 3)
    rule = by_identifier(text, ps, scores, 3)
    qw = words(text)
    kw_rank = sorted(range(1, len(ps) + 1), key=lambda n: (-len(qw & wds[n - 1]), n))
    sim_rank = by_similarity(scores, len(ps))
    fuse = fused(sim_rank, kw_rank)
    if kind == 'known':
        r = res['known']
        r['sim1'] += code in ids[sim[0] - 1]
        r['sim2'] += any(code in ids[n - 1] for n in sim[:2])
        r['own_sim'] += ps[sim[0] - 1].startswith(f"Error {code} ")
        r['rule1'] += bool(rule) and code in ids[rule[0] - 1]
        r['rule_own'] += bool(rule) and ps[rule[0] - 1].startswith(f"Error {code} ")
        r['kw1'] += code in ids[kw_rank[0] - 1]
        r['fuse1'] += code in ids[fuse[0] - 1]
        r['rule_n'] += len(by_identifier(text, ps, scores, len(ps)))
    elif kind == 'unknown':
        r = res['unknown']
        r['sim_other'] += bool(ids[sim[0] - 1])
        r['rule_none'] += rule == []
        r['kw_other'] += bool(ids[kw_rank[0] - 1])
        r['fuse_other'] += bool(ids[fuse[0] - 1])
    else:
        res['plain']['same'] += rule == sim
print(res)
print('seconds', round(time.time() - t, 1))
