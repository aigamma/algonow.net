import math, random, sys, collections
OPTIONS = "abcd"

def world(seed, items=600, models=7, wrong_share=0.05, pull_share=0.3, pull=0.7, both=0.5, low=0.45, high=0.85):
    rng = random.Random(seed)
    skills = [low + (high - low) * m / (models - 1) for m in range(models)]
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

def scores(answers, gold):
    n, M = len(gold), len(answers)
    acc = [sum(1 for i in range(n) if a[i] == gold[i]) / n for a in answers]
    mean = sum(acc) / M
    out = {}
    for name in ('misses', 'agree', 'weighted', 'gap', 'agree_weighted', 'best_two'):
        out[name] = []
    order = sorted(range(M), key=lambda m: -acc[m])
    for i in range(n):
        miss = [m for m in range(M) if answers[m][i] != gold[i]]
        hit = [m for m in range(M) if answers[m][i] == gold[i]]
        counts = collections.Counter(answers[m][i] for m in miss)
        top = max(counts.values()) if counts else 0
        topanswer = max(counts, key=counts.get) if counts else None
        out['misses'].append(len(miss))
        out['agree'].append(top)
        out['weighted'].append(sum(acc[m] - mean for m in miss))
        if miss and hit:
            out['gap'].append(sum(acc[m] for m in miss) / len(miss) - sum(acc[m] for m in hit) / len(hit))
        elif miss:
            out['gap'].append(1.0)
        else:
            out['gap'].append(-1.0)
        out['agree_weighted'].append(sum(acc[m] for m in miss if answers[m][i] == topanswer))
        # the two best models agree on one answer that is not the gold
        a, b = order[0], order[1]
        out['best_two'].append((1 if answers[a][i] == answers[b][i] != gold[i] else 0) + 0.1 * top)
    return out

def report(seed, **kw):
    truth, gold, answers, kinds = world(seed, **kw)
    n = len(gold)
    wrong = {i for i in range(n) if gold[i] != truth[i]}
    sc = scores(answers, gold)
    line = [f"seed {seed} wrong {len(wrong)}"]
    for name, values in sc.items():
        ranked = sorted(range(n), key=lambda i: (-values[i], i))
        line.append(f"{name}: " + ' '.join(f"k={k}:{len(wrong & set(ranked[:k]))}" for k in (len(wrong), 2 * len(wrong), 3 * len(wrong))))
    return ' | '.join(line)

for seed in (12701, 12702, 12703):
    print(report(seed))
print('no lures  ', report(12701, pull_share=0.0))
print('many lures', report(12701, pull_share=0.6, pull=0.8))
print('15 models ', report(12701, models=15))
print('3 models  ', report(12701, models=3))
print('close skills', report(12701, low=0.6, high=0.7))
