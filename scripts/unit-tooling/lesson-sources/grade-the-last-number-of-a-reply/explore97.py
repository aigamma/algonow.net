import sys, math, time as clock
sys.path.insert(0, 'repo/scenarios/grade-the-last-number-of-a-reply/python/src')
sys.path.insert(0, 'repo/scenarios/grade-the-last-number-of-a-reply/python/tests')
from lesson_support import *
from last_number.solution import CASES, contains, number_of, last_number, by_last_number
from last_number import practice_answer as pa, starter
t = clock.time()
cases = replies()
print('cases', len(cases), 'right', sum(1 for c in cases if c[2]), 'by model', {m: (sum(1 for c in cases if c[3] == m), sum(1 for c in cases if c[3] == m and c[2])) for m in MODELS})
for c in cases[:8]: print('  ', c)
bad = 0
for gold, reply, right, model in cases:
    if last_number(reply) != last_number_another_way(reply) or by_last_number(gold, reply) != graded_another_way(gold, reply): bad += 1
print('oracle mismatches', bad)
def table(grade):
    out = {'agree': 0, 'false right': 0, 'false wrong': 0}
    for gold, reply, right, model in cases:
        g = grade(gold, reply)
        out['agree'] += g == right; out['false right'] += (g and not right); out['false wrong'] += (right and not g)
    return out
print('shipped', table(contains)); print('rule   ', table(by_last_number))
for m in MODELS:
    mine = [c for c in cases if c[3] == m]
    print(m, 'true', sum(1 for c in mine if c[2]), 'shipped', sum(1 for g, r, x, _ in mine if contains(g, r)), 'rule', sum(1 for g, r, x, _ in mine if by_last_number(g, r)), 'of', len(mine))
# reasons for the false rights of what shipped
fr = [(g, r) for g, r, x, m in cases if contains(g, r) and not x]
print('shipped false right: gold is the last number', sum(1 for g, r in fr if graded_another_way(g, r)), 'gold stands as a number of its own somewhere', sum(1 for g, r in fr if any(number_another_way(w) is not None and Decimal(str(number_another_way(w))) == Decimal(g) for w in r.split())), 'only inside another number', sum(1 for g, r in fr if not any(number_another_way(w) is not None and Decimal(str(number_another_way(w))) == Decimal(g) for w in r.split())))
fw = [(g, r) for g, r, x, m in cases if x and not contains(g, r)]
print('shipped false wrong', len(fw), 'with a comma', sum(1 for g, r in fw if ',' in r.replace(', which', '')), fw[:3])
rfw = [(g, r) for g, r, x, m in cases if x and not by_last_number(g, r)]; rfr = [(g, r) for g, r, x, m in cases if by_last_number(g, r) and not x]
print('rule false wrong', len(rfw), rfw[:2], 'rule false right', len(rfr), rfr[:2])
marked = replies(markers=True)
print('markers: replies with a marker', sum(1 for c in marked if 'Answer:' in c[1]), 'by model', {m: sum(1 for c in marked if c[3] == m and 'Answer:' in c[1]) for m in MODELS})
am = [after_marker(g, r) for g, r, x, m in marked]
print('marker grader: graded', sum(1 for a in am if a is not None), 'agree among graded', sum(1 for a, c in zip(am, marked) if a is not None and a == c[2]), 'no marker', sum(1 for a in am if a is None), 'right among no marker', sum(1 for a, c in zip(am, marked) if a is None and c[2]), 'agree when no marker counts as wrong', sum(1 for a, c in zip(am, marked) if bool(a) == c[2]))
print('rule on marked', sum(1 for g, r, x, m in marked if by_last_number(g, r) == x), 'shipped on marked', sum(1 for g, r, x, m in marked if contains(g, r) == x))
exact = lambda g, r: r.strip().rstrip('.') == g
print('whole reply equals gold', table(exact))
rd = rounded(9702)
print('rounded: cases', len(rd), 'right', sum(1 for c in rd if c[2]), 'wrong within 1%', sum(1 for c in rd if not c[2] and c[3] < 0.01))
print('exact rule agree', sum(1 for g, r, x, d in rd if starter.by_last_number(g, r) == x), 'right marked wrong', sum(1 for g, r, x, d in rd if x and not starter.by_last_number(g, r)))
print('tolerance agree', sum(1 for g, r, x, d in rd if pa.by_last_number(g, r) == x), 'right marked wrong', sum(1 for g, r, x, d in rd if x and not pa.by_last_number(g, r)), 'wrong marked right', sum(1 for g, r, x, d in rd if not x and pa.by_last_number(g, r)))
print(rd[:3])
print('seconds', round(clock.time() - t, 2))
