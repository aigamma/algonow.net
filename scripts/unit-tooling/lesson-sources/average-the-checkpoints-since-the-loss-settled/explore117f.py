"""Explore: with four or six weights, how often does the average since the loss settled beat every single checkpoint?"""
import math, random, statistics, sys

TRUES = {2: (1.6, -1.1), 4: (1.6, -1.1, 0.8, -0.5), 6: (1.6, -1.1, 0.8, -0.5, 1.2, -0.9), 8: (1.6, -1.1, 0.8, -0.5, 1.2, -0.9, 0.6, -1.4)}

def chance(score):
    return 1.0 / (1.0 + math.exp(-score))

def draw(rng, count, true):
    rows = []
    for _ in range(count):
        features = [round(4 * rng.random() - 2, 1) for _ in true]
        score = sum(a * b for a, b in zip(features, true))
        rows.append((features, 1 if rng.random() < chance(score) else 0))
    return rows

def loss(weights, rows):
    total = 0.0
    for features, answer in rows:
        score = sum(a * b for a, b in zip(features, weights))
        if answer == 0:
            score = -score
        total += math.log(1 + math.exp(-score)) if score > -30 else -score
    return total / len(rows)

def run(seed, true, rate, steps, every, far, train=200):
    rng = random.Random(seed)
    rows = draw(rng, train, true)
    weights = [-far * t for t in true]
    saved = []
    for step in range(1, steps + 1):
        features, answer = rows[int(rng.random() * len(rows))]
        miss = chance(sum(a * b for a, b in zip(features, weights))) - answer
        weights = [w - rate * miss * f for w, f in zip(weights, features)]
        if step % every == 0:
            saved.append([round(w, 2) for w in weights])
    return saved

def average(checkpoints):
    return [sum(c) / len(c) for c in zip(*checkpoints, strict=True)]

def settled(losses, within):
    limit = min(losses) * (1 + within)
    place = 0
    while losses[place] > limit:
        place += 1
    return place

def study(d, rate, steps, every, far, runs=100, val_rows=200):
    true = TRUES[d]
    held = draw(random.Random(11799), 1200, true)
    val = draw(random.Random(11798), val_rows, true)
    line = f"d={d} rate {rate} {steps}/{every} far {far} val {val_rows}: "
    base = {"last": [], "all": [], "best_val": [], "best_hind": []}
    per = {w: {"loss": [], "kept": [], "lt_last": 0, "lt_hind": 0, "lt_val": 0, "lt_all": 0} for w in (0.05, 0.1, 0.2, 0.3)}
    all_gt_last = 0
    for seed in range(runs):
        saved = run(11700 + seed, true, rate, steps, every, far)
        hl = [loss(s, held) for s in saved]
        vl = [loss(s, val) for s in saved]
        h_all = loss(average(saved), held)
        base["last"].append(hl[-1]); base["all"].append(h_all); base["best_val"].append(hl[vl.index(min(vl))]); base["best_hind"].append(min(hl))
        all_gt_last += h_all > hl[-1]
        for w, rec in per.items():
            first = settled(vl, w)
            got = loss(average(saved[first:]), held)
            rec["loss"].append(got); rec["kept"].append(len(saved) - first)
            rec["lt_last"] += got < hl[-1]; rec["lt_hind"] += got < min(hl); rec["lt_val"] += got < hl[vl.index(min(vl))]; rec["lt_all"] += got < h_all
    print(line + " ".join(f"{k} {statistics.mean(v):.4f}" for k, v in base.items()) + f" floor {loss(true, held):.4f} all>last {all_gt_last}")
    for w, rec in per.items():
        print(f"     within {w}: loss {statistics.mean(rec['loss']):.4f} kept {statistics.mean(rec['kept']):.1f} <last {rec['lt_last']} <best_hind {rec['lt_hind']} <best_val {rec['lt_val']} <all {rec['lt_all']}")

if __name__ == "__main__":
    for d, rate, steps, every, far in ((4, 0.2, 240, 20, 2), (4, 0.3, 240, 20, 2), (6, 0.15, 240, 20, 1.5), (6, 0.25, 240, 20, 1.5), (6, 0.25, 360, 30, 2), (8, 0.2, 360, 30, 1.5)):
        study(d, rate, steps, every, far)
