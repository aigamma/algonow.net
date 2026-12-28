"""Breakdowns for the measurement tests of lesson 166. Run from the lesson's python directory with PYTHONPATH=src;tests."""
import statistics
import lesson_support as S
from same_weekday import solution
R = S.RUN
def per_weekday(expect, kind_wanted, flagged=True, **world):
    out = [0] * 7
    for number in range(R["years"]):
        counts, kinds = S.year(R["seed"] + number, **world)
        for day in range(R["first"], R["days"]):
            if kinds[day] == kind_wanted and solution.off(counts[day], expect(counts, day)) == flagged:
                out[day % 7] += 1
    return out
print("incidents by weekday", [sum(S.year(R["seed"] + n)[1][d] == "incident" for n in range(10) for d in range(56, 420) if d % 7 == w) for w in range(7)])
print("plain by weekday", [sum(S.year(R["seed"] + n)[1][d] == "plain" for n in range(10) for d in range(56, 420) if d % 7 == w) for w in range(7)])
print("shipped false by weekday", per_weekday(solution.yesterday, "plain"))
print("shipped caught by weekday", per_weekday(solution.yesterday, "incident"))
print("shipped missed by weekday", per_weekday(solution.yesterday, "incident", False))
print("mean of week false by weekday", per_weekday(S.mean_of_week, "plain"))
print("mean of week missed by weekday", per_weekday(S.mean_of_week, "incident", False))
print("rule caught by weekday", per_weekday(solution.same_weekday, "incident"))
print("last week missed", per_weekday(lambda c, d: solution.same_weekday(c, d, 1), "incident", False))
# why last week misses: the day a week before was an incident or a holiday or just noise?
why = {"incident": 0, "holiday": 0, "plain": 0}
for n in range(10):
    counts, kinds = S.year(R["seed"] + n)
    for d in range(56, 420):
        if kinds[d] == "incident" and not solution.off(counts[d], counts[d - 7]):
            why[kinds[d - 7]] += 1
print("last week misses, by the kind of the day a week before", why)
# share of the loss
worst = []
for n in range(10):
    counts, kinds = S.year(R["seed"] + n)
    for d in range(56, 420):
        if kinds[d] == "incident":
            worst.append(counts[d] / (S.BASE[d % 7] * (1 + R["growth"]) ** d))
print("incident share of the usual: min, median, max", round(min(worst), 3), round(statistics.median(worst), 3), round(max(worst), 3))
# plain day shares against the rule's expectation
shares = []
for n in range(10):
    counts, kinds = S.year(R["seed"] + n)
    for d in range(56, 420):
        if kinds[d] == "plain":
            shares.append(counts[d] / solution.same_weekday(counts, d))
shares.sort()
print("plain day over expected: min, 1%, median, 99%, max", [round(shares[i], 3) for i in (0, len(shares) // 100, len(shares) // 2, len(shares) * 99 // 100, -1)])
inc = []
for n in range(10):
    counts, kinds = S.year(R["seed"] + n)
    for d in range(56, 420):
        if kinds[d] == "incident":
            inc.append(counts[d] / solution.same_weekday(counts, d))
inc.sort()
print("incident over expected: min, median, max", round(inc[0], 3), round(inc[len(inc) // 2], 3), round(inc[-1], 3))
# other thresholds for the rule
for low in (60, 65, 70, 75, 80, 85):
    found = {"incident": 0, "plain": 0, "holiday": 0}
    for n in range(10):
        counts, kinds = S.year(R["seed"] + n)
        for d in range(56, 420):
            if counts[d] * 100 < solution.same_weekday(counts, d) * low:
                found[kinds[d]] += 1
    print("rule with limit", low, found)
for low in (60, 65, 70, 75, 80, 85):
    found = {"incident": 0, "plain": 0, "holiday": 0}
    for n in range(10):
        counts, kinds = S.year(R["seed"] + n, noise=0.12)
        for d in range(56, 420):
            if counts[d] * 100 < solution.same_weekday(counts, d) * low:
                found[kinds[d]] += 1
    print("noise 0.12, rule with limit", low, found)
# other seed
for seed in (26601, 36601):
    tot = {}
    for name, expect in (("shipped", solution.yesterday), ("rule", solution.same_weekday), ("last week", lambda c, d: solution.same_weekday(c, d, 1))):
        found = {"incident": 0, "plain": 0, "holiday": 0}
        n_inc = 0
        for n in range(10):
            counts, kinds = S.year(seed + n)
            n_inc += kinds[56:].count("incident")
            for d in range(56, 420):
                if solution.off(counts[d], expect(counts, d)):
                    found[kinds[d]] += 1
        tot[name] = found
    print("seed", seed, n_inc, tot)
