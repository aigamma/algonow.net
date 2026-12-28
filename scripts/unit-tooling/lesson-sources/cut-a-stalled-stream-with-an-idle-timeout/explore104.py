import sys, random
sys.path.insert(0, 'repo/scenarios/cut-a-stalled-stream-with-an-idle-timeout/python/src')
sys.path.insert(0, 'repo/scenarios/cut-a-stalled-stream-with-an-idle-timeout/python/tests')
from lesson_support import *
from idle_timeout import solution as sol, practice_answer as pa, starter
TOTAL = 120.0
ss = streams()
kinds = [k for k, t, d in ss]
print('streams', len(ss), {k: kinds.count(k) for k in ('healthy', 'stalled', 'never started')})
healthy = [(t, d) for k, t, d in ss if k == 'healthy']; broken = [(t, d) for k, t, d in ss if k != 'healthy']
print('healthy: longer than 120 s', sum(1 for t, d in healthy if t[-1] > 120), 'longer than 30', sum(1 for t, d in healthy if t[-1] > 30), 'longer than 60', sum(1 for t, d in healthy if t[-1] > 60),
      'first chunk after more than 5', sum(1 for t, d in healthy if t[0] > 5), 'after more than 10', sum(1 for t, d in healthy if t[0] > 10), 'a pause over 10 between chunks', sum(1 for t, d in healthy if any(b - a > 10 for a, b in zip(t, t[1:]))), 'a pause over 5', sum(1 for t, d in healthy if any(b - a > 5 for a, b in zip(t, t[1:]))))
sh = [sol.total_only(t, d, TOTAL) for k, t, d in ss]
print('as shipped: waited in all', round(sum(w for h, w in sh)), 'on broken', round(sum(sol.total_only(t, d, TOTAL)[1] for t, d in broken)), 'mean on broken', round(sum(sol.total_only(t, d, TOTAL)[1] for t, d in broken) / len(broken), 1), 'healthy timed out', sum(1 for t, d in healthy if sol.total_only(t, d, TOTAL)[0] != 'finished'))
for idle in (2, 5, 10, 20, 30):
    res_h = [sol.with_idle(t, d, TOTAL, idle) for t, d in healthy]; res_b = [sol.with_idle(t, d, TOTAL, idle) for t, d in broken]
    print('idle', idle, 'healthy cut as stalled', sum(1 for h, w in res_h if h == 'stalled'), 'healthy timed out', sum(1 for h, w in res_h if h == 'timed out'), 'mean wait on broken', round(sum(w for h, w in res_b) / len(broken), 1),
          'waited in all', round(sum(w for h, w in res_h) + sum(w for h, w in res_b)))
for total in (30, 60):
    r = [sol.total_only(t, d, total) for t, d in healthy]
    print('total limit', total, 'alone: healthy cut', sum(1 for h, w in r if h != 'finished'), 'mean wait on broken', total)
for idle, first in ((5, 5), (5, 30), (2, 30), (10, 30)):
    res_h = [pa.with_idle(t, d, TOTAL, idle, first) for t, d in healthy]; res_b = [pa.with_idle(t, d, TOTAL, idle, first) for t, d in broken]
    print('idle', idle, 'first', first, 'healthy cut as stalled', sum(1 for h, w in res_h if h == 'stalled'), 'mean wait on broken', round(sum(w for h, w in res_b) / len(broken), 1), 'never started wait', {w for (t, d), (h, w) in zip(broken, res_b) if not t})
print('starter with idle 5 (first unused): healthy cut', sum(1 for t, d in healthy if starter.with_idle(t, d, TOTAL, 5, 30)[0] == 'stalled'))
# oracle
bad = 0
for k, t, d in ss[:1500]:
    for idle in (2, 10):
        if sol.with_idle(t, d, TOTAL, idle) != played(t, d, TOTAL, idle): bad += 1
    if sol.total_only(t, d, TOTAL) != played(t, d, TOTAL): bad += 1
    if pa.with_idle(t, d, TOTAL, 5, 30) != played(t, d, TOTAL, 5, 30): bad += 1
print('oracle mismatches', bad)
for name, (t, d) in sol.STREAMS.items():
    print(name, sol.with_idle(t, d, TOTAL, 10.0), played(t, d, TOTAL, 10.0), sol.total_only(t, d, TOTAL), played(t, d, TOTAL))
