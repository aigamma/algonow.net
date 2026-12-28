import sys, collections
sys.path.insert(0, 'repo/scenarios/time-to-first-token-and-token-rate/python/src')
sys.path.insert(0, 'repo/scenarios/time-to-first-token-and-token-rate/python/tests')
from lesson_support import traffic, measure_another_way, longest_gap_another_way, RUN
from stream_timing.solution import measure, alert_shipped, reasons, REQUESTS, LIMIT_TOTAL, LIMIT_FIRST, LIMIT_RATE
from stream_timing import practice_answer
for name, sent, chunks in REQUESTS:
    assert measure(sent, chunks) == measure_another_way(sent, chunks), name
    assert practice_answer.longest_gap(chunks) == longest_gap_another_way(chunks), name
rows = traffic()
print('requests', len(rows), 'problems', dict(collections.Counter(tuple(p) for i, s, c, p in rows).most_common()))
dis = 0
shipped = []; ours = []; gap = []
for name, sent, chunks, problems in rows:
    m = measure(sent, chunks)
    o = measure_another_way(sent, chunks)
    if m[0] != o[0] or m[2] != o[2] or m[3] != o[3] or (m[1] is None) != (o[1] is None) or (m[1] is not None and abs(m[1] - o[1]) > 1e-9): dis += 1
    if practice_answer.longest_gap(chunks) != longest_gap_another_way(chunks): dis += 1
    shipped.append(alert_shipped(m[2])); r = reasons(m[0], m[1]); ours.append(r); gap.append(practice_answer.reasons_with_gap(m[0], m[1], practice_answer.longest_gap(chunks)))
print('oracle disagreements', dis)
healthy = [not p for i, s, c, p in rows]
n = len(rows)
sa = sum(shipped); print('as shipped alerts', sa, 'of them healthy', sum(1 for a, h in zip(shipped, healthy) if a and h), round(100 * sum(1 for a, h in zip(shipped, healthy) if a and h) / sa, 1), '%')
prob = [i for i, h in enumerate(healthy) if not h]
print('requests with a problem', len(prob), 'quiet as shipped', sum(1 for i in prob if not shipped[i]), round(100 * sum(1 for i in prob if not shipped[i]) / len(prob), 1), '%')
for kind in ('slow start', 'slow flow', 'stalled', 'no token'):
    idx = [i for i, row in enumerate(rows) if kind in row[3]]
    print(f"  {kind:<11} {len(idx):>4}  alert as shipped {sum(1 for i in idx if shipped[i]):>4}  alert with the two measures {sum(1 for i in idx if ours[i]):>4}  with the gap {sum(1 for i in idx if gap[i]):>4}")
oa = sum(1 for r in ours if r); print('two measures: alerts', oa, 'of them healthy', sum(1 for r, h in zip(ours, healthy) if r and h), 'problems quiet', sum(1 for i in prob if not ours[i]))
ga = sum(1 for r in gap if r); print('with the gap: alerts', ga, 'of them healthy', sum(1 for r, h in zip(gap, healthy) if r and h), 'problems quiet', sum(1 for i in prob if not gap[i]))
long_healthy = [i for i, (row, h) in enumerate(zip(rows, healthy)) if h and sum(c for a, c in row[2]) > 400]
print('healthy answers of more than 400 tokens', len(long_healthy), 'alert as shipped', sum(1 for i in long_healthy if shipped[i]))
tot = [measure(s, c)[2] for i, s, c, p in rows if c]; toks = [sum(k for a, k in c) for i, s, c, p in rows if c]
import statistics
print('correlation of total time and tokens', round(statistics.correlation(tot, toks), 3))
firsts = sorted(measure(s, c)[0] for i, s, c, p in rows if c); print('median first token', firsts[len(firsts) // 2], 'median total', sorted(tot)[len(tot) // 2])
# why do some stalls stay quiet with the two measures: their average rate
st = [i for i, row in enumerate(rows) if row[3] == ['stalled']]
print('stalled only', len(st), 'with a rate under the limit', sum(1 for i in st if 'slow flow' in ours[i]), 'quiet', sum(1 for i in st if not ours[i]))
