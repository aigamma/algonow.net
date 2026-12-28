"""Explore: find a run and 16 rows for the page, in the world the measurement will use."""
import math, random, statistics

TRUE = (1.6, -1.1)
START = (-4.0, 4.0)
RATE = 0.3
STEPS = 100
EVERY = 10
TRAIN = 200
WITHIN = 0.05

def chance(score):
    return 1.0 / (1.0 + math.exp(-score))

def draw(rng, count):
    rows = []
    for _ in range(count):
        first = round(4 * rng.random() - 2, 1)
        second = round(4 * rng.random() - 2, 1)
        answer = 1 if rng.random() < chance(TRUE[0] * first + TRUE[1] * second) else 0
        rows.append((first, second, answer))
    return rows

def loss(weights, rows):
    total = 0.0
    for first, second, answer in rows:
        score = weights[0] * first + weights[1] * second
        if answer == 0:
            score = -score
        total += math.log(1 + math.exp(-score))
    return total / len(rows)

def run(seed, rate=RATE, steps=STEPS, every=EVERY, start=START, decay=False, each_step=False):
    rng = random.Random(seed)
    rows = draw(rng, TRAIN)
    weights = list(start)
    saved = []
    for step in range(1, steps + 1):
        first, second, answer = rows[int(rng.random() * len(rows))]
        miss = chance(weights[0] * first + weights[1] * second) - answer
        now = rate * (1 - (step - 1) / steps) if decay else rate
        weights = [weights[0] - now * miss * first, weights[1] - now * miss * second]
        if step % every == 0 or each_step:
            saved.append(list(weights))
    return saved

def average(checkpoints):
    mean = []
    for column in zip(*checkpoints, strict=True):
        mean.append(sum(column) / len(column))
    return mean

def settled(losses, within):
    limit = min(losses) * (1 + within)
    place = 0
    while losses[place] > limit:
        place += 1
    return place

if __name__ == "__main__":
    held = draw(random.Random(11799), 1500)
    found = 0
    for seed in range(11700, 11800):
        saved = run(seed)
        shown = [[round(a, 2), round(b, 2)] for a, b in saved]
        hl = [loss(w, held) for w in shown]
        h_all, h_last = loss(average(shown), held), hl[-1]
        for vseed in range(1, 40):
            rows = draw(random.Random(117000 + vseed), 16)
            vl = [loss(w, rows) for w in shown]
            first = settled(vl, WITHIN)
            mean = average(shown[first:])
            v_all, v_last, v_mean, v_best = loss(average(shown), rows), vl[-1], loss(mean, rows), min(vl)
            h_first = settled(hl, WITHIN)
            h_mean = loss(mean, held)
            ok = (2 <= first <= 4 and v_all > v_last + 0.04 and v_mean < v_best - 0.004 and v_mean < v_last - 0.02
                  and h_all > h_last + 0.03 and h_mean < h_last - 0.015 and h_mean < min(hl) and vl.index(v_best) != 9 and vl.index(v_best) >= first
                  and sum(r[2] for r in rows) in (7, 8, 9))
            if ok:
                found += 1
                if found <= 12:
                    print(f"run {seed} rows {vseed}: settled at {first + 1}, last {v_last:.3f}, all {v_all:.3f}, mean {v_mean:.3f}, best {v_best:.3f} at {vl.index(v_best) + 1}"
                          f" | held: last {h_last:.3f} all {h_all:.3f} mean {h_mean:.3f} best {min(hl):.3f} settle {h_first + 1}")
                    print("    ", " ".join(f"{v:.3f}" for v in vl))
                    print("    ", shown)
    print("found", found)
