"""A seeded world for lesson 151: an evaluation that is looked at several times, and stopped at the first look that wins."""
import math, random, statistics


def z_of(only_a, only_b):
    if only_a + only_b == 0:
        return 0.0
    return (only_b - only_a) / math.sqrt(only_a + only_b)


def run(seed, runs, tickets, looks, right_a, right_b, bounds):
    """For every bound: in how many runs a look is beyond it (and which prompt won), and the tickets used."""
    rng = random.Random(seed)
    every = tickets // looks
    out = {name: {"stopped": 0, "b": 0, "a": 0, "tickets": 0} for name in bounds}
    last = {"beyond": 0, "b": 0}
    for _ in range(runs):
        only_a = only_b = 0
        zs = []
        for ticket in range(1, tickets + 1):
            a = rng.random() < right_a
            b = rng.random() < right_b
            if a and not b:
                only_a += 1
            if b and not a:
                only_b += 1
            if ticket % every == 0:
                zs.append(z_of(only_a, only_b))
        for name, bound in bounds.items():
            used = tickets
            for place, z in enumerate(zs, start=1):
                if abs(z) >= bound:
                    out[name]["stopped"] += 1
                    out[name]["b" if z > 0 else "a"] += 1
                    used = place * every
                    break
            out[name]["tickets"] += used
        if abs(zs[-1]) >= 1.96:
            last["beyond"] += 1
            last["b"] += 1 if zs[-1] > 0 else 0
    return out, last


if __name__ == "__main__":
    normal = statistics.NormalDist()
    for looks in (2, 5, 10, 20):
        shared = normal.inv_cdf(1 - 0.05 / (2 * looks))
        bounds = {"1.96 at every look": 1.96, "shared": shared, "2.555": 2.555}
        for label, (pa, pb) in (("no difference", (0.70, 0.70)), ("B better by 5 points", (0.70, 0.75)), ("B better by 10 points", (0.70, 0.80))):
            out, last = run(15101, 2000, 500, looks, pa, pb, bounds)
            print(f"{looks:2} looks, {label:22}: " + "; ".join(f"{name}: stopped {v['stopped']} (B {v['b']}, A {v['a']}), tickets {v['tickets'] / 2000:.0f}" for name, v in out.items()) + f"; one look at the end: beyond {last['beyond']} (B {last['b']}); shared bound {shared:.3f}")
