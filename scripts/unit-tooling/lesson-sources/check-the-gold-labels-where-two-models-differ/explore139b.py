"""More of the same seeded world: a reviewer who is sometimes wrong, gold labels whose mistakes have nothing to do
with either model, and how often each way of scoring names the better model."""
import random
from explore139 import world, score, LABELS  # runs the first exploration again on import; its lines are cut off below

def audit(gold, verdict, to_check):
    fixed, changed = dict(gold), []
    for case in to_check:
        if verdict[case] != gold[case]:
            fixed[case] = verdict[case]; changed.append(case)
    return fixed, changed

print('---- more')
for seed in (13901,):
    truth, gold, old, new = world(seed)
    differ = [c for c in gold if old[c] != new[c]]
    for rate in (0.0, 0.02, 0.05, 0.10):
        offs = []
        for trial in range(200):
            rng = random.Random(15000 + trial)
            verdict = {}
            for c in gold:
                if rng.random() < rate:
                    left = [x for x in LABELS if x != truth[c]]
                    verdict[c] = left[int(rng.random() * len(left))]
                else:
                    verdict[c] = truth[c]
            fixed, changed = audit(gold, verdict, differ)
            offs.append((score(new, fixed) - score(old, fixed)) - (score(new, truth) - score(old, truth)))
        print(f'  a reviewer who is wrong {rate:.0%} of the time: the difference is off by {min(offs)} to {max(offs)}, mean {sum(offs) / len(offs):.1f}; the new model ahead in {sum(1 for o in offs if 72 + o > 0)} of 200')

# gold labels whose mistakes are independent of both models: the same number of wrong labels, at random places
def independent(seed, cases=2000, wrong=0.085, old_right=0.84, new_right=0.89):
    rng = random.Random(seed)
    def other(label):
        left = [x for x in LABELS if x != label]
        return left[int(rng.random() * len(left))]
    truth, gold, old, new = {}, {}, {}, {}
    for n in range(cases):
        case = f"k{n + 1:04d}"
        t = LABELS[int(rng.random() * len(LABELS))]
        truth[case] = t
        gold[case] = other(t) if rng.random() < wrong else t
        old[case] = t if rng.random() < old_right else other(t)
        new[case] = t if rng.random() < new_right else other(t)
    return truth, gold, old, new
right = 0
gaps = []
for trial in range(200):
    truth, gold, old, new = independent(16000 + trial)
    right += (score(new, gold) > score(old, gold)) == (score(new, truth) > score(old, truth))
    gaps.append((score(new, gold) - score(old, gold)) - (score(new, truth) - score(old, truth)))
truth, gold, old, new = independent(16000)
print('  independent mistakes in the gold labels: wrong', sum(1 for c in gold if gold[c] != truth[c]), '| as shipped old', score(old, gold), 'new', score(new, gold), '| truth old', score(old, truth), 'new', score(new, truth))
print('  as shipped names the better model in', right, 'of 200 such worlds; its difference is off by', min(gaps), 'to', max(gaps), 'mean', sum(gaps) / 200)
