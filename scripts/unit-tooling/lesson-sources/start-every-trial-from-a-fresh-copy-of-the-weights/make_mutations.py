"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/start-every-trial-from-a-fresh-copy-of-the-weights/python/src/fresh_trials')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'STEPS = 20 ', 'STEPS = 10 ', 'data: shorter trials')
add(S, 'RATES = [3.0, 1.0, 0.3, 0.1, 0.03] ', 'RATES = [3.0, 1.0, 0.3, 0.03, 0.1] ', 'data: the last two rates change places')
add(S, 'RATES = [3.0, 1.0, 0.3, 0.1, 0.03] ', 'RATES = [3.0, 1.0, 0.3, 0.1, 0.01] ', 'data: a smaller last rate')
add(S, 'PRETRAINED = [0.1, -0.2, 0.3] ', 'PRETRAINED = [0.1, 0.2, 0.3] ', 'data: other pretrained weights')
add(S, 'TRAIN = [(1.9, -1.5, 0),', 'TRAIN = [(1.9, -1.5, 1),', 'data: another label in a training row')
add(S, '(0.3, 2.7, 1), (-2.6, -1.3, 0), (0.8, 2.1, 1)]', '(0.3, 2.7, 0), (-2.6, -1.3, 0), (0.8, 2.1, 1)]', 'data: another label in a validation row')
PR = '''    score = weights[0] + weights[1] * row[0] + weights[2] * row[1]
    score = max(-30.0, min(30.0, score))      # so that exp and log stay in range
    return 1 / (1 + math.exp(-score))
'''
add(S, PR, PR.replace('weights[0] + weights[1] * row[0] + weights[2] * row[1]', 'weights[1] * row[0] + weights[2] * row[1]'), 'predict: the bias is left out')
add(S, PR, PR.replace('weights[1] * row[0] + weights[2] * row[1]', 'weights[1] * row[1] + weights[2] * row[0]'), 'predict: the two numbers of a row change places')
add(S, PR, PR.replace('    score = max(-30.0, min(30.0, score))      # so that exp and log stay in range\n', ''), 'predict: a score is not held in range')
add(S, PR, PR.replace('max(-30.0, min(30.0, score))', 'max(-3.0, min(3.0, score))'), 'predict: a score is held between -3 and 3')
add(S, PR, PR.replace('math.exp(-score)', 'math.exp(score)'), 'predict: the chance of the other label')
LO = '''        if row[2] == 1:
            total += -math.log(chance)
        else:
            total += -math.log(1 - chance)
    return total / len(rows)
'''
add(S, LO, LO.replace('if row[2] == 1:', 'if row[2] == 0:'), 'loss: the chance of the wrong label is rewarded')
add(S, LO, LO.replace('total += -math.log(1 - chance)', 'total += -math.log(chance)'), 'loss: both labels are scored as label 1')
add(S, LO, LO.replace('return total / len(rows)', 'return total'), 'loss: a sum, and not a mean')
add(S, LO, LO.replace('            total += -math.log(chance)\n', '            total = -math.log(chance)\n'), 'loss: only the last row of label 1 counts')
TR = '''    for step in range(steps):
        slope = [0.0, 0.0, 0.0]
        for row in rows:
            miss = predict(weights, row) - row[2]
            slope[0] += miss
            slope[1] += miss * row[0]
            slope[2] += miss * row[1]
        for place in range(3):
            weights[place] -= rate * slope[place] / len(rows)
'''
add(S, TR, TR.replace('range(steps)', 'range(steps + 1)'), 'train: one step too many')
add(S, TR, TR.replace('miss = predict(weights, row) - row[2]', 'miss = row[2] - predict(weights, row)'), 'train: uphill')
add(S, TR, TR.replace('slope[1] += miss * row[0]', 'slope[1] += miss * row[1]'), 'train: the first weight learns from the second number')
add(S, TR, TR.replace('            slope[0] += miss\n', '            slope[0] += miss * row[0]\n'), 'train: the bias learns from the first number')
add(S, TR, TR.replace('weights[place] -= rate * slope[place] / len(rows)', 'weights[place] += rate * slope[place] / len(rows)'), 'train: the step goes the wrong way')
add(S, TR, TR.replace('weights[place] -= rate * slope[place] / len(rows)', 'weights[place] -= rate * slope[place]'), 'train: the slope is a sum, and not a mean')
add(S, TR, TR.replace('for place in range(3):', 'for place in range(2):'), 'train: the last weight is never trained')
add(S, TR, TR.replace('    for step in range(steps):\n        slope = [0.0, 0.0, 0.0]\n', '    slope = [0.0, 0.0, 0.0]\n    for step in range(steps):\n'), 'train: the slope is never set back to zero')
add(S, TR, TR.replace('weights[place] -= rate * slope[place] / len(rows)', 'weights[place] -= slope[place] / len(rows)'), 'train: the rate is not used')
SH = '''    results = []
    weights = start                       # the same list, under another name
    for rate in rates:
        train(weights, rows, rate, steps)
        results.append((loss(weights, held_out), rate))
    return results
'''
add(S, SH, SH.replace('weights = start  ', 'weights = list(start)  '), 'as shipped: a copy once, so the start is safe and the trials still share')
add(S, SH, SH.replace('results.append((loss(weights, held_out), rate))', 'results.append((loss(weights, rows), rate))'), 'as shipped: the loss on the rows it trained on')
add(S, SH, SH.replace('results.append((loss(weights, held_out), rate))', 'results.append((rate, loss(weights, held_out)))'), 'as shipped: the rate comes first in a pair')
SW = '''    before = list(start)
    results = []
    for rate in rates:
        weights = list(start)             # a new list with the same numbers
        train(weights, rows, rate, steps)
        results.append((loss(weights, held_out), rate))
    assert list(start) == before, "a trial changed the starting weights"
    return results
'''
add(S, SW, SW.replace('        weights = list(start)             # a new list with the same numbers\n', '        weights = start\n'), 'the rule: a second name in place of a copy')
add(S, SW, SW.replace('    results = []\n    for rate in rates:\n        weights = list(start)             # a new list with the same numbers\n', '    results = []\n    weights = list(start)\n    for rate in rates:\n'), 'the rule: one copy for all trials')
add(S, SW, SW.replace('    before = list(start)\n', '    before = start\n'), 'the rule: the check compares the start with itself')
add(S, SW, SW.replace('    assert list(start) == before, "a trial changed the starting weights"\n', ''), 'the rule: the start is not checked')
add(S, SW, SW.replace('assert list(start) == before,', 'assert start == before,'), 'the rule: a tuple of starting weights never passes the check')
add(S, SW, SW.replace('results.append((loss(weights, held_out), rate))', 'results.append((loss(weights, rows), rate))'), 'the rule: the loss on the rows it trained on')
add(S, SW, SW.replace('results.append((loss(weights, held_out), rate))', 'results.append((rate, loss(weights, held_out)))'), 'the rule: the rate comes first in a pair')
add(S, SW, SW.replace('train(weights, rows, rate, steps)', 'train(weights, rows, rates[0], steps)'), 'the rule: every trial uses the first rate')
add(S, '    start = list(PRETRAINED)\n    shipped = sweep_as_shipped(start,', '    start = PRETRAINED\n    shipped = sweep_as_shipped(start,', 'output: what shipped is handed the pretrained weights themselves')
add(S, '        fresh[rate] = value\n', '        fresh[rate] = 0.0\n', 'output: the losses from a fresh copy are not kept')
add(S, 'print(f"{rate:<7} {shipped[place][0]:.3f}        {ruled[place][0]:.3f}")', 'print(f"{rate:<7} {ruled[place][0]:.3f}        {shipped[place][0]:.3f}")', 'output: the two columns change places')
add(S, '    worst, best = min(shipped)[1], min(ruled)[1]\n', '    worst, best = max(shipped)[1], min(ruled)[1]\n', 'output: the highest loss as shipped is called its pick')
add(S, '    worst, best = min(shipped)[1], min(ruled)[1]\n', '    worst, best = min(shipped)[1], min(shipped)[1]\n', 'output: the pick of the rule is the pick as shipped')
add(S, 'f"[{start[0]:.2f}, {start[1]:.2f}, {start[2]:.2f}]")', 'f"[{start[0]:.2f}, {start[1]:.2f}, {start[1]:.2f}]")', 'output: a weight is printed twice')
add(S, '    back = list(reversed(RATES))\n', '    back = list(RATES)\n', 'output: the other order is the same order')
add(S, '    same = min(sweep(PRETRAINED, back, TRAIN, VALID, STEPS))[1]\n', '    same = min(sweep(PRETRAINED, back, TRAIN, VALID, STEPS))[0]\n', 'output: a loss is printed for a rate')
add(S, '    assert (worst, best) == (0.03, 0.3), "the two picks"\n', '    assert (worst, best) == (0.03, 1.0), "the two picks"\n', 'assert: another pick')
add(S, '    assert shipped[1] != ruled[1], "the second trial as shipped began where the first stopped"\n', '    assert shipped[1] == ruled[1], "the second trial as shipped began where the first stopped"\n', 'assert: the second trial is the same')

