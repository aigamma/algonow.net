import sys, pathlib, statistics
root = pathlib.Path('repo/scenarios/count-adapter-parameters-before-the-run/python').resolve()
sys.path.insert(0, str(root / 'src')); sys.path.insert(0, str(root / 'tests'))
from adapter_count.solution import estimate_shipped, count, LAYERS, TARGETS, RANK
import lesson_support as L
models = L.random_models()
by = {}
for layers, targets, rank, hidden, choice in models:
    base, adapters, sizes = count(layers, targets, rank)
    guess = estimate_shipped(layers, targets, rank, hidden)
    by.setdefault(choice, []).append((adapters / guess, 100 * adapters / base, 100 * sizes.get('head', 0) / adapters))
for choice, rows in sorted(by.items()):
    ratios = [r for r, s, h in rows]; shares = [s for r, s, h in rows]; heads = [h for r, s, h in rows]
    print(choice, len(rows), 'ratio min/median/max', round(min(ratios), 2), round(statistics.median(ratios), 2), round(max(ratios), 2), '| percent of model median', round(statistics.median(shares), 3), '| head share median', round(statistics.median(heads), 1), 'exact', sum(1 for r in ratios if r == 1.0))
print('lesson without head:', count(LAYERS, ['q', 'v', 'up', 'down'], RANK)[1], 'attention only:', count(LAYERS, ['q', 'v'], RANK)[1], estimate_shipped(LAYERS, ['q', 'v'], RANK, 512))
