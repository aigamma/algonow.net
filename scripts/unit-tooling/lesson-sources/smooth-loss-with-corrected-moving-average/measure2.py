import sys, random, math
sys.path.insert(0, 'scenarios/smooth-loss-with-corrected-moving-average/python/src')
sys.path.insert(0, 'scenarios/smooth-loss-with-corrected-moving-average/python/tests')
from lesson_support import *
from loss_average.solution import *
from loss_average import practice_answer
s, c = smoothed_shipped(LOSSES, BETA), smoothed(LOSSES, BETA)
print('corrected rises at steps', [t + 1 for t in range(1, 12) if c[t] > c[t - 1]], 'shipped rises', sum(s[t] > s[t - 1] for t in range(1, 12)))
print('largest jump: loss', f"{max(abs(LOSSES[t] - LOSSES[t - 1]) for t in range(1, 12)):.4f}", 'corrected', f"{max(abs(c[t] - c[t - 1]) for t in range(1, 12)):.4f}", 'shipped', f"{max(abs(s[t] - s[t - 1]) for t in range(1, 12)):.4f}")
print('loss falls at', sum(LOSSES[t] < LOSSES[t - 1] for t in range(1, 12)), 'of 11; rises at', [t + 1 for t in range(1, 12) if LOSSES[t] > LOSSES[t - 1]])
print('max shipped', max(s), 'min loss', min(LOSSES), 'min/max corrected', min(c), max(c))
print('weighted mean diff', max(abs(a - b) for a, b in zip(c, weighted_mean(LOSSES, BETA))))
print('4-dec:', [f"{v:.4f}" for v in s]); print([f"{v:.4f}" for v in c]); print([f"{1 - BETA ** t:.4f}" for t in range(1, 13)])
# displayed division check: 3-decimal shipped / 3-decimal filled against the 2-decimal corrected value
for t in range(1, 13):
    a, f = float(f"{s[t - 1]:.3f}"), float(f"{1 - BETA ** t:.3f}")
    print(t, f"{s[t - 1]:.3f} / {1 - BETA ** t:.3f} = {a / f:.4f}", 'shown', f"{c[t - 1]:.2f}", 'ok' if f"{a / f:.2f}" == f"{c[t - 1]:.2f}" else 'DIFFERS')
# first loss not bit-equal
first = None
for cents in range(1, 1000):
    x = cents / 100
    if smoothed([x], 0.9)[0] != x:
        first = x; break
print('smallest two-decimal loss whose first corrected value is not bit-equal:', first, repr(smoothed([first], 0.9)[0]) if first else None)
print('lesson first value bit-equal:', c[0] == LOSSES[0], repr(c[0]))
count = sum(smoothed([cents / 100], 0.9)[0] != cents / 100 for cents in range(1, 1000)); print('of the 999 two-decimal losses below 10:', count, 'are not bit-equal')
# practice
R = practice_answer.RUN; pc, ps = smoothed(R, BETA), smoothed_shipped(R, BETA)
print('practice corrected', [f"{v:.4f}" for v in pc]); print('practice ratio', R[6] / pc[5], 'threshold', 2 * pc[5])
print(practice_answer.spikes(R, BETA, 2), practice_answer.spikes(R, BETA, 3), practice_answer.spikes([9.0, 1.0, 1.0, 5.0], 0.5, 2), spikes_in_full(R, BETA, 2), spikes_in_full([9.0, 1.0, 1.0, 5.0], 0.5, 2))
print('small case curve', [f"{v:.4f}" for v in smoothed([9.0, 1.0, 1.0, 5.0], 0.5)], 'with 0.9', [f"{v:.4f}" for v in smoothed([9.0, 1.0, 1.0, 5.0], 0.9)])
# wrong versions
def incl(losses, beta, factor):
    curve = smoothed(losses, beta); return [i + 1 for i in range(len(losses)) if losses[i] > factor * curve[i]]
def zero_first(losses, beta, factor):
    curve = smoothed(losses, beta); out = []; before = 0.0
    for i, loss in enumerate(losses):
        if loss > factor * before: out.append(i + 1)
        before = curve[i]
    return out
