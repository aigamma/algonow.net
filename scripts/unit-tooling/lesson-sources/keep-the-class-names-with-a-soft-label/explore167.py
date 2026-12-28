"""Lesson 167 exploration: soft labels read by place after a class was added, against read by name."""
import math, random
OLD = ["account", "billing", "other", "shipping"]
NEW = ["account", "billing", "other", "returns", "shipping"]
CENTER = {"account": (0.0, 0.0, 3.0), "billing": (3.0, 0.0, 0.0), "other": (0.0, 3.0, 0.0), "returns": (-2.2, -2.0, -1.0), "shipping": (-3.0, -1.0, 0.0)}
MIX_NEW = {"account": 0.2, "billing": 0.25, "other": 0.15, "returns": 0.15, "shipping": 0.25}
MIX_OLD = {"account": 0.25, "billing": 0.3, "other": 0.15, "shipping": 0.3}
def ticket(rng, mix, spread=1.2):
    kind = rng.choices(list(mix), weights=list(mix.values()))[0]
    return kind, tuple(c + rng.gauss(0, spread) for c in CENTER[kind])
def teacher(point, classes, heat=1.5):
    scores = [-sum((a - b) ** 2 for a, b in zip(point, CENTER[name])) / heat for name in classes]
    top = max(scores); raised = [math.exp(s - top) for s in scores]; total = sum(raised)
    return [r / total for r in raised]
def world(seed, old=600, new=400):
    rng = random.Random(seed)
    rows = []
    for _ in range(old):
        kind, point = ticket(rng, MIX_OLD); rows.append({"point": point, "classes": OLD, "shares": teacher(point, OLD), "gold": kind})
    for _ in range(new):
        kind, point = ticket(rng, MIX_NEW); rows.append({"point": point, "classes": NEW, "shares": teacher(point, NEW), "gold": kind})
    rng.shuffle(rows)
    test = [ticket(rng, MIX_NEW) for _ in range(3000)]
    return rows, test
def by_place(row, classes):
    out = dict(zip(classes, row["shares"]))
    return [out.get(name, 0.0) for name in classes]
def by_name(row, classes):
    said = dict(zip(row["classes"], row["shares"]))
    return [said.get(name, 0.0) for name in classes]
def student(rows, read, classes):
    sums = [[0.0] * 3 for _ in classes]; weight = [0.0] * len(classes)
    for row in rows:
        target = read(row, classes)
        for place, share in enumerate(target):
            weight[place] += share
            for axis in range(3): sums[place][axis] += share * row["point"][axis]
    return [tuple(s / w for s in sums[place]) if (w := weight[place]) > 0 else None for place in range(len(classes))], weight
def judge(centers, weights, test, classes):
    total = sum(weights)
    right = 0; per = {name: [0, 0] for name in classes}; confused = {}
    for kind, point in test:
        best = None
        for place, center in enumerate(centers):
            if center is None: continue
            score = -sum((a - b) ** 2 for a, b in zip(point, center)) / (2 * 1.2 ** 2) + math.log(weights[place] / total)
            if best is None or score > best[0]: best = (score, classes[place])
        per[kind][1] += 1
        if best[1] == kind: right += 1; per[kind][0] += 1
        else: confused[(kind, best[1])] = confused.get((kind, best[1]), 0) + 1
    return right / len(test), {name: round(a / b, 3) for name, (a, b) in per.items()}, sorted(confused.items(), key=lambda item: -item[1])[:3]
for seed in (16701, 16702, 16703):
    rows, test = world(seed)
    print("seed", seed)
    for label, chosen, read in (("shipped: by place", rows, by_place), ("rule: by name", rows, by_name), ("new rows only", [r for r in rows if r["classes"] is NEW], by_name)):
        centers, weights = student(chosen, read, NEW)
        acc, per, conf = judge(centers, weights, test, NEW)
        print(f"  {label:<20} right {acc:.3f} per class {per} most confused {conf}")
    wrong = sum(1 for r in rows if r["classes"] is OLD and NEW[max(range(5), key=lambda i: by_place(r, NEW)[i])] != r["classes"][max(range(4), key=lambda i: r["shares"][i])])
    print("  old rows whose top class is another by place:", wrong, "of", sum(1 for r in rows if r["classes"] is OLD), "| all rows add up to one by place:", all(abs(sum(by_place(r, NEW)) - 1) < 1e-9 for r in rows))
