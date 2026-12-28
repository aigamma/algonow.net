"""Lesson 167 exploration 2: how many new rows, with and without a prior, over ten seeds."""
import math, random, statistics
import explore167 as E
def judge(centers, weights, test, classes, prior):
    total = sum(weights); right = 0; per = {name: [0, 0] for name in classes}
    for kind, point in test:
        best = None
        for place, center in enumerate(centers):
            if center is None: continue
            score = -sum((a - b) ** 2 for a, b in zip(point, center)) / (2 * 1.2 ** 2) + (math.log(weights[place] / total) if prior else 0.0)
            if best is None or score > best[0]: best = (score, classes[place])
        per[kind][1] += 1
        if best[1] == kind: right += 1; per[kind][0] += 1
    return right / len(test), per["shipping"][0] / per["shipping"][1], per["returns"][0] / per["returns"][1]
for new in (40, 100, 200, 400):
    for prior in (True, False):
        out = {}
        for seed in range(16701, 16711):
            rows, test = E.world(seed, 600, new)
            for label, chosen, read in (("shipped", rows, E.by_place), ("rule", rows, E.by_name), ("new only", [r for r in rows if r["classes"] is E.NEW], E.by_name)):
                centers, weights = E.student(chosen, read, E.NEW)
                out.setdefault(label, []).append(judge(centers, weights, test, E.NEW, prior))
        print(f"new {new:>3} prior {str(prior):<5}", {label: [round(statistics.mean(v[i] for v in values), 3) for i in range(3)] for label, values in out.items()})
