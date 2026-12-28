"""Exploration for lesson 164: a waiting request ages, so that a low priority is not starved.
One model slot; chat before embedding before batch. Compare strict priority, a handicap per level
(arrival plus level times a number of seconds), first come first served, and a reserved turn."""
import heapq, random, statistics

LEVEL = {"chat": 0, "embed": 1, "batch": 2}

def traffic(seed, seconds=3600, rates=(("chat", 0.55, 1.0), ("embed", 0.20, 1.0), ("batch", 0.04, 4.0)), burst=(1200, 1800, 1.8)):
    rng = random.Random(seed)
    out = []
    for kind, rate, mean in rates:
        clock = 0.0
        while True:
            now_rate = rate * (burst[2] if kind == "chat" and burst[0] <= clock < burst[1] else 1.0)
            clock += rng.expovariate(now_rate)
            if clock >= seconds:
                break
            out.append((round(clock, 3), kind, round(mean * rng.uniform(0.5, 1.5), 3)))
    return sorted(out)

def served(requests, key, reserve=0):
    """One slot. key(request) orders the waiting ones; with reserve, every reserve-th turn goes to the request that has waited longest."""
    waiting, out, clock, place, turn = [], [], 0.0, 0, 0
    while place < len(requests) or waiting:
        if not waiting and requests[place][0] > clock:
            clock = requests[place][0]
        while place < len(requests) and requests[place][0] <= clock:
            heapq.heappush(waiting, (key(requests[place]), place, requests[place]))
            place += 1
        turn += 1
        if reserve and turn % reserve == 0:
            oldest = min(waiting, key=lambda entry: entry[1])
            waiting.remove(oldest)
            heapq.heapify(waiting)
            _, number, request = oldest
        else:
            _, number, request = heapq.heappop(waiting)
        out.append((request, clock - request[0]))
        clock += request[2]
    return out

def report(name, result):
    row = []
    for kind in LEVEL:
        waits = sorted(wait for request, wait in result if request[1] == kind)
        row.append(f"{kind} n {len(waits):>4} mean {statistics.mean(waits):>7.1f} p95 {waits[int(0.95 * len(waits))]:>7.1f} max {waits[-1]:>7.1f} over 300 s {sum(1 for w in waits if w > 300):>4}")
    print(f"  {name:<22}", " | ".join(row))

for seed in (16401, 16402):
    requests = traffic(seed)
    load = sum(r[2] for r in requests) / 3600
    print("seed", seed, "requests", len(requests), "load", round(load, 3))
    report("strict", served(requests, lambda r: (LEVEL[r[1]], r[0])))
    for age in (5, 15, 30, 60, 120):
        report(f"handicap {age} s", served(requests, lambda r: r[0] + LEVEL[r[1]] * age))
    report("first come", served(requests, lambda r: r[0]))
    report("strict, every 10th", served(requests, lambda r: (LEVEL[r[1]], r[0]), 10))
