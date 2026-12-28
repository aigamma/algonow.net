import random, statistics, sys
from world117 import *

def study(d, rate, runs=100, within=0.1, **kw):
    true = true_of(d)
    held = draw(random.Random(BASE + 999), 1200, true)
    val = draw(random.Random(BASE + 998), 200, true)
    rec = {k: [] for k in ("last", "all", "rule", "best_val", "best_hind", "guard")}
    wins = {"all>last": 0, "rule<last": 0, "rule<best_val": 0, "rule<all": 0, "guard keeps avg": 0}
    kept = []
    for k in range(runs):
        saved = run(BASE + k, true, rate, **kw)
        hl = [loss(s, held) for s in saved]; vl = [loss(s, val) for s in saved]
        first = settled(vl, within); mean = average(saved[first:])
        got = {"last": hl[-1], "all": loss(average(saved), held), "rule": loss(mean, held), "best_val": hl[vl.index(min(vl))], "best_hind": min(hl)}
        keep = loss(mean, val) < min(vl)
        got["guard"] = got["rule"] if keep else got["best_val"]
        for name in rec: rec[name].append(got[name])
        wins["all>last"] += got["all"] > got["last"]; wins["rule<last"] += got["rule"] < got["last"]; wins["rule<best_val"] += got["rule"] < got["best_val"]; wins["rule<all"] += got["rule"] < got["all"]; wins["guard keeps avg"] += keep
        kept.append(len(saved) - first)
    print(f"d={d} rate {rate} {kw}: " + " ".join(f"{k} {statistics.mean(v):.4f}" for k, v in rec.items()) + f" floor {loss(true, held):.4f} | " + " ".join(f"{k} {v}" for k, v in wins.items()) + f" | kept {statistics.mean(kept):.1f}")

if __name__ == "__main__":
    study(6, 0.2)
    study(2, 0.6)
    study(2, 0.4)
    study(20, 0.06)
    study(20, 0.06, steps=480, every=40)
    study(6, 0.2, decay=True)
    for w in (0.05, 0.2, 0.3):
        study(6, 0.2, within=w)
