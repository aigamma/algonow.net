"""Lesson 146, second look: requests of different lengths, several balancers, and a report that is old.

Time goes in ticks. A replica works on `slots` requests at a time; a request needs a seeded number of ticks of
work (most are short and a few are long). The report says how many requests each replica holds (running or
waiting), and is written again every `every` ticks. Requests come to `balancers` balancers in turn; a balancer
sees the report, and with `own` also the requests it has sent itself since the report was written."""
import random


def least(view, rng):
    best = 0
    for place in range(1, len(view)):
        if view[place] < view[best]:
            best = place
    return best


def anyone(view, rng):
    return int(rng.random() * len(view))


def two(view, rng):
    one = int(rng.random() * len(view))
    other = int(rng.random() * (len(view) - 1))
    if other >= one:
        other += 1
    return one if view[one] <= view[other] else other


def work(rng):
    """Ticks of work of a request: 1 to 8 for 9 requests in 10, and 20 to 60 for the tenth."""
    if rng.random() < 0.9:
        return 1 + int(rng.random() * 8)
    return 20 + int(rng.random() * 41)


def run(policy, seed, replicas=8, slots=4, ticks=6000, load=0.8, every=4, balancers=1, own=False, turn=False):
    rng = random.Random(seed)
    mean_work = 0.9 * 4.5 + 0.1 * 40
    rate = load * replicas * slots / mean_work          # arrivals a tick
    running = [[] for _ in range(replicas)]             # ticks of work left of the requests a replica works on
    waiting = [[] for _ in range(replicas)]             # (arrival tick, work) of the requests that wait
    report = [0] * replicas
    sent = [[0] * replicas for _ in range(balancers)]   # what a balancer has sent since the report
    waits, longest, next_balancer, next_turn = [], 0, 0, 0
    for tick in range(ticks):
        if tick % every == 0:
            report = [len(running[place]) + len(waiting[place]) for place in range(replicas)]
            sent = [[0] * replicas for _ in range(balancers)]
        count = int(rate) + (1 if rng.random() < rate - int(rate) else 0)
        for _ in range(count):
            mine = next_balancer % balancers
            next_balancer += 1
            if turn:
                place = next_turn % replicas
                next_turn += 1
            else:
                view = [report[at] + (sent[mine][at] if own else 0) for at in range(replicas)]
                place = policy(view, rng)
            sent[mine][place] += 1
            waiting[place].append((tick, work(rng)))
        for place in range(replicas):
            while len(running[place]) < slots and waiting[place]:
                arrived, need = waiting[place].pop(0)
                waits.append(tick - arrived)
                running[place].append(need)
            running[place] = [left - 1 for left in running[place] if left > 1]
            longest = max(longest, len(waiting[place]))
    waits.sort()
    return sum(waits) / len(waits), waits[int(0.99 * len(waits))], longest


if __name__ == "__main__":
    def show(name, **options):
        rows = [run(options.pop("policy", least), seed, **options) if False else None for seed in ()]
    for every in (1, 4, 10, 30):
        print(f"report every {every} ticks, 1 balancer")
        for name, policy, extra in (("least of all", least, {}), ("two choices", two, {}), ("at random", anyone, {}), ("in turn", least, {"turn": True}),
                                    ("least of all + own", least, {"own": True}), ("two choices + own", two, {"own": True})):
            rows = [run(policy, seed, every=every, **extra) for seed in (1, 2, 3)]
            print(f"   {name:<20}" + "  ".join(f"mean wait {row[0]:7.2f} p99 {row[1]:>4} longest {row[2]:>4}" for row in rows))
    for balancers in (4, 16):
        for every in (4, 10):
            print(f"report every {every} ticks, {balancers} balancers")
            for name, policy, extra in (("least of all", least, {}), ("two choices", two, {}), ("at random", anyone, {}),
                                        ("least of all + own", least, {"own": True}), ("two choices + own", two, {"own": True})):
                rows = [run(policy, seed, every=every, balancers=balancers, **extra) for seed in (1, 2, 3)]
                print(f"   {name:<20}" + "  ".join(f"mean wait {row[0]:7.2f} p99 {row[1]:>4} longest {row[2]:>4}" for row in rows))
