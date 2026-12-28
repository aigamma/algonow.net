"""A seeded world for a test set whose gold labels were proposed by the old model: what each way of scoring says,
before any of it is written into a lesson."""
import random

LABELS = ["billing", "login", "shipping", "refund", "other"]

def world(seed, cases=2000, old_right=0.84, caught=0.5, slip=0.01, new_right=0.89, shared=0.25):
    rng = random.Random(seed)
    def other(label):
        left = [x for x in LABELS if x != label]
        return left[int(rng.random() * len(left))]
    truth, gold, old, new = {}, {}, {}, {}
    for n in range(cases):
        case = f"k{n + 1:04d}"
        t = LABELS[int(rng.random() * len(LABELS))]
        truth[case] = t
        o = t if rng.random() < old_right else other(t)
        old[case] = o
        if o != t:
            gold[case] = t if rng.random() < caught else o
        else:
            gold[case] = other(t) if rng.random() < slip else t
        if o != t and rng.random() < shared:
            new[case] = o
        else:
            # independent mistakes, so that the new model is right about new_right of the time in all
            p_wrong = (1 - new_right - (1 - old_right) * shared) / (1 - (1 - old_right) * shared)
            new[case] = other(t) if rng.random() < p_wrong else t
    return truth, gold, old, new

def score(answers, gold):
    return sum(1 for case in gold if answers[case] == gold[case])

def audit(gold, truth, to_check):
    fixed, changed = dict(gold), []
    for case in to_check:
        if truth[case] != gold[case]:
            fixed[case] = truth[case]; changed.append(case)
    return fixed, changed

for seed in (13901, 13902, 13903):
    truth, gold, old, new = world(seed)
    n = len(gold)
    wrong_gold = [c for c in gold if gold[c] != truth[c]]
    d_old = [c for c in gold if old[c] != gold[c]]
    d_new = [c for c in gold if new[c] != gold[c]]
    union = [c for c in gold if old[c] != gold[c] or new[c] != gold[c]]
    apart = [c for c in gold if old[c] != new[c]]
    print('seed', seed, 'cases', n, '| wrong gold labels', len(wrong_gold), '| truth: old', score(old, truth), 'new', score(new, truth))
    print('  as shipped: old', score(old, gold), 'new', score(new, gold))
    for name, ids in (('union of disagreements', union), ('disagreements of the new model only', d_new), ('disagreements of the old model only', d_old), ('where the two models differ', apart), ('every label', list(gold))):
        fixed, changed = audit(gold, truth, ids)
        left = sum(1 for c in gold if fixed[c] != truth[c])
        print(f'  {name:36s} reviews {len(ids):4d} changed {len(changed):3d} left wrong {left:3d} | old {score(old, fixed)} new {score(new, fixed)} | difference {score(new, fixed) - score(old, fixed)} (truth {score(new, truth) - score(old, truth)})')
    # a random sample of 200 to estimate how many gold labels are wrong
    rng = random.Random(seed + 500)
    est = []
    for trial in range(200):
        keyed = sorted((rng.random(), c) for c in gold)
        sample = [c for key, c in keyed[:200]]
        est.append(sum(1 for c in sample if gold[c] != truth[c]) * n / 200)
    print('  a random sample of 200: estimates of wrong labels from', min(est), 'to', max(est), 'mean', sum(est) / len(est))

# which model wins, over 200 seeded worlds
wins = {'as shipped': 0, 'union': 0, 'new only': 0, 'truth': 0}
gap = []
for trial in range(200):
    truth, gold, old, new = world(14000 + trial)
    union = [c for c in gold if old[c] != gold[c] or new[c] != gold[c]]
    d_new = [c for c in gold if new[c] != gold[c]]
    wins['as shipped'] += score(new, gold) > score(old, gold)
    f, ch = audit(gold, truth, union); wins['union'] += score(new, f) > score(old, f)
    gap.append((score(new, f) - score(old, f)) - (score(new, truth) - score(old, truth)))
    f, ch = audit(gold, truth, d_new); wins['new only'] += score(new, f) > score(old, f)
    wins['truth'] += score(new, truth) > score(old, truth)
print('the new model is ahead in', wins, 'of 200 worlds; the difference after the union audit is off from the truth by', min(gap), 'to', max(gap))
