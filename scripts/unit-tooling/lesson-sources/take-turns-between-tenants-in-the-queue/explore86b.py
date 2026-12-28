import sys, statistics
sys.path.insert(0, 'repo/scenarios/take-turns-between-tenants-in-the-queue/python/src')
sys.path.insert(0, 'repo/scenarios/take-turns-between-tenants-in-the-queue/python/tests')
from lesson_support import RUN, load, nearest_rank
from fair_turns.solution import serve, first_come, take_turns, waits_of

def paced(requests, tenant, every):
    """First come, first served, with the requests of one tenant let into the queue at most one in `every` ticks."""
    let_in = []
    free = 0
    for number, (arrives, name) in enumerate(requests):
        at = arrives
        if name == tenant:
            at = max(arrives, free)
            free = at + every
        let_in.append((at, number))
    let_in.sort()
    served_at = [None] * len(requests)
    tick = 0
    for at, number in let_in:
        tick = max(tick, at)
        served_at[number] = tick
        tick += 1
    return served_at

reqs = load()
for every in (2, 3, 4, 5):
    s = paced(reqs, 'batch', every)
    w = waits_of(reqs, s)
    people = [x for ten, ws in w.items() if ten != 'batch' for x in ws]
    used = set(s)
    held = 0
    batch = sorted((a, t) for (a, ten), t in zip(reqs, s) if ten == 'batch')
    # ticks in which nothing is served while a batch request has arrived and is not served yet
    waiting_span = set()
    for a, t in batch:
        waiting_span.update(range(a, t))
    idle_while_held = len([t for t in waiting_span if t not in used])
    print(f"one in {every}: people mean {statistics.mean(people):.2f} p95 {nearest_rank(people, 95)} longest {max(people)} | batch mean {statistics.mean(w['batch']):.1f} longest {max(w['batch'])} | idle ticks while a batch request is held back {idle_while_held} | last tick {max(s)}")
for name, choose in (('first come', first_come), ('turns', take_turns)):
    s = serve(reqs, choose); used = set(s)
    span = set()
    for (a, ten), t in zip(reqs, s):
        span.update(range(a, t))
    print(name, 'idle ticks while any request waits', len([t for t in span if t not in used]))
