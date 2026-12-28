"""Exploration for lesson 109: a correlation of values that hangs on one output, and the correlation of ranks."""
import math, random

def mean(v): return sum(v) / len(v)
def pearson(xs, ys):
    mx, my = mean(xs), mean(ys)
    sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys)); sxx = sum((x - mx) ** 2 for x in xs); syy = sum((y - my) ** 2 for y in ys)
    return sxy / math.sqrt(sxx * syy) if sxx > 0 and syy > 0 else None
def ranks(values):
    pairs = sorted((v, i) for i, v in enumerate(values)); out = [0.0] * len(values); i = 0
    while i < len(pairs):
        j = i
        while j < len(pairs) and pairs[j][0] == pairs[i][0]: j += 1
        for k in range(i, j): out[pairs[k][1]] = (i + 1 + j) / 2
        i = j
    return out
def spearman(xs, ys): return pearson(ranks(xs), ranks(ys))

if __name__ == "__main__":
    candidates = [
     ("A", [71, 84, 62, 90, 77, 58, 81, 66, 88, 73, 69, 4], [4, 3, 4, 3, 5, 3, 2, 5, 4, 2, 3, 1]),
     ("B", [71, 84, 62, 90, 77, 58, 81, 66, 88, 73, 69, 4], [4, 3, 5, 3, 4, 4, 2, 5, 3, 2, 4, 1]),
     ("C", [72, 85, 61, 90, 78, 58, 81, 66, 88, 74, 69, 5], [3, 4, 4, 2, 5, 3, 3, 5, 4, 2, 4, 1]),
    ]
    for name, metric, people in candidates:
        print(name, 'values', round(pearson(metric, people), 3), 'ranks', round(spearman(metric, people), 3), '| without the last:', round(pearson(metric[:-1], people[:-1]), 3), round(spearman(metric[:-1], people[:-1]), 3))
        print('   ranks metric', ranks(metric), 'people', ranks(people))
