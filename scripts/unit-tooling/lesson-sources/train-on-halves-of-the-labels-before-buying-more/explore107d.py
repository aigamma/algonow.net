"""Which estimate of the last doubling's gain forecasts the next one best?"""
import random, sys, time
from explore107 import world, train, right

def one(seed, bought, team_gold, truth_gold):
    rng = random.Random(seed * 7919)
    kw = {"signal": rng.choice([0.3, 0.4, 0.5, 0.6, 0.7]), "vocabulary": rng.choice([200, 400, 800, 1600]), "length": rng.choice([6, 8, 10])}
    kw["own"] = kw["vocabulary"] // 10
    pool, gold, vocabulary = world(seed, pool=bought * 2, gold=team_gold + truth_gold, **kw)
    team, truth = gold[:team_gold], gold[team_gold:]
    have = pool[:bought]
    acc = lambda examples, g: right(train(examples, vocabulary), g) / len(g) * 100
    half = bought // 2
    halves = [acc(have[:half], team), acc(have[half:], team)]
    quarters = [acc(have[start:start + half // 2], team) for start in range(0, bought, half // 2)]
    whole = acc(have, team)
    true_last = acc(have, truth) - (acc(have[:half], truth) + acc(have[half:], truth)) / 2
    true_next = acc(pool, truth) - acc(have, truth)
    mean = lambda v: sum(v) / len(v)
    return {"single": whole - halves[0], "two": whole - mean(halves), "before": mean(halves) - mean(quarters), "true_last": true_last, "true_next": true_next}

if __name__ == "__main__":
    bought, team_gold, truth_gold, worlds = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
    start = time.time()
    rows = [one(10700 + n, bought, team_gold, truth_gold) for n in range(worlds)]
    print(f"{worlds} worlds, bought {bought}, team gold {team_gold}: {time.time() - start:.1f} s")
    mean = lambda v: sum(v) / len(v) if v else float('nan')
    for name in ("single", "two"):
        err = mean([abs(r[name] - r["true_last"]) for r in rows])
        fore = mean([abs(r[name] - r["true_next"]) for r in rows])
        for bar in (1.0,):
            buy = [r["true_next"] for r in rows if r[name] > bar]; stop = [r["true_next"] for r in rows if r[name] <= bar]
            print(f"  {name}: off the true last gain by {err:.2f} on average; as a forecast of the next, off by {fore:.2f}; bar {bar}: buy {len(buy)} ({mean(buy):+.2f}), stop {len(stop)} ({mean(stop):+.2f})")
    print(f"  true last gain {mean([r['true_last'] for r in rows]):+.2f}, true next gain {mean([r['true_next'] for r in rows]):+.2f}; next under last in {sum(r['true_next'] < r['true_last'] for r in rows)} of {worlds}")
    ratio = sum(r['true_next'] for r in rows) / sum(r['true_last'] for r in rows)
    print(f"  the next doubling gains {ratio:.2f} of the last, over all worlds")
    wrong_sign = sum(1 for r in rows if r["single"] <= 0) ; print(f"  single run says no gain at all in {wrong_sign} worlds; two halves in {sum(1 for r in rows if r['two'] <= 0)}")
    big = [r for r in rows if abs(r["single"] - r["two"]) >= 0.5]
    print(f"  single and two-half estimates differ by half a point or more in {len(big)} worlds; by a point or more in {sum(1 for r in rows if abs(r['single'] - r['two']) >= 1.0)}")
