import sys, random, statistics
sys.path.insert(0, 'repo/scenarios/take-weight-decay-out-of-the-gradient/python/src')
sys.path.insert(0, 'repo/scenarios/take-weight-decay-out-of-the-gradient/python/tests')
from lesson_support import alternating, random_signs, from_history, SWEEP
from decoupled_decay import solution as s
settings = (s.LR, s.DECAY, s.BETA1, s.BETA2, s.TINY)
worst = 0
for name, size in s.GRADIENTS.items():
    for how, fn in (('plain', s.step_plain), ('shipped', s.step_shipped), ('decoupled', s.step_decoupled)):
        a = s.train(s.START, size, s.STEPS, fn); b = from_history(s.START, alternating(size, s.STEPS), how, settings)
        worst = max(worst, max(abs(x - y) for x, y in zip(a, b)))
print('largest difference from the history oracle', worst)
print('took ratio quiet/busy', (1.9824 - 1.1200) / (1.9824 - 1.9341))
print('--- sweep of sizes: what decay took in 100 steps (alternating signs)')
for size in SWEEP['sizes']:
    p = s.train(s.START, size, s.STEPS, s.step_plain)[-1]; a = s.train(s.START, size, s.STEPS, s.step_shipped)[-1]; d = s.train(s.START, size, s.STEPS, s.step_decoupled)[-1]
    print(size, 'plain', round(p, 4), 'shipped took', round(p - a, 4), 'decoupled took', round(p - d, 4))
print('--- random signs, 200 runs each')
for size in (0.04, 4.0):
    rng = random.Random(SWEEP['seed'])
    ts, td = [], []
    for _ in range(SWEEP['runs']):
        g = random_signs(rng, size, SWEEP['steps'])
        p = from_history(s.START, g, 'plain', settings)[-1]; a = from_history(s.START, g, 'shipped', settings)[-1]; d = from_history(s.START, g, 'decoupled', settings)[-1]
        ts.append(p - a); td.append(p - d)
    print(size, 'shipped took mean', round(statistics.mean(ts), 4), 'min', round(min(ts), 4), 'max', round(max(ts), 4), '| decoupled mean', round(statistics.mean(td), 4), 'min', round(min(td), 4), 'max', round(max(td), 4))
print('first step', s.train(2.0, 4.0, 1, s.step_shipped), s.train(2.0, 4.0, 1, s.step_plain), s.train(2.0, 0.04, 1, s.step_shipped))
print('expected compounding', s.START * (1 - (1 - s.LR * s.DECAY) ** s.STEPS))
# anchor practice
print('anchor 2.0 decoupled', from_history(2.0, alternating(4.0, 100), 'decoupled', settings, anchor=2.0)[-1])
