"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/train-on-halves-of-the-labels-before-buying-more/python/src/label_curve')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '    size = len(items) // count\n', '    size = len(items) // count + 1\n', 'parts: every part is one item too long')
add(S, '    for start in range(0, size * count, size):\n', '    for start in range(0, len(items), size):\n', 'parts: what is left over becomes a part of its own')
add(S, '        out.append(items[start:start + size])\n', '        out.append(items[start:start + size - 1])\n', 'parts: every part is one item too short')
add(S, '        out.append(items[start:start + size])\n', '        out.append(items[:size])\n', 'parts: every part is the first one')
add(S, '    if count < 1 or count > len(items):\n', '    if count < 1:\n', 'parts: more parts than items are not refused')
add(S, '    if count < 1 or count > len(items):\n', '    if count < 0 or count > len(items):\n', 'parts: no parts at all are not refused')
add(S, '    return 100 * right / GOLD\n', '    return right / GOLD\n', 'percent: a share, and not a percentage')
add(S, '    return sum(values) / len(values)\n', '    return sum(values) / (len(values) + 1)\n', 'mean: divided by one too many')
add(S, '    return sum(values) / len(values)\n', '    return max(values)\n', 'mean: the best run of a size, and not the mean')
ONCE = '    sizes = sorted(runs)\n    return percent(runs[sizes[-1]][0] - runs[sizes[-2]][0])\n'
add(S, ONCE, ONCE.replace('runs[sizes[-2]][0])', 'runs[sizes[-2]][-1])'), 'as shipped: the last run of the size before is taken')
add(S, ONCE, ONCE.replace('runs[sizes[-2]][0])', 'runs[sizes[0]][0])'), 'as shipped: the smallest size is compared with')
add(S, ONCE, ONCE.replace('sizes = sorted(runs)', 'sizes = list(runs)'), 'as shipped: the sizes are taken in the order in which they were written')
add(S, ONCE, ONCE.replace('runs[sizes[-1]][0] - runs[sizes[-2]][0]', 'sum(runs[sizes[-1]]) / len(runs[sizes[-1]]) - sum(runs[sizes[-2]]) / len(runs[sizes[-2]])'), 'as shipped: the means are compared, which is the rule')
GAINS = '''    sizes = sorted(runs)
    out = []
    for small, large in zip(sizes, sizes[1:]):
        out.append((small, large, percent(mean(runs[large]) - mean(runs[small]))))
    return out
'''
add(S, GAINS, GAINS.replace('zip(sizes, sizes[1:])', 'zip(sizes, sizes[2:])'), 'gains: each size is compared with the one after the next')
add(S, GAINS, GAINS.replace('mean(runs[large]) - mean(runs[small])', 'runs[large][0] - runs[small][0]'), 'gains: the first run of each size is taken')
add(S, GAINS, GAINS.replace('mean(runs[large]) - mean(runs[small])', 'mean(runs[large]) - max(runs[small])'), 'gains: the best run of the size before is compared with')
add(S, GAINS, GAINS.replace('mean(runs[large]) - mean(runs[small])', 'mean(runs[small]) - mean(runs[large])'), 'gains: the sign is turned around')
add(S, GAINS, GAINS.replace('out.append((small, large,', 'out.append((large, small,'), 'gains: the two sizes change places')
add(S, GAINS, GAINS.replace('sizes = sorted(runs)', 'sizes = list(runs)'), 'gains: the sizes are taken in the order in which they were written')
add(S, GAINS, GAINS.replace('sizes = sorted(runs)', 'sizes = sorted(runs)[1:]'), 'gains: the first doubling is left out')
add(S, '    1600: [829, 809],\n', '    1600: [809, 829],\n', 'the two halves of the input change places')
add(S, '    3200: [835],\n', '    3200: [836],\n', 'the run on all labels has one more right answer')
add(S, '    800: [804, 803, 778, 790],\n', '    800: [804, 803, 778, 791],\n', 'one quarter of the input has one more right answer')
add(S, 'LEAST = 1.0 ', 'LEAST = 2.0 ', 'the bar of the input is two points')
add(S, 'GOLD = 1000\n', 'GOLD = 2000\n', 'the gold set of the input has 2,000 tickets')
add(S, '          "buy more" if once >= LEAST else "stop")\n', '          "buy more" if once <= LEAST else "stop")\n', 'the output turns the answer as shipped around')
add(S, '          f"buy the next {large} labels" if gain >= LEAST else "stop")\n', '          f"buy the next {large} labels" if gain >= LEAST + 1 else "stop")\n', 'the output asks one point more of the rule')
add(S, '{percent(min(scores)):<9.1f}', '{percent(scores[0]):<9.1f}', 'the output shows the first run as the lowest')
add(S, '    for count in (2, 4):\n', '    for count in (2, 3):\n', 'the output shows the cut into three parts')
add(S, '    small, large, gain = gains(RUNS)[-1]\n', '    small, large, gain = gains(RUNS)[0]\n', 'the output judges the first doubling')
add(S, '        step = f"{small} to {large}"\n        print(f"{step:<16}{gain:+.1f} points")\n', '        step = f"{large} to {small}"\n        print(f"{step:<16}{gain:+.1f} points")\n', 'the output names each doubling backwards')

