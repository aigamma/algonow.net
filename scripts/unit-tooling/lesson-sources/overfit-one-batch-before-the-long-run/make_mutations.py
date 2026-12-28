"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/overfit-one-batch-before-the-long-run/python/src/one_batch')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '    total = weights[-1]\n', '    total = 0.0\n', 'predict: the last weight is left out')
add(S, '        total += weight * value\n    if total >= 0:', '        total += weight + value\n    if total >= 0:', 'predict: a weight and its number are added')
add(S, '    if total >= 0:\n        return 1 / (1 + math.exp(-total))\n', '    if total >= 0:\n        return 1 / (1 + math.exp(total))\n', 'predict: the sign of the total is lost for a total over 0')
add(S, '    return grown / (1 + grown)\n', '    return grown\n', 'predict: for a total under 0 the chance is not brought under 1')
add(S, '    if total >= 0:\n', '    if total >= 1000:\n', 'predict: the branch that cannot overflow is not taken')
add(S, '        if label == 1:\n            total -= math.log(max(chance, TINY))\n', '        if label == 0:\n            total -= math.log(max(chance, TINY))\n', 'loss_of: the two labels change places')
add(S, '            total -= math.log(max(chance, TINY))\n', '            total -= math.log(chance)\n', 'loss_of: a chance of 0 has no floor')
add(S, '            total -= math.log(max(1 - chance, TINY))\n', '            total -= math.log(max(chance, TINY))\n', 'loss_of: a label of 0 is scored as a label of 1')
add(S, '    return total / len(batch)\n', '    return total\n', 'loss_of: the sum, and not the mean')
add(S, '        error = predict(weights, features) - label\n', '        error = label - predict(weights, features)\n', 'slopes_of: the sign of the error is turned')
add(S, '            slopes[place] += error * value / len(batch)\n', '            slopes[place] += error / len(batch)\n', 'slopes_of: the number of the example is left out')
add(S, '        slopes[-1] += error / len(batch)\n', '        slopes[-1] += 0.0\n', 'slopes_of: the last weight has no slope')
add(S, '            slopes[place] += error * value / len(batch)\n', '            slopes[place] += error * value\n', 'slopes_of: the sum, and not the mean')
SH = '''    for weight, slope in zip(weights, slopes_of(weights, batch)):
        weight = weight - rate * slope
    return weights
'''
add(S, SH, '''    for place, slope in enumerate(slopes_of(weights, batch)):
        weights[place] = weights[place] - rate * slope
    return weights
''', 'as shipped: the list is changed in place, so the loop learns')
ST = '''    after = []
    for weight, slope in zip(weights, slopes_of(weights, batch)):
        after.append(weight - rate * slope)
    return after
'''
add(S, ST, ST.replace('weight - rate * slope', 'weight + rate * slope'), 'step: the weights move with their slope')
add(S, ST, ST.replace('after.append(weight - rate * slope)', 'after.append(weight)'), 'step: the weights do not move')
add(S, ST, ST.replace('    return after\n', '    return weights\n'), 'step: the old list is returned')
add(S, ST, ST.replace('weight - rate * slope', 'weight - slope'), 'step: the rate is left out')
OV = '''    weights = [0.0] * (len(batch[0][0]) + 1)
    losses = [loss_of(weights, batch)]
    for _ in range(steps):
        weights = step_of(weights, batch, RATE)
        losses.append(loss_of(weights, batch))
    return losses
'''
add(S, OV, OV.replace('[0.0] * (len(batch[0][0]) + 1)', '[0.0] * len(batch[0][0])'), 'overfit: no weight of its own for the last place')
add(S, OV, OV.replace('    losses = [loss_of(weights, batch)]\n', '    losses = []\n'), 'overfit: the loss before the first step is left out')
add(S, OV, OV.replace('weights = step_of(weights, batch, RATE)', 'weights = step(weights, batch, RATE)'), 'overfit: the repaired step is always taken')
add(S, OV, OV.replace('for _ in range(steps):', 'for _ in range(steps - 1):'), 'overfit: one step too few')
add(S, OV, OV.replace('        losses.append(loss_of(weights, batch))\n', '        losses.append(loss_of(weights, batch[:4]))\n'), 'overfit: the loss is looked at on half of the batch')
add(S, '    ((0.4, 0.7), 0),\n', '    ((0.4, 0.7), 1),\n', 'one example of the input has the other label')
add(S, 'RATE = 1.0 ', 'RATE = 0.5 ', 'the rate of the input is one half')
add(S, 'STEPS = 300 ', 'STEPS = 200 ', 'the check of the input has 200 steps')
add(S, 'BAR = 0.10 ', 'BAR = 0.03 ', 'the bar of the input is 0.03')
add(S, 'TINY = 1e-12 ', 'TINY = 1e-3 ', 'the least chance of the input is a thousandth')
add(S, 'SHOWN = (0, 1, 10, 25, 75, 150, 300)\n', 'SHOWN = (0, 1, 10, 25, 75, 150, 299)\n', 'the output shows step 299 last')
add(S, '        if losses[-1] < BAR:\n', '        if losses[0] < BAR:\n', 'the output judges the loss before the first step')
add(S, '        print(f"{count:<12}{shipped[count]:<12.3f}{repaired[count]:.3f}")\n', '        print(f"{count:<12}{repaired[count]:<12.3f}{shipped[count]:.3f}")\n', 'the output gives each column to the other loop')

