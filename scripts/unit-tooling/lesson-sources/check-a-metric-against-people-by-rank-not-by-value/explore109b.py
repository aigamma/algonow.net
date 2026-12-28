"""Seeded worlds for lesson 109: how the correlation of values and of ranks behave with and without a broken output."""
import random, sys
sys.path.insert(0, 'repo/scenarios/check-a-metric-against-people-by-rank-not-by-value/python/src')
from rank_agreement.solution import correlation, by_rank
from rank_agreement import practice_answer

def worlds(kind, count=1000, size=12, seed=10901):
    rng = random.Random(seed)
    def whole(low, high): return low + int(rng.random() * (high - low + 1))
    def rater(quality):          # one rater: 1 to 5 points for a quality between 0 and 1, with some disagreement
        return max(1, min(5, 1 + round(4 * quality + (rng.random() - 0.5) * 1.6)))
    out = []
    for _ in range(count):
        metric, people = [], []
        for place in range(size):
            quality = 0.5 + 0.5 * rng.random()           # decent summaries: the upper half of the scale
            points = rater(quality) + rater(quality) + rater(quality)
            if kind in ("unrelated", "broken"):
                score = whole(55, 95)
            elif kind == "curve":
                score = round(100 * quality ** 6 + (rng.random() - 0.5) * 6)
            else:                                           # "line"
                score = round(30 + 60 * quality + (rng.random() - 0.5) * 12)
            metric.append(score); people.append(points)
        if kind == "broken":
            metric[-1] = whole(0, 10); people[-1] = 3
        out.append((metric, people))
    return out

def pairs_alike(xs, ys):
    alike = usable = 0
    for i in range(len(xs)):
        for j in range(i + 1, len(xs)):
            if xs[i] != xs[j] and ys[i] != ys[j]:
                usable += 1
                alike += (xs[i] < xs[j]) == (ys[i] < ys[j])
    return alike, usable

if __name__ == "__main__":
    mean = lambda v: sum(v) / len(v)
    for kind, size in (("broken", 12), ("unrelated", 12), ("curve", 12), ("line", 12), ("unrelated", 50), ("broken", 50)):
        W = worlds(kind, size=size)
        V = [correlation(m, p) for m, p in W]; R = [by_rank(m, p) for m, p in W]
        ok = [(v, r) for v, r in zip(V, R) if v is not None and r is not None]
        V2 = [v for v, r in ok]; R2 = [r for v, r in ok]
        line = f"{kind:<10} n={size:<3} worlds {len(ok)}: values mean {mean(V2):+.3f}, at least 0.5 in {sum(v >= 0.5 for v in V2)}; ranks mean {mean(R2):+.3f}, at least 0.5 in {sum(r >= 0.5 for r in R2)}, |r| at least 0.5 in {sum(abs(r) >= 0.5 for r in R2)}"
        if size == 12:
            falls_v = [correlation(m, p) - practice_answer.lowest(m, p, correlation)[0] for m, p in W]
            falls_r = [by_rank(m, p) - practice_answer.lowest(m, p, by_rank)[0] for m, p in W]
            alike = [pairs_alike(m, p) for m, p in W]
            line += f" | one left out: values fall by 0.5 or more in {sum(f >= 0.5 for f in falls_v)}, ranks in {sum(f >= 0.5 for f in falls_r)}; mean fall {mean(falls_v):.3f} / {mean(falls_r):.3f} | pairs alike {mean([a / u for a, u in alike]):.3f} of {mean([u for a, u in alike]):.1f} usable"
        print(line)
