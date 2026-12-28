import sys, pathlib, time
root = pathlib.Path('repo/scenarios/hedge-a-slow-request-after-a-delay/python').resolve()
sys.path.insert(0, str(root / 'src')); sys.path.insert(0, str(root / 'tests'))
from hedged_requests.solution import percentile, waited, waited_shipped, replies, TIMEOUT
from hedged_requests import practice_answer
import lesson_support as L
t = time.time()
calls = L.simulated_calls()
firsts = [f for f, s in calls]
print('calls', len(calls), 'slow firsts (>1.5):', sum(1 for f in firsts if f > 1.5), 'firsts p50 p90 p95 p98 p99', [percentile(firsts, p) for p in (50, 90, 95, 98, 99)])
old, old_attempts = replies(calls, waited_shipped, TIMEOUT)
print('shipped p50 p95 p99 max', [percentile(old, p) for p in (50, 95, 99)], max(old), 'attempts', old_attempts, 'over 1 s:', sum(1 for x in old if x > 1.0), 'over 3:', sum(1 for x in old if x > 3.0))
for share in (50, 90, 95, 98, 99):
    delay = percentile(firsts, share)
    new, attempts = replies(calls, waited, delay)
    print('share', share, 'delay', delay, 'p50 p95 p99 max', [percentile(new, p) for p in (50, 95, 99)], max(new), 'attempts', attempts, 'extra', attempts - len(calls), 'over 1 s:', sum(1 for x in new if x > 1.0), 'slower than shipped:', sum(1 for a, b in zip(new, old) if a > b))
new, attempts = replies(calls, waited, 0.0)
print('both at once: p50 p95 p99 max', [percentile(new, p) for p in (50, 95, 99)], max(new), 'attempts', attempts)
single = [f for f in firsts]
print('one attempt, no timeout: p50 p95 p99 max', [percentile(single, p) for p in (50, 95, 99)], max(single))
heavy = L.simulated_heavy_requests()
hf = [f for f, s in heavy]
d = percentile(hf, 95)
hn, ha = replies(heavy, waited, d)
ho, hoa = replies(heavy, waited_shipped, TIMEOUT)
print('heavy: delay', d, 'first only p99', percentile(hf, 99), 'rule p50 p95 p99', [percentile(hn, p) for p in (50, 95, 99)], 'attempts', ha, 'shipped p99', percentile(ho, 99), 'shipped attempts', hoa, 'faster by rule than first:', sum(1 for a, b in zip(hn, hf) if a < b))
delay = percentile(firsts, 95)
stopped = sum(practice_answer.work(f, s, delay) for f, s in calls)
full = sum(f + (s if f > delay else 0) for f, s in calls)
one = sum(firsts)
shipped_work = sum((f if f <= TIMEOUT else TIMEOUT + s) for f, s in calls)
print('replica seconds: stopped', round(stopped, 1), 'full', round(full, 1), 'single', round(one, 1), 'as shipped (dropped at timeout)', round(shipped_work, 1))
print('seconds', round(time.time() - t, 1))
