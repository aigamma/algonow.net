"""Exploration for lesson 164, third pass: every policy as a function of the request and the clock, the
next request is the smallest key among the waiting ones. Measures per kind, in and out of the burst."""
import random, statistics, sys

LEVEL = {"chat": 0, "embed": 1, "batch": 2}

def traffic(seed, seconds=3600, rates=(("chat", 0.50, 1.0), ("embed", 0.15, 1.0), ("batch", 0.03, 4.0)), burst=(1200, 1800, 1.6)):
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

def served(requests, key, tenth=0):
    waiting, out, clock, place, turn = [], [], 0.0, 0, 0
    while place < len(requests) or waiting:
        if not waiting and requests[place][0] > clock:
            clock = requests[place][0]
        while place < len(requests) and requests[place][0] <= clock:
            waiting.append((place, requests[place]))
            place += 1
        turn += 1
        if tenth and turn % tenth == 0:
            best = min(waiting)
        else:
            best = min(waiting, key=lambda entry: (key(entry[1], clock), entry[0]))
        waiting.remove(best)
        out.append((best[0], best[1], clock - best[1][0]))
        clock += best[1][2]
    return out

def strict(r, clock): return (LEVEL[r[1]], r[0])
def first_come(r, clock): return r[0]
def due(patience):
    return lambda r, clock: r[0] + LEVEL[r[1]] * patience
def promote(after):
    return lambda r, clock: (0 if clock - r[0] >= LEVEL[r[1]] * after else LEVEL[r[1]], r[0])
def aged(rate):
    return lambda r, clock: LEVEL[r[1]] * rate - (clock - r[0])

def report(name, result):
    row = []
    for kind in LEVEL:
        waits = sorted(w for _, r, w in result if r[1] == kind)
        over = {"chat": 10, "embed": 120, "batch": 300}[kind]
        row.append(f"{kind} mean {statistics.mean(waits):>6.1f} p95 {waits[int(0.95 * len(waits))]:>6.1f} max {waits[-1]:>6.1f} over {over} s {sum(1 for w in waits if w > over):>4}")
    everyone = [w for _, r, w in result]
    print(f"  {name:<22}", " | ".join(row), f"| all mean {statistics.mean(everyone):>5.1f}")

for seed, factor in ((16401, 1.6), (16402, 1.6), (16401, 1.9)):
    requests = traffic(seed, burst=(1200, 1800, factor))
    counts = {k: sum(1 for r in requests if r[1] == k) for k in LEVEL}
    print("seed", seed, "burst", factor, "requests", len(requests), counts, "load", round(sum(r[2] for r in requests) / 3600, 3), "in burst", round(sum(r[2] for r in requests if 1200 <= r[0] < 1800) / 600, 3))
    report("strict", served(requests, strict))
    for patience in (30, 60, 120):
        result = served(requests, due(patience))
        report(f"due, patience {patience}", result)
        same = [n for n, _, _ in result] == [n for n, _, _ in served(requests, aged(patience))]
        print("     the same order as priorities that age and are sorted again at every turn:", same)
    report("first come", served(requests, first_come))
    report("strict, every 10th", served(requests, strict, 10))
    report("strict, every 5th", served(requests, strict, 5))
    for after in (30, 60, 120):
        report(f"promote after {after}", served(requests, promote(after)))
