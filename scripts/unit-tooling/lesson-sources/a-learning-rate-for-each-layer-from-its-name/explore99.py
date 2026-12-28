import sys
sys.path.insert(0, 'repo/scenarios/a-learning-rate-for-each-layer-from-its-name/python/src')
sys.path.insert(0, 'repo/scenarios/a-learning-rate-for-each-layer-from-its-name/python/tests')
from lesson_support import *
from layer_rates import solution as sol, practice_answer as pa, starter
for layers in (6, 10, 12, 24, 48):
    names_ = model(layers)
    wrong = [n for n in names_ if shipped_another_way(n, layers) != depth_another_way(n, layers)]
    rule = [rate_another_way(depth_another_way(n, layers), layers, 100.0, 0.8) for n in names_]
    ship = [rate_another_way(shipped_another_way(n, layers), layers, 100.0, 0.8) for n in names_]
    mono = all(a < b for a, b in zip(ship, ship[1:]))
    ratios = sorted(round(s / r, 4) for s, r in zip(ship, rule) if s != r)
    print(layers, 'misread', len(wrong), 'shipped monotone', mono, 'lowest ratio', ratios[:1], 'highest', ratios[-1:], 'bottom rate', round(rule[0], 4), 'sum rule', round(sum(rule), 2), 'sum shipped', round(sum(ship), 2))
print('12: shipped depths', [sol.depth_by_character(n) for n in sol.NAMES])
print('prefix: shipped', {sol.depth_by_character('model.' + n) for n in sol.NAMES})
for n in ['model.' + sol.NAMES[3], 'pooler.dense.weight', 'encoder.block.3.x', '', 'encoder.layer.x.weight']:
    try: print(repr(n), sol.depth_of(n))
    except ValueError as e: print(repr(n), 'ValueError', e)
    except IndexError as e: print(repr(n), 'IndexError', e)
for decay in (0.95, 0.9, 0.8, 0.65):
    print(decay, [round(100 * decay ** (L + 1), 3) for L in (6, 12, 24, 48)])
ns = names()
print('names', len(ns), 'with a layer', sum(1 for n, l in ns if l is not None), 'ways', {w: sum(1 for n, l in ns if l is not None and n == w.format(l)) for w in WAYS})
print('answer right', sum(1 for n, l in ns if pa.layer_of(n) == l), 'shipped right', sum(1 for n, l in ns if starter.layer_of(n) == l), 'oracle agrees', sum(1 for n, l in ns if layer_another_way(n) == l))
one = lambda name: next((int(s) for s in name if s.isdigit()), None)
joined = lambda name: int(''.join(s for s in name if s.isdigit())) if any(s.isdigit() for s in name) else None
print('first digit right', sum(1 for n, l in ns if one(n) == l), 'all digits joined right', sum(1 for n, l in ns if joined(n) == l))
def worked(n):
    try: return sol.depth_of(n)
    except (ValueError, IndexError): return 'refused'
print('worked example on the seeded names: refused', sum(1 for n, l in ns if worked(n) == 'refused'), 'right depth', sum(1 for n, l in ns if l is not None and worked(n) == l + 1))
