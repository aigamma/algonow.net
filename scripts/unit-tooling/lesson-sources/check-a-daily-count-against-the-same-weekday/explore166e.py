"""What Python gives for the other inputs of the figure test. Run from the lesson's python directory with PYTHONPATH=src;tests."""
import datetime
from same_weekday import solution as S, practice_answer as A
NAMES = S.NAMES
def name(start, day, names=NAMES):
    date = datetime.date.fromisoformat(start) + datetime.timedelta(days=day)
    return f"{date.isoformat()} {names[date.weekday()]}"
def run(label, start, counts, practice, weeks, low=70, high=140):
    off = lambda c, e: e is not None and c * 100 < e * low
    both = lambda c, e: e is not None and (c * 100 < e * low or c * 100 > e * high)
    usual = lambda cs, d: S.same_weekday(cs, d, weeks)
    old = [d for d, c in enumerate(counts) if off(c, S.yesterday(counts, d))]
    new = [d for d, c in enumerate(counts) if off(c, usual(counts, d))]
    ps = [d for d, c in enumerate(practice) if off(c, usual(practice, d))]
    pa = [d for d, c in enumerate(practice) if both(c, usual(practice, d))]
    print(label, "| shipped", old, "| rule", new, "| practice shipped", ps, "| answer", pa)
    for d in sorted(set(new + pa + old[-2:])):
        print("   day", d, name(start, d), "count", counts[d], "practice", practice[d], "yesterday", S.yesterday(counts, d), "usual", usual(counts, d), "practice usual", usual(practice, d))
two = [10, 10, 10, 10, 10, 4, 4, 11, 12, 10, 10, 10, 5, 4, 4, 11, 10, 10, 10, 4, 4]
two_p = list(two); two_p[16] = 30
run("two", "2028-02-23", two, two_p, 2)
print("   names", [name("2028-02-23", d) for d in (0, 5, 6, 7, 12, 14, 16, 19, 20)])
many = list(S.COUNTS); many[30] = 500; many[41] = 150
run("many", "2026-01-05", many, A.COUNTS, 4)
edge = [c * 2 for c in S.COUNTS]; edge[10] = 2400
edge_p = list(edge); edge_p[38] = 2400
run("edge", "2000-02-01", edge, edge_p, 5, 70, 110)
print("   names", [name("2000-02-01", d) for d in (0, 27, 28, 29, 35, 38, 40, 41)])
print("   five Thursdays", [edge[d] for d in range(3, 38, 7)], "five Mondays", [edge[d] for d in range(0, 35, 7)])
