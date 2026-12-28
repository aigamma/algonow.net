"""Is the rule any good? Worlds that differ in how hard the task is; the truth of the next doubling on a large gold set."""
import random, sys, time
from explore107 import world, train, right

def one(seed, bought, team_gold, truth_gold):
    rng = random.Random(seed * 7919)
    kw = {"signal": rng.choice([0.3, 0.4, 0.5, 0.6, 0.7]), "vocabulary": rng.choice([200, 400, 800, 1600]), "length": rng.choice([6, 8, 10])}
    kw["own"] = kw["vocabulary"] // 10
    pool, gold, vocabulary = world(seed, pool=bought * 2, gold=team_gold + truth_gold, **kw)
    team, truth = gold[:team_gold], gold[team_gold:]
    have = pool[:bought]
    out = {}
    for parts in (8, 4, 2, 1):
        size = bought // parts
        out[size] = [right(train(have[start:start + size], vocabulary), team) / team_gold * 100 for start in range(0, bought, size)]
    whole, more = train(have, vocabulary), train(pool, vocabulary)
    true_gain = (right(more, truth) - right(whole, truth)) / truth_gold * 100
    sizes = sorted(out)
    mean = lambda v: sum(v) / len(v)
    gain = mean(out[sizes[-1]]) - mean(out[sizes[-2]])
    noise = max(out[sizes[-2]]) - min(out[sizes[-2]])
    return {"kw": kw, "gain": gain, "noise": noise, "rule": gain > noise, "shipped": out[sizes[-1]][0] > out[sizes[-2]][0], "true": true_gain, "level": mean(out[sizes[-1]])}

if __name__ == "__main__":
    bought, team_gold, truth_gold, worlds = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
    start = time.time()
    rows = [one(10700 + n, bought, team_gold, truth_gold) for n in range(worlds)]
    print(f"{worlds} worlds, bought {bought}, team gold {team_gold}, truth gold {truth_gold}: {time.time() - start:.1f} s")
    mean = lambda v: sum(v) / len(v) if v else float('nan')
    for name in ("rule", "shipped"):
        buy = [r["true"] for r in rows if r[name]]
        stop = [r["true"] for r in rows if not r[name]]
        print(f"  {name}: buy {len(buy)} worlds, true next gain {mean(buy):+.2f}; stop {len(stop)} worlds, true next gain {mean(stop):+.2f}")
    # other rules: a fixed bar on the gain; the gain against half the noise
    for bar in (0.5, 1.0, 1.5):
        buy = [r["true"] for r in rows if r["gain"] > bar]; stop = [r["true"] for r in rows if r["gain"] <= bar]
        print(f"  gain over {bar}: buy {len(buy)}, {mean(buy):+.2f}; stop {len(stop)}, {mean(stop):+.2f}")
    worth = [r for r in rows if r["true"] >= 1.0]
    print(f"  worlds in which the next doubling truly gains a point or more: {len(worth)}; the rule buys in {sum(r['rule'] for r in worth)} of them, shipped in {sum(r['shipped'] for r in worth)}")
    flat = [r for r in rows if r["true"] < 0.5]
    print(f"  worlds in which it truly gains under half a point: {len(flat)}; the rule buys in {sum(r['rule'] for r in flat)}, shipped in {sum(r['shipped'] for r in flat)}")
    print("  true gains sorted:", " ".join(f"{r['true']:+.1f}" for r in sorted(rows, key=lambda r: r["true"])[::max(1, worlds // 20)]))
