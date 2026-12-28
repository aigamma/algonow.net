import sys, time
sys.path.insert(0, 'repo/scenarios/train-on-halves-of-the-labels-before-buying-more/python/tests')
sys.path.insert(0, 'repo/scenarios/train-on-halves-of-the-labels-before-buying-more/python/src')
from lesson_support import experiment, worlds, LESSON
from label_curve.solution import RUNS, gains, gained_once, LEAST

start = time.time()
lesson = experiment(**LESSON)
print('lesson world runs equal RUNS:', lesson["runs"] == RUNS, '| true last', lesson["last"], 'true next', lesson["next"], f'| {time.time() - start:.2f} s')
start = time.time()
W = worlds()
print(f'{len(W)} worlds in {time.time() - start:.1f} s')
mean = lambda v: sum(v) / len(v) if v else float('nan')
single = [gained_once(w["runs"]) for w in W]
two = [gains(w["runs"])[-1][2] for w in W]
last = [w["last"] for w in W]; nxt = [w["next"] for w in W]
print('mean abs error against the true last gain: single', round(mean([abs(a - b) for a, b in zip(single, last)]), 3), 'two', round(mean([abs(a - b) for a, b in zip(two, last)]), 3))
print('closer to the truth: two in', sum(abs(b - t) < abs(a - t) for a, b, t in zip(single, two, last)), 'single in', sum(abs(a - t) < abs(b - t) for a, b, t in zip(single, two, last)), 'same', sum(abs(a - t) == abs(b - t) for a, b, t in zip(single, two, last)))
print('off by a point or more: single', sum(abs(a - t) >= 1 for a, t in zip(single, last)), 'two', sum(abs(b - t) >= 1 for b, t in zip(two, last)))
print('no gain at all: single', sum(a <= 0 for a in single), 'two', sum(b <= 0 for b in two), '| true last gain <= 0 in', sum(t <= 0 for t in last))
print('as a forecast of the next: single', round(mean([abs(a - n) for a, n in zip(single, nxt)]), 3), 'two', round(mean([abs(b - n) for b, n in zip(two, nxt)]), 3))
print('decisions differ at the bar in', sum((a >= LEAST) != (b >= LEAST) for a, b in zip(single, two)))
for name, est in (('single', single), ('two', two)):
    buy = [n for e, n in zip(est, nxt) if e >= LEAST]; stop = [n for e, n in zip(est, nxt) if e < LEAST]
    print(f'  {name}: buy {len(buy)} (next truly {mean(buy):+.2f}), stop {len(stop)} (next truly {mean(stop):+.2f})')
worth = [i for i, n in enumerate(nxt) if n >= 1.0]; flat = [i for i, n in enumerate(nxt) if n < 0.5]
print(f'  next truly gains a point or more in {len(worth)} worlds: two buys in {sum(two[i] >= LEAST for i in worth)}, single in {sum(single[i] >= LEAST for i in worth)}')
print(f'  next truly gains under half a point in {len(flat)} worlds: two buys in {sum(two[i] >= LEAST for i in flat)}, single in {sum(single[i] >= LEAST for i in flat)}')
# the spread of the two halves as a yardstick
spread = [100 * (max(w["runs"][1600]) - min(w["runs"][1600])) / 1000 for w in W]
buy = [n for g, s, n in zip(two, spread, nxt) if g > s]; stop = [n for g, s, n in zip(two, spread, nxt) if g <= s]
print(f'spread rule: buy {len(buy)} ({mean(buy):+.2f}), stop {len(stop)} ({mean(stop):+.2f}); spread under 0.3 in {sum(s < 0.3 for s in spread)} worlds, over 2 in {sum(s > 2 for s in spread)}')
print(f'true last {mean(last):+.3f}, true next {mean(nxt):+.3f}, ratio {sum(nxt) / sum(last):.3f}; next under last in {sum(n < t for n, t in zip(nxt, last))}; next gain negative in {sum(n < 0 for n in nxt)}')
# gains shrink from doubling to doubling?
shr = sum(1 for w in W if (lambda g: g[0] > g[1] > g[2])([x[2] for x in gains(w["runs"])]))
print('worlds in which each doubling gained less than the one before (on the team gold):', shr)
