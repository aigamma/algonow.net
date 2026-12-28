"""Exploration for lesson 163, second part: weigh each verdict of the judge by what the checked answers show,
against the gap, the labeled sample alone and the ratio correction; with a random sample and with one that takes
the same number of answers from each pile."""
import math, random, statistics

def world(rng, n_all, truth, tpr, fpr):
    human = [rng.random() < truth for _ in range(n_all)]
    judge = [rng.random() < (tpr if good else fpr) for good in human]
    return human, judge

def estimates(rng, human, judge, n_check, piles):
    if piles:
        passed = [p for p in range(len(judge)) if judge[p]]
        failed = [p for p in range(len(judge)) if not judge[p]]
        places = rng.sample(passed, min(n_check // 2, len(passed))) + rng.sample(failed, min(n_check // 2, len(failed)))
    else:
        places = rng.sample(range(len(human)), n_check)
    h = [human[p] for p in places]
    j = [judge[p] for p in places]
    raw = sum(judge) / len(judge)
    only = sum(h) / len(h)
    diff = min(1.0, max(0.0, raw + (sum(h) - sum(j)) / len(h)))
    n_pass, n_fail = sum(j), len(j) - sum(j)
    ps = None
    if n_pass and n_fail:
        good_pass = sum(1 for a, b in zip(h, j) if a and b) / n_pass
        good_fail = sum(1 for a, b in zip(h, j) if a and not b) / n_fail
        ps = raw * good_pass + (1 - raw) * good_fail
    return raw, only, diff, ps

def run(name, models, piles, n_all=1000, checks=(50, 100, 200), runs=2000, seed=16301):
    rng = random.Random(seed)
    print(name, "| piles" if piles else "| random sample", models)
    for n_check in checks:
        errors = {key: [] for key in ("raw", "only", "diff", "ps")}
        wins = {key: 0 for key in errors}
        undefined = 0
        for _ in range(runs):
            got, true = {}, {}
            for model, (truth, tpr, fpr) in models.items():
                human, judge = world(rng, n_all, truth, tpr, fpr)
                true[model] = sum(human) / n_all
                raw, only, diff, ps = estimates(rng, human, judge, n_check, piles)
                if ps is None:
                    undefined += 1
                    ps = diff
                got[model] = {"raw": raw, "only": only, "diff": diff, "ps": ps}
                for key in errors:
                    errors[key].append(got[model][key] - true[model])
            a, b = list(models)
            better = a if true[a] > true[b] else b
            for key in wins:
                wins[key] += (a if got[a][key] > got[b][key] else b) == better
        print(f"  checked {n_check:>4}:", "  ".join(f"{key} bias {statistics.mean(v):+.3f} rmse {math.sqrt(statistics.mean(e * e for e in v)):.3f} better {wins[key] / runs:.0%}" for key, v in errors.items()), f"| ps undefined {undefined}")

lenient = {"A": (0.82, 0.95, 0.20), "B": (0.74, 0.97, 0.50)}
good = {"A": (0.80, 0.98, 0.08), "B": (0.77, 0.98, 0.25)}
for models in (lenient, good):
    for piles in (False, True):
        run("lenient judge" if models is lenient else "good judge, models close", models, piles)
