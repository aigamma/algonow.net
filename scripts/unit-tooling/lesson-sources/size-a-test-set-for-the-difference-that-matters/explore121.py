"""Explore: which test items have a wrong gold answer? Models that are wrong together, against models that are wrong."""
import math, random, statistics

OPTIONS = ("a", "b", "c", "d")

def world(seed=12101, items=600, models=8, wrong_gold=0.04, tempting=0.3, pull=0.75):
    rng = random.Random(seed)
    abilities = [0.4 + 2.2 * place / (models - 1) for place in range(models)]        # from weak to strong
    truth, gold, answers, bad, tempt = {}, {}, {}, set(), {}
    for number in range(items):
        name = f"q{number + 1}"
        right = OPTIONS[int(rng.random() * 4)]
        others = [option for option in OPTIONS if option != right]
        hard = 3.0 * rng.random() - 1.8                                            # difficulty
        lure = others[int(rng.random() * 3)] if rng.random() < tempting else None
        row = []
        for ability in abilities:
            if rng.random() < 1 / (1 + math.exp(-(ability - hard))):
                row.append(right)
            elif lure and rng.random() < pull:
                row.append(lure)
            else:
                row.append(others[int(rng.random() * 3)])
        truth[name], answers[name], tempt[name] = right, row, lure
        if rng.random() < wrong_gold:
            gold[name] = others[int(rng.random() * 3)]
            bad.add(name)
        else:
            gold[name] = right
    return truth, gold, answers, bad, tempt

def top_answer(row):
    counts = {}
    for answer in row:
        counts[answer] = counts.get(answer, 0) + 1
    best = sorted(counts, key=lambda answer: (-counts[answer], answer))[0]
    return best, counts[best]

def as_shipped(answers, gold, least):
    return [name for name, row in answers.items() if sum(1 for answer in row if answer != gold[name]) / len(row) >= least]

def by_the_rule(answers, gold, least):
    out = []
    for name, row in answers.items():
        best, count = top_answer(row)
        if best != gold[name] and count / len(row) >= least:
            out.append(name)
    return out

def report(label, flagged, bad):
    hit = len(set(flagged) & bad)
    print(f"{label}: flagged {len(flagged)}, of them with a wrong gold answer {hit} ({100 * hit / max(len(flagged), 1):.0f}%), found {hit} of {len(bad)} ({100 * hit / max(len(bad), 1):.0f}%)")

truth, gold, answers, bad, tempt = world()
models = len(next(iter(answers.values())))
print("items", len(gold), "wrong gold", len(bad), "| items with a tempting wrong option", sum(1 for lure in tempt.values() if lure))
acc_gold = [statistics.mean(1 if row[m] == gold[name] else 0 for name, row in answers.items()) for m in range(models)]
acc_true = [statistics.mean(1 if row[m] == truth[name] else 0 for name, row in answers.items()) for m in range(models)]
print("accuracy against the gold:", [round(a, 3) for a in acc_gold])
print("accuracy against the truth:", [round(a, 3) for a in acc_true])
for least in (0.5, 0.625, 0.75, 0.875, 1.0):
    report(f"as shipped, {least}", as_shipped(answers, gold, least), bad)
    report(f"the rule,   {least}", by_the_rule(answers, gold, least), bad)
for tempting in (0.0, 0.3, 0.6):
    t2, g2, a2, b2, _ = world(tempting=tempting)
    report(f"tempting {tempting}: as shipped .75", as_shipped(a2, g2, 0.75), b2)
    report(f"tempting {tempting}: the rule   .75", by_the_rule(a2, g2, 0.75), b2)
# only the best half of the models vote
best_half = sorted(range(models), key=lambda m: -acc_gold[m])[:models // 2]
half = {name: [row[m] for m in best_half] for name, row in answers.items()}
for least in (0.75, 1.0):
    report(f"best half votes, {least}", by_the_rule(half, gold, least), bad)
for count in (3, 5):
    few = {name: row[-count:] for name, row in answers.items()}
    report(f"the {count} strongest, rule .75", by_the_rule(few, gold, 0.75), bad)
    weak = {name: row[:count] for name, row in answers.items()}
    report(f"the {count} weakest, rule .75", by_the_rule(weak, gold, 0.75), bad)
