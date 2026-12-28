"""What Python gives for more inputs of the figure test. Run from the lesson's python directory with PYTHONPATH=src;tests."""
import datetime
from same_weekday import solution as S, practice_answer as A
def name(start, day):
    date = datetime.date.fromisoformat(start) + datetime.timedelta(days=day)
    return f"{date.isoformat()} {S.NAMES[date.weekday()]}"
def run(label, start, counts, practice, weeks, low=70, high=140):
    off = lambda c, e: e is not None and c * 100 < e * low
    both = lambda c, e: e is not None and (c * 100 < e * low or c * 100 > e * high)
    usual = lambda cs, d: S.same_weekday(cs, d, weeks)
    old = [d for d, c in enumerate(counts) if off(c, S.yesterday(counts, d))]
    new = [d for d, c in enumerate(counts) if off(c, usual(counts, d))]
    ps = [d for d, c in enumerate(practice) if off(c, usual(practice, d))]
    pa = [d for d, c in enumerate(practice) if both(c, usual(practice, d))]
    print(label, "| shipped", old, "| rule", new, "| practice shipped", ps, "| answer", pa)
    for d in sorted(set(new + pa + old[-1:])):
        u, pu = usual(counts, d), usual(practice, d)
        print("   day", d, name(start, d), "count", counts[d], "practice", practice[d], "yesterday", S.yesterday(counts, d), "usual", u, "practice usual", pu,
              "| in 100 of yesterday", counts[d] * 100 // S.yesterday(counts, d), "of usual", counts[d] * 100 // u if u else None, "practice of usual", practice[d] * 100 // pu if pu else None)
C = S.COUNTS
def put(changes, base=C):
    out = list(base)
    for day, value in changes.items(): out[day] = value
    return out
run("least", "2026-01-05", C, put({38: 1100}), 5, 70, 101)
run("most", "2026-01-05", C, put({39: 2400}), 5, 70, 240)
flat = lambda monday: [1000, 1000, 1000, 1000, 1000, 9, 300] * 2 + [monday, 1000, 1000, 1000, 1000, 9, 300]
run("low1", "2026-01-05", flat(9), put({16: 2400}, flat(9)), 2, 1, 140)
run("low99", "2026-01-05", flat(500), put({16: 2400}, flat(500)), 2, 99, 140)
run("late", "2099-12-31", C, A.COUNTS, 5)
run("twoMissed", "2026-01-05", put({36: 600}), put({36: 600, 38: 2062}), 5)
