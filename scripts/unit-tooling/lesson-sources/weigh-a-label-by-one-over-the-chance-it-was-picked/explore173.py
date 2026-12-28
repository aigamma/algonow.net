"""Explore: labels bought for a sample that was not picked evenly, and what the labeled set says about all the traffic."""
import math, random, statistics

def traffic(seed, size=20000):
    """Prompts with the margin of the student, and whether the student agrees with the teacher: the smaller the margin, the less often."""
    rng = random.Random(seed)
    rows = []
    for number in range(size):
        margin = rng.random() ** 0.7           # most prompts have a large margin
        agrees = rng.random() < 0.35 + 0.63 * margin
        rows.append((number, margin, agrees))
    return rows

def chance(margin, floor):
    """The chance that a prompt is sent to the teacher: high for a small margin, never below the floor."""
    return max(floor, 1.0 - margin) if margin < 0.5 else floor

def estimates(rows, picks):
    naive = sum(agrees for number, margin, agrees, p in picks) / len(picks)
    weighted = sum(agrees / p for number, margin, agrees, p in picks) / sum(1 / p for number, margin, agrees, p in picks)
    known = sum(agrees / p for number, margin, agrees, p in picks) / len(rows)
    weights = [1 / p for number, margin, agrees, p in picks]
    effective = sum(weights) ** 2 / sum(w * w for w in weights)
    return naive, weighted, known, effective

if __name__ == "__main__":
    rows = traffic(17301)
    truth = sum(agrees for number, margin, agrees in rows) / len(rows)
    small = [row for row in rows if row[1] < 0.5]
    print("truth", round(truth, 4), "prompts with a small margin", len(small), "agreement among them", round(sum(r[2] for r in small) / len(small), 4), "among the others", round(sum(r[2] for r in rows if r[1] >= 0.5) / (len(rows) - len(small)), 4))
    for floor in (0.2, 0.1, 0.05, 0.02):
        out = {"naive": [], "weighted": [], "known": [], "effective": [], "size": [], "hard": []}
        for draw in range(300):
            rng = random.Random(1000 + draw)
            picks = []
            for number, margin, agrees in rows:
                p = chance(margin, floor)
                if rng.random() < p:
                    picks.append((number, margin, agrees, p))
            naive, weighted, known, effective = estimates(rows, picks)
            out["naive"].append(naive); out["weighted"].append(weighted); out["known"].append(known); out["effective"].append(effective); out["size"].append(len(picks)); out["hard"].append(sum(m < 0.5 for n, m, a, p in picks))
        size = round(statistics.fmean(out["size"]))
        uniform = []
        for draw in range(300):
            rng = random.Random(5000 + draw)
            sample = rng.sample(rows, size)
            uniform.append(sum(a for n, m, a in sample) / size)
        print(f"floor {floor}: labels {size}, hard among them {round(statistics.fmean(out['hard']))}; naive {statistics.fmean(out['naive']):.4f}; weighted {statistics.fmean(out['weighted']):.4f} sd {statistics.pstdev(out['weighted']):.4f};"
              f" with the size known {statistics.fmean(out['known']):.4f} sd {statistics.pstdev(out['known']):.4f}; effective {statistics.fmean(out['effective']):.0f}; an even sample {statistics.fmean(uniform):.4f} sd {statistics.pstdev(uniform):.4f}, hard in it {round(size * len(small) / len(rows))}")
    # a cutoff: the smallest margins only
    k = 6000
    cut = sorted(rows, key=lambda r: r[1])[:k]
    print("cutoff: agreement among the", k, "smallest margins", round(sum(r[2] for r in cut) / k, 4), "largest margin picked", round(cut[-1][1], 3))
