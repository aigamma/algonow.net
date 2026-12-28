"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/weight-the-loss-by-class-frequency/python/src/class_weights')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
CE = '    if label == 1:\n        return -math.log(chance)\n    return -math.log(1 - chance)\n'
add(S, CE, CE.replace('if label == 1:', 'if label == 0:'), 'cross_entropy: the two labels are swapped')
add(S, CE, CE.replace('        return -math.log(chance)\n', '        return math.log(chance)\n'), 'cross_entropy: the loss of a 1 has the wrong sign')
add(S, CE, CE.replace('    return -math.log(1 - chance)\n', '    return -math.log(chance)\n'), 'cross_entropy: a 0 is judged by the chance of a 1')
CW = '    counts = {}\n    for label in labels:\n        counts[label] = counts.get(label, 0) + 1\n    weights = {}\n    for label in counts:\n        weights[label] = len(labels) / (len(counts) * counts[label])\n    return weights\n\n\ndef loss_shipped('
add(S, CW, CW.replace('counts.get(label, 0) + 1', 'counts.get(label, 1) + 1'), 'class_weights: every count is one too high')
add(S, CW, CW.replace('len(labels) / (len(counts) * counts[label])', 'len(labels) / counts[label]'), 'class_weights: the number of classes is left out')
add(S, CW, CW.replace('len(labels) / (len(counts) * counts[label])', 'counts[label] / len(labels)'), 'class_weights: the share of the class and not its inverse')
add(S, CW, CW.replace('len(labels) / (len(counts) * counts[label])', 'len(labels) / (2 * counts[label])'), 'class_weights: the classes are taken to be two')
add(S, CW, CW.replace('len(labels) / (len(counts) * counts[label])', '1 / counts[label]'), 'class_weights: one over the count')
LS = '    total = 0.0\n    for label, chance in zip(labels, chances):\n        total += cross_entropy(label, chance)\n    return total / len(labels)\n'
add(S, LS, LS.replace('return total / len(labels)', 'return total'), 'as shipped: the sum and not the mean')
add(S, LS, LS.replace('total += cross_entropy(label, chance)', 'total += cross_entropy(1, chance)'), 'as shipped: every ticket is judged as a 1')
LW = '    total = 0.0\n    weight_sum = 0.0\n    for label, chance in zip(labels, chances):\n        total += weights[label] * cross_entropy(label, chance)\n        weight_sum += weights[label]\n    return total / weight_sum\n'
add(S, LW, LW.replace('total += weights[label] * cross_entropy(label, chance)', 'total += cross_entropy(label, chance)'), 'weighted: the losses are not weighted')
add(S, LW, LW.replace('weight_sum += weights[label]', 'weight_sum += 1'), 'weighted: the sum is divided by the number of tickets')
add(S, LW, LW.replace('total += weights[label] * cross_entropy(label, chance)', 'total += weights[1 - label] * cross_entropy(label, chance)'), 'weighted: each ticket gets the weight of the other class')
BC = '    ones = 0.0\n    everything = 0.0\n    for label in labels:\n        everything += weights[label]\n        if label == 1:\n            ones += weights[label]\n    return ones / everything\n'
add(S, BC, BC.replace('if label == 1:', 'if label == 0:'), 'best_constant: the share of the tickets that need nobody')
add(S, BC, BC.replace('return ones / everything', 'return ones / (everything - ones)'), 'best_constant: the odds and not the share')
add(S, BC, BC.replace('everything += weights[label]', 'everything += 1'), 'best_constant: the weight of a 1 over the number of tickets')
FL = '    found = 0\n    false_alarms = 0\n    for label, chance in zip(labels, chances):\n        if chance >= THRESHOLD:\n            if label == 1:\n                found += 1\n            else:\n                false_alarms += 1\n    return found + false_alarms, found, false_alarms\n'
add(S, FL, FL.replace('if chance >= THRESHOLD:', 'if chance > THRESHOLD:'), 'flags: a chance exactly at the threshold is not flagged')
add(S, FL, FL.replace('            if label == 1:\n', '            if label == 0:\n'), 'flags: found and false alarms are swapped')
add(S, FL, FL.replace('return found + false_alarms, found, false_alarms', 'return found, found, false_alarms'), 'flags: the false alarms are not counted as flags')
add(S, 'THRESHOLD = 0.5 ', 'THRESHOLD = 0.58', 'a ticket is flagged only at 0.58 or more')
add(S, '("t15", 1, 0.20, 0.55)', '("t15", 1, 0.20, 0.45)', 'one ticket that needs a person gets a lower chance at step 500')
add(S, '("t03", 0, 0.15, 0.55)', '("t03", 1, 0.15, 0.55)', 'one more ticket of the input needs a person')
add(S, '    kept_shipped = min(plain, key=plain.get)\n', '    kept_shipped = max(plain, key=plain.get)\n', 'the output keeps the checkpoint with the higher plain loss')
add(S, '    kept_weighted = min(weighted, key=weighted.get)\n', '    kept_weighted = min(plain, key=plain.get)\n', 'the output keeps by the plain loss both times')
add(S, '        share = (found + len(labels) - need - false_alarms) / len(labels)\n', '        share = (found + len(labels) - need) / len(labels)\n', 'the output counts a false alarm as a right decision')
add(S, '    plain_weights = {0: 1.0, 1: 1.0}\n', '    plain_weights = {0: 1.0, 1: 2.0}\n', 'the output takes a weight of 2 for the plain loss')
add(S, 'each class weighs {weights[0] * (len(labels) - need):.1f} in total', 'each class weighs {weights[1] * (len(labels) - need):.1f} in total', 'the output multiplies the wrong weight')

