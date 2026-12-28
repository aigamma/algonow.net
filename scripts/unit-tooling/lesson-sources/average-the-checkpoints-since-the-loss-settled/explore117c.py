"""Explore: a run with a slow start. Which rule for what to average holds up?"""
import math, random, statistics
from explore117b import sigmoid, true_of, draw, loss, average

def train(seed, true, steps, every, rate, n_train, start):
    rng = random.Random(seed)
    rows = draw(rng, n_train, true)
    w = list(start)
    saved = []
    for step in range(1, steps + 1):
        x, y = rows[int(rng.random() * len(rows))]
        p = sigmoid(sum(a * b for a, b in zip(x, w)))
        w = [wi - rate * (p - y) * xi for wi, xi in zip(w, x)]
        if step % every == 0:
            saved.append(list(w))
    return saved

def settled(losses, within):
    low = min(losses)
    for place, value in enumerate(losses):
        if value <= low * (1 + within):
            return place
    return len(losses) - 1

def study(label, d, runs, steps, every, rate, start_far, show=0):
    true = true_of(d)
    held = draw(random.Random(999), 1500, true)
    val = draw(random.Random(998), 200, true)
    start = [(-start_far if i % 2 == 0 else start_far) for i in range(d)]
    names = ["last", "all", "tail4", "half", "best_val", "s02", "s05", "s10", "s20", "from_best"]
    rec = {k: [] for k in names}
    count = {k: [] for k in ("s02", "s05", "s10", "s20")}
    wins = {"s05<last": 0, "s05<best_val": 0, "all>last": 0, "s05<all": 0}
    for seed in range(runs):
        saved = train(11700 + seed, true, steps, every, rate, 100 * d, start)
        vl = [loss(s, val) for s in saved]
        if seed < show: print("   val losses:", " ".join(f"{v:.3f}" for v in vl))
        out = {"last": saved[-1], "all": average(saved), "tail4": average(saved[-4:]), "half": average(saved[len(saved) // 2:]),
               "best_val": saved[vl.index(min(vl))], "from_best": average(saved[vl.index(min(vl)):])}
        for key, within in (("s02", .02), ("s05", .05), ("s10", .10), ("s20", .20)):
            first = settled(vl, within)
            out[key] = average(saved[first:])
            count[key].append(len(saved) - first)
        got = {k: loss(v, held) for k, v in out.items()}
        for k in names: rec[k].append(got[k])
        wins["s05<last"] += got["s05"] < got["last"]; wins["s05<best_val"] += got["s05"] < got["best_val"]; wins["all>last"] += got["all"] > got["last"]; wins["s05<all"] += got["s05"] < got["all"]
    print(f"{label:38} " + " ".join(f"{k} {statistics.mean(v):.4f}" for k, v in rec.items()) + f" floor {loss(true, held):.4f} | " + " ".join(f"{k} {v}" for k, v in wins.items())
          + " | kept " + " ".join(f"{k} {statistics.mean(v):.1f}" for k, v in count.items()))

if __name__ == "__main__":
    study("d=2 far 4, rate .3, 100 steps / 10", 2, 100, 100, 10, 0.3, 4.0, show=4)
    study("d=2 far 4, rate .5, 100 steps / 10", 2, 100, 100, 10, 0.5, 4.0, show=2)
    study("d=2 far 6, rate .3, 200 steps / 20", 2, 100, 200, 20, 0.3, 6.0, show=2)
    study("d=6 far 3, rate .15, 200 steps / 20", 6, 100, 200, 20, 0.15, 3.0, show=2)
    study("d=20 far 2, rate .08, 400 steps / 40", 20, 60, 400, 40, 0.08, 2.0, show=2)
    study("d=2 start 0, rate .5, 500 / 50", 2, 100, 500, 50, 0.5, 0.0)
    study("d=20 start 0, rate .1, 500 / 50", 20, 60, 500, 50, 0.1, 0.0)
