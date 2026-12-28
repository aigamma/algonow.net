"""Exploration for lesson 163: a judged pass rate, corrected with a sample that people have labeled.
Which correction is worth teaching, against the raw judged rate and against the human sample alone?"""
import math, random, statistics

def world(rng, n_all, truth, tpr, fpr):
    human = [rng.random() < truth for _ in range(n_all)]
    judge = [rng.random() < (tpr if good else fpr) for good in human]
    return human, judge

def estimates(rng, human, judge, n_check):
    places = rng.sample(range(len(human)), n_check)
    h = [human[p] for p in places]
    j = [judge[p] for p in places]
    raw = sum(judge) / len(judge)
    only = sum(h) / n_check
    diff = raw + (sum(h) - sum(j)) / n_check
    good = sum(h)
    bad = n_check - good
    rg = None
    if good and bad:
        tpr = sum(1 for a, b in zip(h, j) if a and b) / good
        fpr = sum(1 for a, b in zip(h, j) if not a and b) / bad
        if tpr > fpr:
            rg = min(1.0, max(0.0, (raw - fpr) / (tpr - fpr)))
    return raw, only, diff, rg

def run(name, models, n_all=1000, checks=(50, 100, 200, 400), runs=2000, seed=16301):
    rng = random.Random(seed)
    print(name, models)
    for n_check in checks:
        errors = {key: [] for key in ("raw", "only", "diff", "rg")}
        wins = {key: 0 for key in errors}
        undefined = 0
        outside = 0
        for _ in range(runs):
            got = {}
            true = {}
            for model, (truth, tpr, fpr) in models.items():
                human, judge = world(rng, n_all, truth, tpr, fpr)
                true[model] = sum(human) / n_all
                raw, only, diff, rg = estimates(rng, human, judge, n_check)
                if rg is None:
                    undefined += 1
                    rg = only
                outside += not 0 <= diff <= 1
                got[model] = {"raw": raw, "only": only, "diff": diff, "rg": rg}
                for key in errors:
                    errors[key].append(got[model][key] - true[model])
            a, b = list(models)
            better = a if true[a] > true[b] else b
            for key in wins:
                pick = a if got[a][key] > got[b][key] else b
                wins[key] += pick == better
        print(f"  checked {n_check:>4}:", "  ".join(f"{key} bias {statistics.mean(v):+.3f} rmse {math.sqrt(statistics.mean(e * e for e in v)):.3f} picks the better {wins[key] / runs:.0%}" for key, v in errors.items()), f"| rg undefined {undefined}, diff outside 0..1 {outside}")

run("a judge that is lenient with long answers", {"A": (0.82, 0.95, 0.20), "B": (0.74, 0.97, 0.50)})
run("a good judge", {"A": (0.82, 0.98, 0.08), "B": (0.74, 0.98, 0.12)})
run("a good judge, models close", {"A": (0.80, 0.98, 0.08), "B": (0.77, 0.98, 0.25)})