def from_zero_index(losses, beta, factor):
    curve = smoothed(losses, beta); return [i + 1 for i in range(len(losses)) if losses[i] > factor * curve[i - 1]]
def with_shipped(losses, beta, factor):
    curve = smoothed_shipped(losses, beta); return [i + 1 for i in range(1, len(losses)) if losses[i] > factor * curve[i - 1]]
def zero_based(losses, beta, factor):
    curve = smoothed(losses, beta); return [i for i in range(1, len(losses)) if losses[i] > factor * curve[i - 1]]
def fixed_factor(losses, beta, factor):
    curve = smoothed(losses, beta); return [i + 1 for i in range(1, len(losses)) if losses[i] > 2 * curve[i - 1]]
def fixed_beta(losses, beta, factor):
    curve = smoothed(losses, 0.9); return [i + 1 for i in range(1, len(losses)) if losses[i] > factor * curve[i - 1]]
for name, f in (('incl', incl), ('zero_first', zero_first), ('from_zero_index', from_zero_index), ('with_shipped', with_shipped), ('zero_based', zero_based), ('fixed_factor', fixed_factor), ('fixed_beta', fixed_beta)):
    print(name, f(R, BETA, 2), f(R, BETA, 3), f([9.0, 1.0, 1.0, 5.0], 0.5, 2))
# the simulated run
true, seen = simulated_run()
print('true loss from', f"{true[0]:.2f}", 'to', f"{true[-1]:.2f}", 'falls at every step', all(true[t] < true[t - 1] for t in range(1, 600)), 'seen falls at', sum(seen[t] < seen[t - 1] for t in range(1, 600)), 'of 599')
for beta in (0.9, 0.99):
    a, b = smoothed_shipped(seen, beta), smoothed(seen, beta)
    rises = sum(1 for i in range(1, 50) if a[i] > a[i - 1]); peak = max(range(600), key=lambda i: a[i]) + 1
    print(beta, 'first 50: shipped', f"{mean_gap(a, true, 50):.3f}", 'corrected', f"{mean_gap(b, true, 50):.3f}", 'rises in first 50', rises, 'of 49; corrected rises', sum(1 for i in range(1, 50) if b[i] > b[i - 1]), '| shipped peak step', peak, f"{a[peak - 1]:.2f}", 'true', f"{true[peak - 1]:.2f}",
          '| all 600: raw', f"{mean_gap(seen, true):.3f}", 'corrected', f"{mean_gap(b, true):.3f}", 'shipped', f"{mean_gap(a, true):.3f}", '| first step within 5% of true:', next(i + 1 for i in range(600) if abs(a[i] - true[i]) <= 0.05 * true[i]))
for size in (10, 20, 100):
    w = window_mean(seen, size); print('window', size, 'all', f"{mean_gap(w, true):.3f}", 'first 50', f"{mean_gap(w, true, 50):.3f}")
for beta in (0.5, 0.8, 0.9, 0.95, 0.98, 0.99):
    print('beta', beta, 'corrected all', f"{mean_gap(smoothed(seen, beta), true):.3f}")
# start at the first loss, with a first loss that went badly
spiky = [6.0] + LOSSES[1:]
print('from first', [f"{v:.2f}" for v in from_first(spiky, BETA)]); print('corrected ', [f"{v:.2f}" for v in smoothed(spiky, BETA)])
print('from first on lesson data', [f"{v:.2f}" for v in from_first(LOSSES, BETA)])
ff = from_first(seen, 0.9); print('from first, simulated: first 50', f"{mean_gap(ff, true, 50):.3f}", 'all', f"{mean_gap(ff, true):.3f}", 'first seen', f"{seen[0]:.2f}", 'true', f"{true[0]:.2f}")
print(last_line_of("print(steps_until_close(0.9, 0.05))"), '|', last_line_of("steps_until_close(1.0, 0.05)"), '|', last_line_of("steps_until_close(0.9, -1)"), '|', last_line_of("while True: pass", 3))
