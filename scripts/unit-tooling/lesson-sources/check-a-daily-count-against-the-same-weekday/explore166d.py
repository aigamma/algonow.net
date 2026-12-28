"""More breakdowns for lesson 166. Run from the lesson's python directory with PYTHONPATH=src;tests."""
import statistics
from fractions import Fraction
import lesson_support as S
from same_weekday import solution, practice_answer, starter
R = S.RUN
# the practice world
low3 = 0; other = 0; missed = []
n_inc = 0
for n in range(10):
    counts, kinds = S.year(R["seed"] + n, doubles=10)
    n_inc += kinds[56:].count("incident")
    for d in range(56, 420):
        e = practice_answer.same_weekday(counts, d)
        if kinds[d] == "plain" and practice_answer.off(counts[d], e):
            lows = sum(1 for b in range(d - 35, d, 7) if kinds[b] in ("incident", "holiday"))
            if lows >= 3: low3 += 1
            else: other += 1
        if kinds[d] == "incident" and not practice_answer.off(counts[d], e):
            missed.append((n, d, counts[d], e, [kinds[b] for b in range(d - 35, d, 7)]))
print("practice world incidents", n_inc, "plain flagged too high after 3 low days:", low3, "other:", other)
print("missed incidents in the practice world", missed)
# doubles: share over expected
sh = []
for n in range(10):
    counts, kinds = S.year(R["seed"] + n, doubles=10)
    for d in range(56, 420):
        if kinds[d] == "double":
            sh.append(counts[d] / practice_answer.same_weekday(counts, d))
sh.sort(); print("double over expected min/median/max", round(sh[0], 3), round(sh[len(sh)//2], 3), round(sh[-1], 3))
# HIGH choice
for high in (120, 130, 140, 150, 160, 180):
    f = {"plain": 0, "double": 0}
    for n in range(10):
        counts, kinds = S.year(R["seed"] + n, doubles=10)
        for d in range(56, 420):
            if kinds[d] in f and counts[d] * 100 > practice_answer.same_weekday(counts, d) * high:
                f[kinds[d]] += 1
    print("high", high, f)
# from scratch: plain world, rule and shipped with fractions and own median
def scratch(world):
    out = {"shipped": [0, 0, 0], "rule": [0, 0, 0]}
    idx = {"incident": 0, "plain": 1, "holiday": 2}
    for n in range(10):
        counts, kinds = S.year(R["seed"] + n, **world)
        for d in range(56, 420):
            if Fraction(counts[d], counts[d - 1]) < Fraction(7, 10):
                out["shipped"][idx[kinds[d]]] += 1
            five = sorted(counts[d - 7 * k] for k in range(1, 6))
            if Fraction(counts[d], five[2]) < Fraction(7, 10):
                out["rule"][idx[kinds[d]]] += 1
    return out
print("scratch plain", scratch({}))
print("scratch noise", scratch({"noise": 0.12}))
# the rule's time to heal after a lasting drop: how many days after the drop are flagged, by days since the drop
since = {}
for n in range(10):
    counts, kinds = S.year(R["seed"] + n)
    counts = [c if d < 200 else round(c * 0.6) for d, c in enumerate(counts)]
    for d in solution.alerts(counts, solution.same_weekday):
        if d >= 200 and kinds[d] == "plain":
            since[(d - 200) // 7] = since.get((d - 200) // 7, 0) + 1
print("rule after a lasting drop, flagged plain days by week since the drop", sorted(since.items()))
print("lasting", S.lasting_drop())
# zero counts: a day with no file
print(solution.off(0, 1136), solution.off(0, 0), solution.off(5, 0))