A = 'practice_answer.py'
EN = '''    for small, large, gain in gains(runs):
        if gain < least:
            return small
    return None
# --- answer ends ---'''
add(A, EN, EN.replace('if gain < least:', 'if gain <= least:'), 'answer: a gain at the bar counts as too little')
add(A, EN, EN.replace('return small', 'return large'), 'answer: the size after the doubling is returned')
add(A, EN, EN.replace('    return None\n', '    return sorted(runs)[-1]\n'), 'answer: the largest size when no doubling is under the bar')
add(A, EN, EN.replace('in gains(runs):', 'in reversed(gains(runs)):'), 'answer: the last doubling under the bar')
add(A, EN, EN.replace('if gain < least:', 'if gain < least - 1:'), 'answer: the bar is a point lower')
add(A, EN, EN.replace('if gain < least:', 'if gain > least:'), 'answer: the first doubling over the bar')
add(A, 'LEAST = 2.0 ', 'LEAST = 1.0 ', 'answer: the bar of the input is one point')
add(A, '        out.append((small, large, percent(mean(runs[large]) - mean(runs[small]))))\n', '        out.append((small, large, percent(runs[large][0] - runs[small][0])))\n', 'answer: its gains take the first run of each size')
add(A, '    for least in (LEAST, 1.0):\n', '    for least in (LEAST,):\n', 'answer: the output leaves the second bar out')
add(A, '            print(f"with a bar of {least} points, {size} labels were enough")\n', '            print(f"with a bar of {least} points, {size * 2} labels were enough")\n', 'answer: the output names the size after the doubling')

R2 = 'starter.py'
add(R2, '    if got != 200:\n', '    if got == 200:\n', 'starter: the first check is turned around')
add(R2, '    got = enough({100: [500], 200: [600], 400: [700]}, 1.0)\n    if got is not None:\n', '    got = enough({100: [500], 200: [600], 400: [700]}, 1.0)\n    if got is None:\n', 'starter: the second check is turned around')
add(R2, '    if got != 100:\n', '    if got == 100:\n', 'starter: the third check is turned around')
add(R2, '    got = enough({100: [500], 200: [510]}, 1.0)\n    if got is not None:\n', '    got = enough({100: [500], 200: [510]}, 1.0)\n    if got is None:\n', 'starter: the last check is turned around')
add(R2, '    got = enough({100: [500], 200: [600], 400: [700]}, 1.0)\n', '    got = enough({100: [500], 200: [600]}, 1.0) and None\n', 'starter: the second check cannot see a wrong size')
add(R2, '    got = enough({100: [500], 200: [504], 400: [600], 800: [603]}, 1.0)\n', '    got = enough({100: [500], 200: [504], 400: [600], 800: [700]}, 1.0)\n', 'starter: the third check has one doubling under the bar only')
add(R2, '    got = enough({100: [500], 200: [510]}, 1.0)\n', '    got = enough({100: [500], 200: [511]}, 1.0)\n', 'starter: the last check has a gain over the bar')
add(R2, 'so 200 were enough; got {got}")\n        sys.exit(1)\n', 'so 200 were enough; got {got}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'gained 10 points, so None; got {got}")\n        sys.exit(1)\n', 'gained 10 points, so None; got {got}")\n', 'starter: the second check reports and goes on')
add(R2, 'the first one counts: 100; got {got}")\n        sys.exit(1)\n', 'the first one counts: 100; got {got}")\n', 'starter: the third check reports and goes on')
add(R2, 'was worth it, so None; got {got}")\n        sys.exit(1)\n', 'was worth it, so None; got {got}")\n', 'starter: the last check reports and goes on')
add(R2, '    return sorted(runs)[-1]\n', '    return sorted(runs)[0]\n', 'starter: as shipped the smallest size is returned')
add(R2, '        out.append((small, large, percent(mean(runs[large]) - mean(runs[small]))))\n', '        out.append((small, large, percent(runs[large][0] - runs[small][0])))\n', 'starter: its gains take the first run of each size')
add(R2, 'LEAST = 2.0 ', 'LEAST = 1.0 ', 'starter: the bar of the input is one point')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-label-curve.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
