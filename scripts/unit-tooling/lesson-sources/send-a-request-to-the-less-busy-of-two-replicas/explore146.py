"""Lesson 146, before it is written: which replica gets a request when the report of the loads is old.

Time goes in ticks. In a tick `arrivals` requests come in (a seeded number around a mean), each replica finishes
up to `rate` of the requests it holds, and every `every` ticks the report of the loads is written again. A policy
picks a replica for a request from the report (and never from the loads themselves)."""
import random


def least_of_all(report, rng):
    best = 0
    for place in range(1, len(report)):
        if report[place] < report[best]:
            best = place
    return best


def at_random(report, rng):
    return int(rng.random() * len(report))


def two_choices(report, rng):
    one = int(rng.random() * len(report))
    two = int(rng.random() * (len(report) - 1))
    if two >= one:
        two += 1
    return one if report[one] <= report[two] else two


def in_turn(report, rng, state=[0]):
    state[0] += 1
    return state[0] % len(report)


def run(policy, seed, replicas=8, ticks=2000, load=0.8, rate=5, every=4, own=False):
    """Returns the longest queue seen, the mean wait in ticks, and the share of requests that waited over 10 ticks.
    own: the balancer adds its own sends to the report between two reports."""
    rng = random.Random(seed)
    queues = [[] for _ in range(replicas)]     # arrival ticks of the requests a replica holds
    report = [0] * replicas
    longest, waits = 0, []
    mean = load * rate * replicas
    for tick in range(ticks):
        if tick % every == 0:
            report = [len(queue) for queue in queues]
        # arrivals: a seeded number with the given mean (the sum of 2 * mean coin flips of 1/2 each)
        count = sum(1 for _ in range(int(2 * mean)) if rng.random() < 0.5)
        for _ in range(count):
            place = policy(report, rng)
            queues[place].append(tick)
            if own:
                report[place] += 1
        longest = max(longest, max(len(queue) for queue in queues))
        for queue in queues:
            for _ in range(min(rate, len(queue))):
                waits.append(tick - queue.pop(0))
    return longest, sum(waits) / len(waits), sum(1 for wait in waits if wait > 10) / len(waits)


if __name__ == "__main__":
    for every in (1, 2, 4, 8, 16):
        print(f"report every {every} ticks")
        for name, policy in (("least of all", least_of_all), ("two choices", two_choices), ("at random", at_random), ("in turn", in_turn)):
            rows = [run(policy, seed, every=every) for seed in (1, 2, 3)]
            print(f"   {name:<14}" + "  ".join(f"longest {row[0]:>5}  mean wait {row[1]:7.2f}  over 10 ticks {100 * row[2]:5.1f}%" for row in rows))
    print("least of all, where the balancer counts its own sends between two reports (one balancer)")
    for every in (1, 4, 16):
        rows = [run(least_of_all, seed, every=every, own=True) for seed in (1, 2, 3)]
        print(f"   every {every:<3}" + "  ".join(f"longest {row[0]:>5}  mean wait {row[1]:7.2f}" for row in rows))
    print("more replicas, report every 4 ticks")
    for replicas in (4, 16, 64):
        for name, policy in (("least of all", least_of_all), ("two choices", two_choices), ("at random", at_random)):
            row = run(policy, 1, replicas=replicas)
            print(f"   {replicas:>3} replicas  {name:<14} longest {row[0]:>5}  mean wait {row[1]:7.2f}  over 10 ticks {100 * row[2]:5.1f}%")
