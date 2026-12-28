import sys, time, statistics
sys.path.insert(0, 'repo/scenarios/one-queue-in-front-of-all-replicas/python/src')
sys.path.insert(0, 'repo/scenarios/one-queue-in-front-of-all-replicas/python/tests')
from lesson_support import LOAD, queue_by_the_clock, bound_on_arrival, fewest_in_flight, two_choices, at_random, load, idle_while_waiting, nearest_rank
from one_queue.solution import REQUESTS, REPLICAS, serve, in_turn, first_free, waits
from one_queue import practice_answer
assert serve(REQUESTS, REPLICAS, first_free) == queue_by_the_clock(REQUESTS, [0, 0, 0])
assert practice_answer.serve(REQUESTS, [0, 0, 12], first_free) == queue_by_the_clock(REQUESTS, [0, 0, 12])
print('lesson: wasted seconds in turn', idle_while_waiting(REQUESTS, serve(REQUESTS, REPLICAS, in_turn), REPLICAS), 'one queue', idle_while_waiting(REQUESTS, serve(REQUESTS, REPLICAS, first_free), REPLICAS))
print('lesson fewest in flight (ties lowest):', waits(bound_on_arrival(REQUESTS, 3, lambda turn, counts: counts.index(min(counts)))))
t = time.time()
reqs = load()
R = LOAD["replicas"]
work = sum(n for a, n in reqs); span = reqs[-1][0]
print('requests', len(reqs), 'span', span, 'work', work, 'load', round(work / (span * R), 3), 'long', sum(1 for a, n in reqs if n >= 20), 'mean need', round(work / len(reqs), 2))
rows = [('in turn', serve(reqs, R, in_turn)), ('at random', bound_on_arrival(reqs, R, at_random(1))), ('two choices', bound_on_arrival(reqs, R, two_choices(1))),
        ('fewest in flight', bound_on_arrival(reqs, R, fewest_in_flight(1))), ('one queue', serve(reqs, R, first_free))]
for name, served in rows:
    w = waits(served)
    print(f"{name:<18} mean {statistics.mean(w):7.2f}  median {statistics.median(w):5.1f}  p95 {nearest_rank(w, 95):4d}  longest {max(w):4d}  wait>10s {sum(1 for x in w if x > 10):5d}  no wait {sum(1 for x in w if x == 0):5d}  idle while waiting {idle_while_waiting(reqs, served, R):6d}")
print('seconds', round(time.time() - t, 1))
t = time.time()
print('oracle on 3000 requests:', serve(reqs[:3000], R, first_free) == queue_by_the_clock(reqs[:3000], [0] * R), round(time.time() - t, 1))
short = [(i, a, n) for i, (a, n) in enumerate(reqs) if n < 20]
for name, served in rows:
    w = [served[i][1] for i, a, n in short]
    print(f"{name:<18} short requests: mean wait {statistics.mean(w):6.2f}, wait longer than their own work {sum(1 for (i, a, n) in short if served[i][1] > n)}")
for R2 in (2, 4, 8):
    a = waits(serve(reqs, R2, in_turn)); b = waits(serve(reqs, R2, first_free))
    print('replicas', R2, 'in turn mean', round(statistics.mean(a), 2), 'one queue mean', round(statistics.mean(b), 2))
