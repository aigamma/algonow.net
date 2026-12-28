import math, random
from solution import *
# the practice data
RUN = [2.31, 2.28, 2.35, 2.19, 2.24, 2.10, 4.60, 2.02, 2.07, 1.96, 1.99, 1.90]
def spikes(losses, beta, factor):
    curve = smoothed(losses, beta); found = []
    for step in range(2, len(losses) + 1):
        if losses[step - 1] > factor * curve[step - 2]:
            found.append(step)
    return found
c = smoothed(RUN, BETA); s = smoothed_shipped(RUN, BETA)
print('before step 7:', repr(c[5]), f"{c[5]:.2f}", 'ratio', RUN[6] / c[5], flush=True)
print('spikes f2', spikes(RUN, BETA, 2), 'f3', spikes(RUN, BETA, 3), 'f1.5', spikes(RUN, BETA, 1.5), 'f1', spikes(RUN, BETA, 1))
print('with shipped curve:', [st for st in range(2, 13) if RUN[st - 1] > 2 * s[st - 2]])
print('including the step itself:', [st for st in range(1, 13) if RUN[st - 1] > 2 * c[st - 1]], 'avg incl', f"{c[6]:.3f}")
print('small case:', spikes([1.0, 3.0, 4.4], 0.5, 2), spikes([1.0, 3.0, 4.4], 0.9, 2), [f"{v:.4f}" for v in smoothed([1.0, 3.0, 4.4], 0.5)], [f"{v:.4f}" for v in smoothed([1.0, 3.0, 4.4], 0.9)])
print('after the spike, corrected:', [f"{v:.2f}" for v in c[5:]], 'shipped', [f"{v:.2f}" for v in s[5:]])
print([f"{1 - BETA ** t:.0%}" for t in range(1, 13)])
rng = random.Random(1)
worst = 0
for _ in range(2000):
    n = rng.randint(1, 40); beta = rng.choice([0.0, 0.5, 0.9, 0.99, rng.random() * 0.999]); xs = [rng.uniform(0.1, 5) for _ in range(n)]
    a, b = smoothed_shipped(xs, beta), smoothed(xs, beta)
    for t in range(1, n + 1):
        worst = max(worst, abs((b[t - 1] - a[t - 1]) / b[t - 1] - beta ** t))
print('relative gap equals beta**t, worst difference', worst, flush=True)
for beta, tol in ((0.9, 0.05), (0.99, 0.05), (0.999, 0.05), (0.9, 0.01), (0.5, 0.05), (0.0, 0.05), (0.9, 1), (0.9, 0.9), (0.9, 2), (0.5, 0.25), (0.5, 0.125)):
    print(beta, tol, steps_until_close(beta, tol), 'closed form', max(1, math.ceil(math.log(tol) / math.log(beta))) if 0 < beta else 1, flush=True)
for bad in ((1.0, 0.05), (-0.1, 0.05), (0.9, 0), (0.9, -1), (1.5, 0.05)):
    try:
        steps_until_close(*bad); print('no error', bad)
    except ValueError as e:
        print(bad, 'ValueError', flush=True)
for bad in (1.0, -0.1, 1.5):
    try:
        smoothed(LOSSES, bad); print('no error', bad)
    except ValueError as e:
        print(bad, e)
print(smoothed([], 0.9), smoothed_shipped([], 0.9), smoothed([5.0], 0.9), smoothed_shipped([5.0], 0.9))
print(smoothed_shipped(LOSSES, 1.0)[-1])
# is (a*b)/a == b for the first step, for many values?
rng = random.Random(2); off = 0
for _ in range(100000):
    x = round(rng.uniform(0.01, 9.99), 2)
    if smoothed([x], 0.9)[0] != x: off += 1
print('first value not bit-equal to the first loss in', off, 'of 100000 two-decimal losses')
