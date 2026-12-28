"""Lesson 167 exploration 3: the rule with the class shares of the new rows; and rows written in another order of the same names."""
import math, random, statistics
import explore167 as E
def judge(centers, weights, test, classes):
    total = sum(weights); right = 0; per = {name: [0, 0] for name in classes}
    for kind, point in test:
        best = None
        for place, center in enumerate(centers):
            if center is None or weights[place] <= 0: continue
            score = -sum((a - b) ** 2 for a, b in zip(point, center)) / (2 * 1.2 ** 2) + math.log(weights[place] / total)
            if best is None or score > best[0]: best = (score, classes[place])
        per[kind][1] += 1
        if best[1] == kind: right += 1; per[kind][0] += 1
    return right / len(test), per["shipping"][0] / per["shipping"][1], per["returns"][0] / per["returns"][1]
for new in (40, 100, 200, 400):
    out = {}
    for seed in range(16701, 16711):
        rows, test = E.world(seed, 600, new)
        fresh = [r for r in rows if r["classes"] is E.NEW]
        centers, weights = E.student(rows, E.by_name, E.NEW)
        out.setdefault("rule", []).append(judge(centers, weights, test, E.NEW))
        _, recent = E.student(fresh, E.by_name, E.NEW)
        out.setdefault("rule, shares of new rows", []).append(judge(centers, recent, test, E.NEW))
        c2, w2 = E.student(fresh, E.by_name, E.NEW)
        out.setdefault("new only", []).append(judge(c2, w2, test, E.NEW))
        c3, w3 = E.student(rows, E.by_place, E.NEW)
        out.setdefault("shipped", []).append(judge(c3, w3, test, E.NEW))
    print(f"new {new:>3}", {label: [round(statistics.mean(v[i] for v in values), 3) for i in range(3)] for label, values in out.items()})
# rows written in another order of the same five names
print("another order of the same names (400 rows, all new):")
for trial in range(6):
    acc = {"shipped": [], "rule": []}
    for seed in range(16701, 16711):
        rng = random.Random(seed * 31 + trial)
        order = list(E.NEW); rng.shuffle(order)
        rows, test = E.world(seed, 0, 400)
        moved = []
        for r in rows:
            said = dict(zip(r["classes"], r["shares"]))
            moved.append({"point": r["point"], "classes": order, "shares": [said[name] for name in order], "gold": r["gold"]})
        for label, read in (("shipped", E.by_place), ("rule", E.by_name)):
            centers, weights = E.student(moved, read, E.NEW)
            acc[label].append(judge(centers, weights, test, E.NEW)[0])
    fixed = sum(1 for a, b in zip(order, E.NEW) if a == b)
    print("  order", order, "names in their place:", fixed, {k: round(statistics.mean(v), 3) for k, v in acc.items()})