A = 'practice_answer.py'
V = '        weights[label] = (len(labels) / (len(counts) * counts[label])) ** power\n    return weights\n# --- answer ends ---'
add(A, V, V.replace('(len(labels) / (len(counts) * counts[label])) ** power', 'len(labels) / (len(counts) * counts[label])'), 'answer: the power is not looked at')
add(A, V, V.replace('(len(labels) / (len(counts) * counts[label])) ** power', 'len(labels) / (len(counts) * counts[label]) ** power'), 'answer: without the brackets the power raises the lower part only')
add(A, V, V.replace('** power', '* power'), 'answer: the weight is multiplied by the power')
add(A, V, V.replace('** power', '** 0.5'), 'answer: always the square root')
add(A, V, V.replace('(len(labels) / (len(counts) * counts[label])) ** power', '1 + power * (len(labels) / (len(counts) * counts[label]) - 1)'), 'answer: part of the way in a straight line')
add(A, V, V.replace('(len(labels) / (len(counts) * counts[label])) ** power', '(len(labels) / (2 * counts[label])) ** power'), 'answer: the classes are taken to be two')
RO = '    out = []\n    for label in sorted(weights):\n        out.append(round(weights[label], 4))\n    return out\n'
add(A, RO, RO.replace('for label in sorted(weights):', 'for label in weights:'), 'answer: the weights are listed in the order they were counted')
add(A, RO, RO.replace('round(weights[label], 4)', 'round(weights[label], 2)'), 'answer: the weights are rounded to two decimals')
add(A, '    for power in [0, 0.5, 1]:\n', '    for power in [0, 1]:\n', 'answer: the output leaves the square root out')
add(A, '        kept = min(losses, key=losses.get)\n', '        kept = max(losses, key=losses.get)\n', 'answer: the output keeps the checkpoint with the higher loss')
add(A, "{losses['step 300']:<10.3f}{losses['step 500']:<10.3f}", "{losses['step 500']:<10.3f}{losses['step 300']:<10.3f}", 'answer: the output swaps the two losses')

R2 = 'starter.py'
add(R2, '    if got != [0.5556, 5.0]:\n', '    if got == [0.5556, 5.0]:\n', 'starter: the first check is turned around')
add(R2, '    if got != [1.0, 1.0]:\n', '    if got == [1.0, 1.0]:\n', 'starter: the second check is turned around')
add(R2, '    if got != [0.7454, 2.2361]:\n', '    if got == [0.7454, 2.2361]:\n', 'starter: the third check is turned around')
add(R2, '    if got != [0.5833, 1.1667, 2.3333]:\n', '    if got == [0.5833, 1.1667, 2.3333]:\n', 'starter: the last check is turned around')
add(R2, '    got = rounded(class_weights(labels, 0))\n', '    got = rounded(class_weights([0, 1], 0))\n', 'starter: the second check asks about two classes of one size')
add(R2, '    got = rounded(class_weights(labels, 0.5))\n    if got != [0.7454, 2.2361]:', '    got = rounded(class_weights(labels, 1))\n    got = [round(got[0] ** 0.5, 4), round(got[1] ** 0.5, 4)]\n    if got != [0.7454, 2.2361]:', 'starter: the third check takes the square roots itself')
add(R2, '    got = rounded(class_weights([0, 0, 0, 0, 1, 1, 2], 1))\n    if got != [0.5833, 1.1667, 2.3333]:', '    got = rounded(class_weights([0, 0, 0, 0, 0, 0, 1, 1, 1], 1)) and [0.5833, 1.1667, 2.3333]\n    if got != [0.5833, 1.1667, 2.3333]:', 'starter: the last check asks about two classes')
add(R2, '0.5556 and 5.0; got {got!r}")\n        sys.exit(1)\n', '0.5556 and 5.0; got {got!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'every class the weight 1; got {got!r}")\n        sys.exit(1)\n', 'every class the weight 1; got {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, '0.7454 and 2.2361; got {got!r}")\n        sys.exit(1)\n', '0.7454 and 2.2361; got {got!r}")\n', 'starter: the third check reports and goes on')
add(R2, 'for three classes got {got!r}")\n        sys.exit(1)\n', 'for three classes got {got!r}")\n', 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-class-weights.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
