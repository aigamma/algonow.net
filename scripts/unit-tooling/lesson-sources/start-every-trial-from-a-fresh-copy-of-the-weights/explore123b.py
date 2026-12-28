"""Explore: tasks whose features have different scales, so that the best rate differs; and a small inline data set."""
import math, random
from explore123 import predict, loss, train, sweep_shipped, sweep

RATES = [3.0, 1.0, 0.3, 0.1, 0.03]
STEPS = 20

def task(rng, rows=30, width=2):
    scale = 0.5 + 3.5 * rng.random()
    truth = [rng.random() * 2 - 1 for _ in range(width + 1)]
    def draw(count):
        out = []
        for _ in range(count):
            row = [scale * (rng.random() * 2 - 1) for _ in range(width)]
            score = truth[0] + sum(t * v for t, v in zip(truth[1:], row)) / scale * 2
            label = 1 if score + (rng.random() * 2 - 1) * 0.6 > 0 else 0
            out.append(tuple(round(v, 2) for v in row) + (label,))
        return out
    return draw(rows), draw(rows), scale

def shuffled(rng, items):
    order = list(items)
    for place in range(len(order) - 1, 0, -1):
        other = int(rng.random() * (place + 1))
        order[place], order[other] = order[other], order[place]
    return order

rng = random.Random(12301)
N = 200
last = right = same_s = same_r = 0
picks, true_at_pick_s, true_at_pick_r, gaps = {}, [], [], []
stays = 0
for number in range(N):
    train_rows, valid_rows, scale = task(rng)
    start = [0.2 * (rng.random() * 2 - 1) for _ in range(3)]
    order = shuffled(rng, RATES)
    shipped = sweep_shipped(list(start), order, train_rows, valid_rows, STEPS)
    ruled = sweep(start, order, train_rows, valid_rows, STEPS)
    true = {rate: value for value, rate in ruled}
    pick_s, pick_r = min(shipped)[1], min(ruled)[1]
    last += pick_s == order[-1]
    right += pick_s == pick_r
    same_s += min(sweep_shipped(list(start), order[::-1], train_rows, valid_rows, STEPS))[1] == pick_s
    same_r += min(sweep(start, order[::-1], train_rows, valid_rows, STEPS))[1] == pick_r
    picks[pick_r] = picks.get(pick_r, 0) + 1
    true_at_pick_s.append(true[pick_s]); true_at_pick_r.append(true[pick_r])
    gaps += [abs(value - true[rate]) for value, rate in shipped[1:]]
    longer = sweep(start, RATES, train_rows, valid_rows, 100)
    stays += min(longer)[1] == pick_r
mean = lambda xs: sum(xs) / len(xs)
print("rule picks:", dict(sorted(picks.items())))
print("as shipped: picks the last rate tried", last, "| picks the truly best", right, "| same pick with the order turned around", same_s, "| rule same", same_r)
print("true loss at the pick: shipped", round(mean(true_at_pick_s), 4), "rule", round(mean(true_at_pick_r), 4), "| worse in", sum(1 for a, b in zip(true_at_pick_s, true_at_pick_r) if a > b + 1e-12))
print("mean gap between the loss as shipped reports for a rate and the loss that rate reaches from the start:", round(mean(gaps), 4))
print("best after 20 steps is best after 100 steps:", stays, "of", N)

# search for a small inline data set: 8 training rows, 6 validation rows, features to one decimal
best = None
srng = random.Random(7)
for attempt in range(40000):
    scale = 2.0 + 1.5 * srng.random()
    truth = [srng.random() * 2 - 1 for _ in range(3)]
    def draw(count):
        out = []
        for _ in range(count):
            row = [round(scale * (srng.random() * 2 - 1), 1) for _ in range(2)]
            score = truth[0] + (truth[1] * row[0] + truth[2] * row[1]) / scale * 2
            out.append((row[0], row[1], 1 if score + (srng.random() * 2 - 1) * 0.5 > 0 else 0))
        return out
    tr, va = draw(8), draw(6)
    if not (3 <= sum(r[2] for r in tr) <= 5 and 2 <= sum(r[2] for r in va) <= 4):
        continue
    start = [0.1, -0.2, 0.3]
    ruled = sweep(start, RATES, tr, va, STEPS)
    shipped = sweep_shipped(list(start), RATES, tr, va, STEPS)
    true = [value for value, rate in ruled]
    if min(ruled)[1] != 0.3 or min(shipped)[1] != 0.03:
        continue
    # clear order: 0.3 best by a margin, 3.0 clearly bad, 0.03 clearly slow; reversed order as shipped picks another rate
    if not (true[2] < true[1] - 0.03 and true[2] < true[3] - 0.03 and true[0] > true[2] + 0.15 and true[4] > true[2] + 0.1):
        continue
    back = sweep_shipped(list(start), RATES[::-1], tr, va, STEPS)
    if min(back)[1] == 0.03:
        continue
    score = (true[4] - true[2]) + (true[0] - true[2])
    if best is None or score > best[0]:
        best = (score, tr, va, ruled, shipped, back)
print()
print("inline candidate:", best[0])
print("TRAIN =", best[1]); print("VALID =", best[2])
print("rule   ", [(round(v, 3), r) for v, r in best[3]], "pick", min(best[3])[1])
print("shipped", [(round(v, 3), r) for v, r in best[4]], "pick", min(best[4])[1])
print("shipped, order turned around", [(round(v, 3), r) for v, r in best[5]], "pick", min(best[5])[1])