A = 'practice_answer.py'
NE = '''    for count in range(1, limit + 1):
        weights = step_of(weights, batch, RATE)
        if loss_of(weights, batch) < BAR:
            return count
    return None
# --- answer ends ---'''
add(A, NE, NE.replace('return count\n', 'return count - 1\n'), 'answer: the step before the one that got under the bar')
add(A, NE, NE.replace('range(1, limit + 1)', 'range(1, limit)'), 'answer: the last step of the limit is not taken')
add(A, NE, NE.replace('range(1, limit + 1)', 'range(1, limit + 2)'), 'answer: one step more than the limit is taken')
add(A, NE, NE.replace('    return None\n', '    return limit\n'), 'answer: the limit when the bar is never reached')
add(A, NE, NE.replace('weights = step_of(weights, batch, RATE)', 'weights = step(weights, batch, RATE)'), 'answer: the repaired step is always taken')
add(A, NE, NE.replace('''        weights = step_of(weights, batch, RATE)
        if loss_of(weights, batch) < BAR:
            return count
''', '''        if loss_of(weights, batch) < BAR:
            return count
        weights = step_of(weights, batch, RATE)
'''), 'answer: the loss is looked at before the step is taken')
add(A, NE, NE.replace('if loss_of(weights, batch) < BAR:', 'if loss_of(weights, batch) > BAR:'), 'answer: the first step over the bar')
add(A, '    for name, step_of in (("repaired", step), ("as shipped", step_as_shipped)):\n', '    for name, step_of in (("as shipped", step), ("repaired", step_as_shipped)):\n', 'answer: the output gives each loop the name of the other')
add(A, 'BAR = 0.10 ', 'BAR = 0.20 ', 'answer: the bar of the input is 0.20')
add(A, '        after.append(weight - rate * slope)\n', '        after.append(weight - rate * slope / 2)\n', 'answer: its repaired step moves half as far')
add(A, '        if count is None:\n', '        if count is not None:\n', 'answer: the output gives each line to the other case')

R2 = 'starter.py'
add(R2, '    got = needed(step, BATCH, 300)\n    if got != 101:\n', '    got = needed(step, BATCH, 300)\n    if got == 101:\n', 'starter: the first check is turned around')
add(R2, '    got = needed(step_as_shipped, BATCH, 300)\n    if got is not None:\n', '    got = needed(step_as_shipped, BATCH, 300)\n    if got is None:\n', 'starter: the second check is turned around')
add(R2, '    got = needed(step, BATCH, 101)\n    if got != 101:\n', '    got = needed(step, BATCH, 101)\n    if got == 101:\n', 'starter: the third check is turned around')
add(R2, '    got = needed(step, BATCH, 100)\n    if got is not None:\n', '    got = needed(step, BATCH, 100)\n    if got is None:\n', 'starter: the last check is turned around')
add(R2, '    got = needed(step, BATCH, 101)\n', '    got = needed(step, BATCH, 102) and 101\n', 'starter: the third check gives the loop a step to spare')
add(R2, '    got = needed(step, BATCH, 100)\n', '    got = needed(step, BATCH, 99)\n', 'starter: the last check is two steps short')
add(R2, '    got = needed(step_as_shipped, BATCH, 300)\n', '    got = needed(step_as_shipped, BATCH, 300) if False else None\n', 'starter: the second check does not run the loop')
add(R2, 'under the bar after 101 steps; got {got}")\n        sys.exit(1)\n', 'under the bar after 101 steps; got {got}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'never gets under the bar, so None; got {got}")\n        sys.exit(1)\n', 'never gets under the bar, so None; got {got}")\n', 'starter: the second check reports and goes on')
add(R2, 'the last step still counts: 101; got {got}")\n        sys.exit(1)\n', 'the last step still counts: 101; got {got}")\n', 'starter: the third check reports and goes on')
add(R2, 'is one step short, so None; got {got}")\n        sys.exit(1)\n', 'is one step short, so None; got {got}")\n', 'starter: the last check reports and goes on')
add(R2, '        weights = step_of(weights, batch, RATE)\n    return limit\n', '        weights = step_of(weights, batch, RATE)\n    return None\n', 'starter: as shipped None is returned')
add(R2, 'BAR = 0.10 ', 'BAR = 0.20 ', 'starter: the bar of the input is 0.20')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-one-batch.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
