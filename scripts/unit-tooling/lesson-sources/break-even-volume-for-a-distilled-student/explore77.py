import sys, math
sys.path.insert(0, 'repo/scenarios/break-even-volume-for-a-distilled-student/python/src')
sys.path.insert(0, 'repo/scenarios/break-even-volume-for-a-distilled-student/python/tests')
from lesson_support import first_month_repaid, bills, VOLUMES, SHARES
from break_even import solution, practice_answer
for name, volume, escalated in solution.FEATURES:
    got = solution.months(volume, escalated)
    want = first_month_repaid(solution, volume, escalated)
    print(name, got, want, None if got is None else math.ceil(got), 'practice', practice_answer.months(volume, escalated, 60.0), first_month_repaid(solution, volume, escalated, 60))
within12 = within24 = later = never = dis = 0
cells = []
for volume in VOLUMES:
    for share in SHARES:
        got = solution.months(volume, share)
        want = first_month_repaid(solution, volume, share)
        if (got is None) != (want is None and (got is None or got > 1200)): pass
        if got is not None and got <= 1200 and math.ceil(got) != want and not (abs(got - round(got)) < 1e-9 and want == round(got)): dis += 1
        if got is None: never += 1
        elif got <= 12: within12 += 1
        elif got <= 24: within24 += 1
        else: later += 1
print('grid', len(VOLUMES) * len(SHARES), 'within 12 months', within12, 'within 13 to 24', within24, 'later', later, 'never', never, 'oracle disagreements', dis)
t, s = solution.request_cost(solution.TEACHER), solution.request_cost(solution.STUDENT)
print('escalation share at which nothing is saved', 1 - s / t, 'ratio', t / s)
print('volume a month to be repaid in 12 months at 15%:', solution.break_even(0.15) / 12, 'in 24:', solution.break_even(0.15) / 24)
print('break even requests at 0, 0.15, 0.5, 0.9:', [round(solution.break_even(x)) for x in (0, 0.15, 0.5, 0.9)])
hosting = [(v, sh) for v in VOLUMES for sh in SHARES if practice_answer.months(v, sh, 60.0) is None]
print('with hosting: never', len(hosting), 'within 12', sum(1 for v in VOLUMES for sh in SHARES if (practice_answer.months(v, sh, 60.0) or 9999) <= 12))
dis2 = 0
for v in VOLUMES:
    for sh in SHARES:
        got = practice_answer.months(v, sh, 60.0); want = first_month_repaid(solution, v, sh, 60)
        if got is None or got > 1200:
            if want is not None: dis2 += 1
        elif math.ceil(got) != want and not (abs(got - round(got)) < 1e-9 and want == round(got)): dis2 += 1
print('oracle disagreements with hosting', dis2)
