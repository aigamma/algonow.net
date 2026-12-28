"""Exploration for lesson 111: a tiny loop that overfits one batch, and one that cannot learn."""
import math

BATCH = [
    ((0.9, 0.2), 1), ((0.8, 0.1), 1), ((0.7, 0.4), 1), ((0.6, 0.1), 1),
    ((0.2, 0.8), 0), ((0.1, 0.6), 0), ((0.3, 0.9), 0), ((0.4, 0.7), 0),
]

def predict(weights, features):
    total = weights[-1]
    for weight, value in zip(weights, features):
        total += weight * value
    return 1 / (1 + math.exp(-total))

def loss_of(weights, batch):
    total = 0.0
    for features, label in batch:
        chance = predict(weights, features)
        total -= math.log(chance if label == 1 else 1 - chance)
    return total / len(batch)

def slopes_of(weights, batch):
    slopes = [0.0] * len(weights)
    for features, label in batch:
        error = predict(weights, features) - label
        for place, value in enumerate(features):
            slopes[place] += error * value
        slopes[-1] += error
    return [slope / len(batch) for slope in slopes]

def step(weights, batch, rate):
    after = []
    for weight, slope in zip(weights, slopes_of(weights, batch)):
        after.append(weight - rate * slope)
    return after

def step_as_shipped(weights, batch, rate):
    for weight, slope in zip(weights, slopes_of(weights, batch)):
        weight = weight - rate * slope
    return weights

if __name__ == "__main__":
    for rate in (0.5, 1.0, 2.0, 4.0):
        weights = [0.0, 0.0, 0.0]; line = []
        reached = None
        for count in range(1, 1001):
            weights = step(weights, BATCH, rate)
            now = loss_of(weights, BATCH)
            if reached is None and now < 0.10: reached = count
            if count in (1, 10, 50, 100, 200, 300, 500, 1000): line.append(f"{count}: {now:.4f}")
        print('rate', rate, ' '.join(line), '| under 0.10 at step', reached, '| weights', [round(w, 2) for w in weights])
    weights = [0.0, 0.0, 0.0]
    for _ in range(500): weights = step_as_shipped(weights, BATCH, 2.0)
    print('as shipped', loss_of(weights, BATCH), math.log(2))
