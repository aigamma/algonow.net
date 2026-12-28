"""Tune the seeded world: feature scales so that the best rate differs from task to task."""
import math, random, sys
sys.path.insert(0, 'repo/scenarios/start-every-trial-from-a-fresh-copy-of-the-weights/python/src')
from fresh_trials.solution import RATES, STEPS, loss, predict, sweep, sweep_as_shipped, train, TRAIN, VALID, PRETRAINED
print([(round(v, 5), r) for v, r in sweep(PRETRAINED, RATES, TRAIN, VALID, STEPS)])
print([(round(v, 5), r) for v, r in sweep_as_shipped(list(PRETRAINED), RATES, TRAIN, VALID, STEPS)])

def task(rng, low, high, rows=30):
    scale = low + (high - low) * rng.random()
    truth = [rng.random() * 2 - 1, rng.random() * 2 - 1, rng.random() * 2 - 1]
    def draw(count):
        out = []
        for _ in range(count):
            first, second = scale * (rng.random() * 2 - 1), scale * (rng.random() * 2 - 1)
            score = truth[0] + (truth[1] * first + truth[2] * second) / scale * 2
            out.append((round(first, 2), round(second, 2), 1 if score + (rng.random() * 2 - 1) * 0.6 > 0 else 0))
        return out
    return draw(rows), draw(rows), [round(0.2 * (rng.random() * 2 - 1), 2) for _ in range(3)]

for low, high in ((1, 6), (1, 9), (2, 10), (3, 12)):
    rng = random.Random(12301)
    picks, last, right, same, worse = {}, 0, 0, 0, 0
    at_s, at_r = [], []
    for number in range(200):
        rows, held, start = task(rng, low, high)
        order = list(RATES)
        for place in range(len(order) - 1, 0, -1):
            other = int(rng.random() * (place + 1))
            order[place], order[other] = order[other], order[place]
        ruled = sweep(start, order, rows, held, STEPS)
        shipped = sweep_as_shipped(list(start), order, rows, held, STEPS)
        true = {rate: value for value, rate in ruled}
        ps, pr = min(shipped)[1], min(ruled)[1]
        picks[pr] = picks.get(pr, 0) + 1
        last += ps == order[-1]; right += ps == pr
        same += min(sweep_as_shipped(list(start), order[::-1], rows, held, STEPS))[1] == ps
        at_s.append(true[ps]); at_r.append(true[pr]); worse += true[ps] > true[pr] + 1e-12
    print(f"scales {low} to {high}: rule picks {dict(sorted(picks.items()))} | shipped: last {last}, right {right}, same reversed {same} | true loss at pick: shipped {sum(at_s) / 200:.4f} rule {sum(at_r) / 200:.4f}, worse in {worse}")
