"""Scratch exploration for the score fusion lesson: inline numbers and a simulated comparison."""
import random

KEYWORD = {"c1": 14.2, "c2": 11.8, "c3": 9.5, "c4": 7.1, "c5": 3.0}
VECTOR = {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.40}
WEIGHT = 0.5


def ranking(scores):
    return [name for name, score in sorted(scores.items(), key=lambda item: (-item[1], item[0]))]


def fused_shipped(keyword, vector, weight):
    out = {}
    for name in set(keyword) | set(vector):
        out[name] = weight * keyword.get(name, 0.0) + (1 - weight) * vector.get(name, 0.0)
    return out


def scaled(scores):
    low, high = min(scores.values()), max(scores.values())
    out = {}
    for name, score in scores.items():
        out[name] = 1.0 if high == low else (score - low) / (high - low)
    return out


def fused(keyword, vector, weight):
    return fused_shipped(scaled(keyword), scaled(vector), weight)


def rrf(keyword, vector, k=60):
    out = {}
    for scores in (keyword, vector):
        for place, name in enumerate(ranking(scores), start=1):
            out[name] = out.get(name, 0.0) + 1 / (k + place)
    return out


if __name__ == "__main__":
    old = fused_shipped(KEYWORD, VECTOR, WEIGHT)
    new = fused(KEYWORD, VECTOR, WEIGHT)
    print('keyword order', ranking(KEYWORD), '| vector order', ranking(VECTOR))
    print('shipped', [(n, round(old[n], 3)) for n in ranking(old)])
    print('scaled kw', {n: round(v, 3) for n, v in scaled(KEYWORD).items()}, 'vec', {n: round(v, 3) for n, v in scaled(VECTOR).items()})
    print('rule   ', [(n, round(new[n], 3)) for n in ranking(new)])
    print('rrf    ', ranking(rrf(KEYWORD, VECTOR)))

    # simulated: 600 queries, 60 candidates, 3 relevant; half exact-term queries, half paraphrases
    rng = random.Random(5401)
    K = 5
    hits = {"keyword": 0, "vector": 0, "shipped": 0, "rule": 0, "rrf": 0}
    same_as_keyword = 0
    total = 0
    moved = []
    for query in range(600):
        exact = query % 2 == 0
        relevant = {f"d{n}" for n in range(3)}
        kw, vec = {}, {}
        for n in range(60):
            name = f"d{n}"
            if name in relevant:
                k_score = rng.gauss(12, 3) if exact else rng.gauss(3.0, 2.5)
                v_score = rng.gauss(0.62, 0.07) if exact else rng.gauss(0.76, 0.05)
            else:
                k_score = rng.gauss(2.5, 2.5)
                v_score = rng.gauss(0.45, 0.08)
            if k_score > 0.5:
                kw[name] = round(k_score, 2)
            vec[name] = round(min(0.99, max(0.01, v_score)), 3)
        kw = dict(sorted(kw.items(), key=lambda item: (-item[1], item[0]))[:20])
        vec = dict(sorted(vec.items(), key=lambda item: (-item[1], item[0]))[:20])
        tops = {"keyword": ranking(kw)[:K], "vector": ranking(vec)[:K], "shipped": ranking(fused_shipped(kw, vec, 0.5))[:K],
                "rule": ranking(fused(kw, vec, 0.5))[:K], "rrf": ranking(rrf(kw, vec))[:K]}
        for name, top in tops.items():
            hits[name] += len(relevant & set(top))
        same_as_keyword += tops["shipped"] == tops["keyword"]
        total += 3
    for name, count in hits.items():
        print(f"recall at {K}: {name:<8} {count} of {total} = {count / total:.3f}")
    print('queries whose top', K, 'as shipped are exactly the keyword top:', same_as_keyword, 'of 600')
    for subset, label in ((0, 'exact'), (1, 'paraphrase')):
        pass
