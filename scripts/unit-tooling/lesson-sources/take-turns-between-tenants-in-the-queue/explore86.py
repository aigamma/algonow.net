import sys, time, statistics
sys.path.insert(0, 'repo/scenarios/take-turns-between-tenants-in-the-queue/python/src')
sys.path.insert(0, 'repo/scenarios/take-turns-between-tenants-in-the-queue/python/tests')
from lesson_support import RUN, load, first_come_another_way, turns_another_way, nearest_rank
from fair_turns.solution import REQUESTS, serve, first_come, take_turns, waits_of
from fair_turns import practice_answer
assert serve(REQUESTS, first_come) == first_come_another_way(REQUESTS) and serve(REQUESTS, take_turns) == turns_another_way(REQUESTS)
t = time.time()
reqs = load()
print('requests', len(reqs), 'batch', sum(1 for a, ten in reqs if ten == 'batch'), 'people', sum(1 for a, ten in reqs if ten != 'batch'))
a = serve(reqs, first_come); print('fifo seconds', round(time.time() - t, 1))
b = serve(reqs, take_turns); print('turns seconds', round(time.time() - t, 1))
print('oracle', a == first_come_another_way(reqs), b == turns_another_way(reqs), round(time.time() - t, 1))
for name, served in (('first come', a), ('take turns', b)):
    w = waits_of(reqs, served)
    people = [x for ten, ws in w.items() if ten != 'batch' for x in ws]
    batch = w['batch']
    print(f"{name:<11} people: mean {statistics.mean(people):6.2f} median {statistics.median(people)} p95 {nearest_rank(people, 95)} longest {max(people)} | wait more than 10 ticks: {sum(1 for x in people if x > 10)} of {len(people)} | batch: mean {statistics.mean(batch):6.1f} longest {max(batch)} | all: sum {sum(people) + sum(batch)} last tick {max(served)}")
s, refused = practice_answer.serve(reqs, take_turns, 50)
kept = [(r, x) for r, x in zip(reqs, s) if x is not None]
print('cap 50: refused', len(refused), 'of which batch', sum(1 for i in refused if reqs[i][1] == 'batch'), 'people waits mean', round(statistics.mean(x - r[0] for r, x in kept if r[1] != 'batch'), 2), 'batch longest', max(x - r[0] for r, x in kept if r[1] == 'batch'))
print('seconds', round(time.time() - t, 1))
