"""A simulated gateway with one worker: requests arrive in bursts, and one is served in every tick."""
import heapq, random, statistics, sys
sys.path.insert(0, '.')
from solution import PRIORITY

KINDS = ["chat", "chat", "chat", "embed", "batch", "batch"]


def simulated_arrivals(seed=5001, ticks=40000):
    """For every tick the requests that arrive in it: none, one, or a burst."""
    rng = random.Random(seed)
    arrivals = []
    number = 0
    for tick in range(ticks):
        burst = []
        for _ in range(rng.choice([0, 0, 0, 0, 1, 1, 1, 2, 3])):
            burst.append({"id": f"{rng.getrandbits(32):08x}", "kind": rng.choice(KINDS), "at": tick, "number": number})
            number += 1
        arrivals.append(burst)
    return arrivals


def waits(arrivals, key):
    """Serve one request in every tick from a heap whose entries are made by `key`,
    and return for every served request its kind and the ticks it waited."""
    heap, served = [], []
    for tick, burst in enumerate(arrivals):
        for request in burst:
            heapq.heappush(heap, key(request) + (request["kind"], request["at"]))
        if heap:
            entry = heapq.heappop(heap)
            served.append((entry[-2], tick - entry[-1]))
    return served, len(heap)


def quantile(values, q):
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int(q * len(ordered)))]


if __name__ == "__main__":
    arrivals = simulated_arrivals()
    total = sum(len(b) for b in arrivals)
    print('ticks', len(arrivals), 'requests', total, 'load', f"{total / len(arrivals):.3f}")
    for name, key in (('as shipped', lambda r: (PRIORITY[r["kind"]], r["id"])), ('with the rule', lambda r: (PRIORITY[r["kind"]], r["number"], r["id"]))):
        served, left = waits(arrivals, key)
        print(name, 'served', len(served), 'left in the queue', left)
        for kind in PRIORITY:
            w = [wait for k, wait in served if k == kind]
            print(f"   {kind:<6} n {len(w):>6}  mean {statistics.mean(w):7.2f}  median {quantile(w, 0.5):>4}  p99 {quantile(w, 0.99):>5}  max {max(w):>6}  waited over 100 ticks: {sum(x > 100 for x in w)}")
