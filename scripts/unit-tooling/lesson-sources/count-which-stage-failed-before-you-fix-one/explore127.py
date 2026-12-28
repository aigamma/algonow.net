import math, random, sys, collections
OPTIONS = "abcd"

def world(seed, items=600, models=7, wrong_share=0.05, pull_share=0.3, pull=0.7, both=0.5):
    rng = random.Random(seed)
    skills = [0.45 + 0.4 * m / (models - 1) for m in range(models)]
    truth, gold, answers, kinds = [], [], [[] for _ in range(models)], []
    for _ in range(items):
        true = OPTIONS[int(rng.random() * 4)]
        others = [o for o in OPTIONS if o != true]
        difficulty = rng.random()
        lure = others[int(rng.random() * 3)] if rng.random() < pull_share else None
        label = true
        if rng.random() < wrong_share:
            label = lure if lure and rng.random() < both else others[int(rng.random() * 3)]
        truth.append(true); gold.append(label); kinds.append((difficulty, lure))
        for m in range(models):
            p = 0.25 + 0.75 / (1 + math.exp(-8 * (skills[m] - difficulty)))
            if rng.random() < p:
                answers[m].append(true)
            elif lure and rng.random() < pull:
                answers[m].append(lure)
            else:
                answers[m].append(others[int(rng.random() * 3)])
    return truth, gold, answers, kinds

def misses(answers, gold, i):
    return sum(1 for a in answers if a[i] != gold[i])

def agree(answers, gold, i):
    counts = collections.Counter(a[i] for a in answers if a[i] != gold[i])
    return max(counts.values()) if counts else 0

def report(seed, **kw):
    truth, gold, answers, kinds = world(seed, **kw)
    n = len(gold)
    wrong = {i for i in range(n) if gold[i] != truth[i]}
    by_miss = sorted(range(n), key=lambda i: (-misses(answers, gold, i), i))
    by_agree = sorted(range(n), key=lambda i: (-agree(answers, gold, i), i))
    out = [f"seed {seed} items {n} wrong gold {len(wrong)}"]
    for k in (len(wrong), 2 * len(wrong), 3 * len(wrong)):
        out.append(f"k={k}: most missed finds {len(wrong & set(by_miss[:k]))}, agree finds {len(wrong & set(by_agree[:k]))}")
    for least in (4, 5, 6, 7):
        flagged = {i for i in range(n) if agree(answers, gold, i) >= least}
        missed = {i for i in range(n) if misses(answers, gold, i) >= least}
        out.append(f"at least {least}: agree flags {len(flagged)} finds {len(flagged & wrong)} | missed-by flags {len(missed)} finds {len(missed & wrong)}")
    acc = lambda labels: [round(sum(1 for i in range(n) if a[i] == labels[i]) / n, 4) for a in answers]
    out.append(f"accuracy vs gold {acc(gold)}")
    out.append(f"accuracy vs truth {acc(truth)}")
    # who agrees against the gold on non-wrong items? lure items
    flagged = {i for i in range(n) if agree(answers, gold, i) >= 5}
    out.append(f"false flags at 5: {len(flagged - wrong)} of which with a lure {sum(1 for i in flagged - wrong if kinds[i][1])}")
    return "\n  ".join(out)

for seed in (12701, 12702):
    print(report(seed))
print('no lures:', report(12701, pull_share=0.0))
print('many lures:', report(12701, pull_share=0.6, pull=0.8))
