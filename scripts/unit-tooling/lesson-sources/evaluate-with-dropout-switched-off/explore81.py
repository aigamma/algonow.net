import sys, time, random, statistics
sys.path.insert(0, 'repo/scenarios/evaluate-with-dropout-switched-off/python/src')
sys.path.insert(0, 'repo/scenarios/evaluate-with-dropout-switched-off/python/tests')
from lesson_support import RUN, checkpoint, stays, score_another_way
from eval_mode.solution import MODEL, EXAMPLES, dropout, forward, count_right, validate_shipped
t = time.time()
m = {"weights": MODEL["weights"], "rate": 0.5, "training": True}
# oracle
rng = random.Random(5); rng2 = random.Random(5)
for inputs, label in EXAMPLES:
    a = forward(m, inputs, rng); b = score_another_way(m["weights"], inputs, 0.5, stays(6, 0.5, rng2))
    assert abs(a - b) < 1e-12, (a, b)
counts = [validate_shipped(m, EXAMPLES, seed) for seed in range(1, 1001)]
print('lesson, 1000 runs in training mode: mean', round(statistics.mean(counts), 2), 'min', min(counts), 'max', max(counts), 'equal to 9:', counts.count(9), 'above 9:', sum(1 for c in counts if c > 9), 'distinct', sorted(set(counts)))
print('histogram', [counts.count(k) for k in range(0, 11)])
weights, examples, other = checkpoint()
for rate in (0.1, 0.5):
    a = {"weights": weights, "rate": rate, "training": False}
    b = {"weights": other, "rate": rate, "training": False}
    ra, rb = count_right(a, examples, None), count_right(b, examples, None)
    a["training"] = True; b["training"] = True
    runs_a = [count_right(a, examples, random.Random(1000 + s)) for s in range(200)]
    runs_b = [count_right(b, examples, random.Random(5000 + s)) for s in range(200)]
    worse_wins = sum(1 for x, y in zip(runs_a, runs_b) if (x > y) != (ra > rb) and x != y)
    ties = sum(1 for x, y in zip(runs_a, runs_b) if x == y)
    print(f"rate {rate}: evaluation mode A {ra} B {rb} of {len(examples)} | training mode A: mean {statistics.mean(runs_a):.1f} min {min(runs_a)} max {max(runs_a)} sd {statistics.stdev(runs_a):.1f} | B: mean {statistics.mean(runs_b):.1f} | runs of A at or above its evaluation score: {sum(1 for x in runs_a if x >= ra)} | the worse checkpoint wins {worse_wins} of 200, ties {ties}")
print('seconds', round(time.time() - t, 1))
one = EXAMPLES[1][0]
rng = random.Random(2)
big = [forward(m, one, rng) for _ in range(100000)]
def no_division(values, rate, rng):
    return [0.0 if rng.random() < rate else v for v in values]
rng = random.Random(2)
plain = [sum(w * v for w, v in zip(m["weights"], no_division(one, 0.5, rng))) for _ in range(100000)]
print('mean of 100000 scores', round(statistics.mean(big), 3), 'without the division', round(statistics.mean(plain), 3), 'evaluation', round(sum(w * v for w, v in zip(m["weights"], one)), 3), 'sd', round(statistics.stdev(big), 2))
print('seconds', round(time.time() - t, 1))
