"""Explore: a learning rate sweep whose trials share one list of weights, against one with a fresh copy for each."""
import math, random

def predict(weights, row):
    score = weights[0]
    for place in range(len(row) - 1):
        score += weights[place + 1] * row[place]
    return 1 / (1 + math.exp(-score))

def loss(weights, rows):
    total = 0.0
    for row in rows:
        chance = min(max(predict(weights, row), 1e-12), 1 - 1e-12)
        total += -math.log(chance) if row[-1] == 1 else -math.log(1 - chance)
    return total / len(rows)

def train(weights, rows, rate, steps):
    for _ in range(steps):
        slope = [0.0] * len(weights)
        for row in rows:
            miss = predict(weights, row) - row[-1]
            slope[0] += miss
            for place in range(len(row) - 1):
                slope[place + 1] += miss * row[place]
        for place in range(len(weights)):
            weights[place] -= rate * slope[place] / len(rows)

def sweep_shipped(start, rates, train_rows, valid_rows, steps):
    out, weights = [], start
    for rate in rates:
        train(weights, train_rows, rate, steps)
        out.append((loss(weights, valid_rows), rate))
    return out

def sweep(start, rates, train_rows, valid_rows, steps):
    out = []
    for rate in rates:
        weights = list(start)
        train(weights, train_rows, rate, steps)
        out.append((loss(weights, valid_rows), rate))
    return out

def task(rng, rows=40, width=3, scale=2.0, noise=0.15):
    truth = [rng.random() * 2 - 1 for _ in range(width + 1)]
    def draw(count):
        out = []
        for _ in range(count):
            row = [scale * (rng.random() * 2 - 1) for _ in range(width)]
            score = truth[0] + sum(t * v for t, v in zip(truth[1:], row))
            label = 1 if score * 3 + (rng.random() * 2 - 1) * noise * 6 > 0 else 0
            out.append(tuple(row) + (label,))
        return out
    return draw(rows), draw(rows)

RATES = [10.0, 3.0, 1.0, 0.3, 0.1, 0.03]
STEPS, LONG = 20, 400
rng = random.Random(12301)
picked_last = picked_same = shipped_right = 0
long_shipped, long_rule, long_best = [], [], []
order_same_shipped = order_same_rule = 0
short_is_long = 0
N = 200
tally = {}
for number in range(N):
    train_rows, valid_rows = task(rng)
    width = len(train_rows[0])
    start = [0.0] * width
    order = list(RATES)
    # a seeded order
    for place in range(len(order) - 1, 0, -1):
        other = int(rng.random() * (place + 1))
        order[place], order[other] = order[other], order[place]
    shipped = sweep_shipped(list(start), order, train_rows, valid_rows, STEPS)
    ruled = sweep(start, order, train_rows, valid_rows, STEPS)
    pick_s, pick_r = min(shipped)[1], min(ruled)[1]
    picked_last += pick_s == order[-1]
    shipped_right += pick_s == pick_r
    back_s = min(sweep_shipped(list(start), order[::-1], train_rows, valid_rows, STEPS))[1]
    back_r = min(sweep(start, order[::-1], train_rows, valid_rows, STEPS))[1]
    order_same_shipped += back_s == pick_s
    order_same_rule += back_r == pick_r
    tally[pick_r] = tally.get(pick_r, 0) + 1
    def long_run(rate):
        w = list(start)
        train(w, train_rows, rate, LONG)
        return loss(w, valid_rows)
    longs = {rate: long_run(rate) for rate in RATES}
    long_shipped.append(longs[pick_s]); long_rule.append(longs[pick_r]); long_best.append(min(longs.values()))
    short_is_long += pick_r == min(longs, key=longs.get)
print("as shipped picks the last rate tried:", picked_last, "of", N, "| picks what the rule picks:", shipped_right)
print("same pick when the order is turned around: shipped", order_same_shipped, "rule", order_same_rule)
print("rule picks:", dict(sorted(tally.items())))
mean = lambda xs: sum(xs) / len(xs)
print("validation loss after the long run with the picked rate: shipped", round(mean(long_shipped), 4), "rule", round(mean(long_rule), 4), "best rate in hindsight", round(mean(long_best), 4))
print("the rule's short sweep picks the rate that is best for the long run:", short_is_long, "of", N)
print("shipped worse than rule in", sum(1 for a, b in zip(long_shipped, long_rule) if a > b + 1e-12), "| equal", sum(1 for a, b in zip(long_shipped, long_rule) if abs(a - b) <= 1e-12), "| better", sum(1 for a, b in zip(long_shipped, long_rule) if a < b - 1e-12))