for F in ('starter.py', 'practice_answer.py'):
    add(F, 'START = [[0.5, -0.5], [1.0]] ', 'START = [[0.5, -0.5], [2.0]] ', f'{F}: other starting weights')
    add(F, '            layer[place] -= rate\n', '            layer[place] += rate\n', f'{F}: a trial moves the numbers the other way')
    add(F, '    if mine != start:\n', '    if mine == start:\n', f'{F}: the first check is turned around')
    add(F, '    if len(start) != 2:\n', '    if len(start) != 3:\n', f'{F}: the second check wants three layers')
    add(F, '    if start[0][0] != 0.5:\n', '    if start[0][0] != 9.0:\n', f'{F}: the third check wants the change to show')
    add(F, '    if start[1][0] != 1.0:\n', '    if start[1][0] != 9.0:\n', f'{F}: the last check wants the change to show')
    add(F, '    trial(weights, 0.1)\n', '    trial(weights, 0.2)\n', f'{F}: the output is for another trial')
    add(F, '    weights = fresh(START)\n', '    weights = START\n', f'{F}: the output trains the start itself')

A = 'practice_answer.py'
AN = '''    mine = []
    for layer in start:
        mine.append(list(layer))
    return mine
# --- answer ends ---
'''
add(A, AN, AN.replace('mine.append(list(layer))', 'mine.append(layer)'), 'answer: the inner lists are shared again')
add(A, AN, AN.replace('for layer in start:', 'for layer in start[:1]:'), 'answer: only the first layer is copied')
add(A, AN, AN.replace('    return mine\n', '    return start\n'), 'answer: the start itself is handed back')
add(A, AN, AN.replace('mine.append(list(layer))', 'mine.append([0.0] * len(layer))'), 'answer: new weights, and not a copy')
add(A, AN, AN.replace('mine.append(list(layer))', 'mine = mine + layer'), 'answer: the layers run together into one list')
add(A, AN, AN.replace('    mine = []\n    for layer in start:\n        mine.append(list(layer))\n', '    mine = list(start)\n    mine[0] = list(start[0])\n'), 'answer: the last layer is still shared')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '    return list(start)\n\n\nif __name__', '    return start\n\n\nif __name__', 'starter: as shipped the start itself is handed back')
add(ST, 'got {mine}")\n        sys.exit(1)\n', 'got {mine}")\n        sys.exit(0)\n', 'starter: a failed first check exits with 0')
add(ST, 'f"start; the start is now {start}")\n        sys.exit(1)\n    mine = fresh(start)\n    mine[1][0] = 9.0\n', 'f"start; the start is now {start}")\n        sys.exit(0)\n    mine = fresh(start)\n    mine[1][0] = 9.0\n', 'starter: the failed check as shipped exits with 0')
add(ST, '    mine.append([9.0])\n', '    start.append([9.0])\n    start.pop()\n', 'starter: the second check adds nothing to the copy')
add(ST, '    mine = fresh(start)\n    mine[0][0] = 9.0\n', '    mine = fresh(start)\n    mine[0] = [9.0, -0.5]\n', 'starter: the third check puts a new list in place of the first layer')
add(ST, '    mine = fresh(start)\n    mine[1][0] = 9.0\n', '    mine = fresh(start)\n    mine[1] = [9.0]\n', 'starter: the last check puts a new list in place of the last layer')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
