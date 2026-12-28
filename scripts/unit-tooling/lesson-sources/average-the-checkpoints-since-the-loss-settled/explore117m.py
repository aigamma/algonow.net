"""Explore: every number the page of lesson 117 would state, in the final world."""
import math, random, statistics, time
from world117 import *

def table(d, rate, far, runs, held_rows, within=0.1, **kw):
    true = true_of(d)
    held = draw(random.Random(BASE + 999), held_rows, true)
    val = draw(random.Random(BASE + 998), 200, true)
    out = []
    for k in range(runs):
        saved = run(BASE + k, true, rate, far=far, **kw)
        hl = [loss(s, held) for s in saved]; vl = [loss(s, val) for s in saved]
        out.append((saved, hl, vl))
    return true, held, val, out

def report(label, true, held, val, runs, within=0.1):
    rec = {k: [] for k in ("last", "all", "rule", "best_val", "best_hind")}
    wins = {"all>last": 0, "rule<last": 0, "rule<all": 0, "rule<best_val": 0, "rule<best_hind": 0}
    kept = []
    for saved, hl, vl in runs:
        first = settled(vl, within)
        got = {"last": hl[-1], "all": loss(average(saved), held), "rule": loss(average(saved[first:]), held), "best_val": hl[vl.index(min(vl))], "best_hind": min(hl)}
        for name in rec: rec[name].append(got[name])
        wins["all>last"] += got["all"] > got["last"]; wins["rule<last"] += got["rule"] < got["last"]; wins["rule<all"] += got["rule"] < got["all"]
        wins["rule<best_val"] += got["rule"] < got["best_val"]; wins["rule<best_hind"] += got["rule"] < got["best_hind"]
        kept.append(len(saved) - first)
    floor = loss(true, held)
    print(f"{label}: " + " ".join(f"{k} {statistics.mean(v):.4f}" for k, v in rec.items()) + f" floor {floor:.4f} | " + " ".join(f"{k} {v}" for k, v in wins.items()) + f" | kept {statistics.mean(kept):.2f}"
          + f" | sd last {statistics.pstdev(rec['last']):.4f} rule {statistics.pstdev(rec['rule']):.4f}")

t = time.time()
true, held, val, runs = table(2, 0.4, 5.0, 100, 1200)
print("main table", round(time.time() - t, 2), "s")
report("d=2 main within .1", true, held, val, runs)
for w in (0.05, 0.2, 0.3, 0.5, 1.0):
    report(f"   within {w}", true, held, val, runs, within=w)
# fixed tails
for k in (1, 2, 4, 6, 8, 10, 12):
    print("   last", k, round(statistics.mean(loss(average(saved[-k:]), held) for saved, hl, vl in runs), 4))
t = time.time()
true, held, val, dec = table(2, 0.4, 5.0, 100, 1200, decay=True)
report("d=2 decay", true, held, val, dec)
print("  ", round(time.time() - t, 2), "s")
# the last eight single steps in place of eight checkpoints twenty steps apart
t = time.time()
got8, gotc = [], []
for k in range(100):
    steps = run(BASE + k, true, 0.4, far=5.0, each_step=True)
    got8.append(loss(average(steps[-8:]), held)); gotc.append(loss(average(steps[19::20][-8:]), held))
print("last 8 single steps", round(statistics.mean(got8), 4), "| last 8 checkpoints", round(statistics.mean(gotc), 4), "| steps better in", sum(a < b for a, b in zip(got8, gotc)), round(time.time() - t, 2), "s")
t = time.time()
true6, held6, val6, runs6 = table(6, 0.2, 3.0, 100, 600)
report("d=6 (600 held)", true6, held6, val6, runs6)
print("  ", round(time.time() - t, 2), "s")

# two runs of a model with one hidden number: score = out * (hidden . features)
def run_hidden(seed, true, rate=0.15, steps=400):
    rng = random.Random(seed)
    hidden = [0.6 * (2 * rng.random() - 1), 0.6 * (2 * rng.random() - 1)]
    out = 0.6 * (2 * rng.random() - 1)
    tail = []
    for step in range(1, steps + 1):
        features, answer = draw(rng, 1, true)[0]
        inner = hidden[0] * features[0] + hidden[1] * features[1]
        miss = chance(out * inner) - answer
        g_out = miss * inner
        g_hidden = [miss * out * features[0], miss * out * features[1]]
        out -= rate * g_out
        hidden = [hidden[0] - rate * g_hidden[0], hidden[1] - rate * g_hidden[1]]
        if step % 20 == 0 and step > steps // 2:
            tail.append([hidden[0], hidden[1], out])
    return average(tail)

def loss_hidden(model, rows):
    total = 0.0
    for features, answer in rows:
        score = model[2] * (model[0] * features[0] + model[1] * features[1])
        if answer == 0:
            score = -score
        total += math.log(1 + math.exp(-score)) if score > -30 else -score
    return total / len(rows)

t = time.time()
models = [run_hidden(BASE + 500 + k, true) for k in range(40)]
own = [loss_hidden(m, held) for m in models]
print("hidden model: own loss mean", round(statistics.mean(own), 4), "max", round(max(own), 4), "| out > 0 in", sum(m[2] > 0 for m in models), "of", len(models))
same, mirror = [], []
for a in range(0, 40, 2):
    one, two = models[a], models[a + 1]
    both = loss_hidden(average([one, two]), held)
    (same if (one[2] > 0) == (two[2] > 0) else mirror).append((both, own[a], own[a + 1]))
print("pairs with the same sign:", len(same), "mean loss of the average", round(statistics.mean(x[0] for x in same), 4) if same else None,
      "| mirror pairs:", len(mirror), "mean loss of the average", round(statistics.mean(x[0] for x in mirror), 4) if mirror else None, "ln 2 =", round(math.log(2), 4), round(time.time() - t, 2), "s")
