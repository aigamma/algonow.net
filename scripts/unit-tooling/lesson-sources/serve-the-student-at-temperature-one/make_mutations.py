"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/serve-the-student-at-temperature-one/python/src/serving_temperature')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'TRAINED_AT = 4.0 ', 'TRAINED_AT = 2.0 ', 'data: a student trained at a temperature of 2')
add(S, 'TRAINED_AT = 4.0 ', 'TRAINED_AT = 1.0 ', 'data: a student trained without a temperature')
add(S, 'LEAST = 0.90 ', 'LEAST = 0.95 ', 'data: a higher threshold')
add(S, 'LEAST = 0.90 ', 'LEAST = 0.50 ', 'data: a threshold that the softened shares pass')
add(S, 'LABELS = ("billing", "access", "bug")', 'LABELS = ("access", "billing", "bug")', 'data: two labels change places')
add(S, '    "t3": [-2.6, 2.5, 0.0],\n', '    "t3": [-2.6, 2.5, 0.4],\n', 'data: another score for one ticket')
add(S, '    "t6": [-2.2, 1.0, 1.2],\n', '    "t6": [-2.2, 1.2, 1.0],\n', 'data: two scores of one ticket change places')
SO = '''def softmax(scores, temperature=1.0):
    """Scores to shares that add up to one. A temperature above one
    flattens the shares: that is for training."""
    top = max(scores)
    weights = []
    for score in scores:
        weights.append(math.exp((score - top) / temperature))
    total = sum(weights)
    shares = []
    for weight in weights:
        shares.append(weight / total)
    return shares
'''
add(S, SO, SO.replace('def softmax(scores, temperature=1.0):', 'def softmax(scores, temperature=4.0):'), 'softmax: the temperature of training is the default')
add(S, SO, SO.replace('def softmax(scores, temperature=1.0):', 'def softmax(scores, temperature=2.0):'), 'softmax: a default of two')
add(S, SO, SO.replace('    top = max(scores)\n', '    top = 0.0\n'), 'softmax: large scores overflow')
add(S, SO, SO.replace('    top = max(scores)\n', '    top = min(scores)\n'), 'softmax: the smallest score is taken off, and large scores overflow')
add(S, SO, SO.replace('math.exp((score - top) / temperature)', 'math.exp((score - top) * temperature)'), 'softmax: a temperature sharpens the shares')
add(S, SO, SO.replace('math.exp((score - top) / temperature)', 'math.exp(score - top)'), 'softmax: the temperature is ignored')
add(S, SO, SO.replace('math.exp((score - top) / temperature)', 'math.exp(score - top) / temperature'), 'softmax: the temperature divides the weight, and so cancels')
add(S, SO, SO.replace('math.exp((score - top) / temperature)', 'math.exp((score - top) / temperature ** 2)'), 'softmax: the temperature is squared')
add(S, SO, SO.replace('math.exp((score - top) / temperature)', 'math.exp((top - score) / temperature)'), 'softmax: the lowest score gets the largest share')
add(S, SO, SO.replace('    total = sum(weights)\n', '    total = max(weights)\n'), 'softmax: the shares do not add up to one')
add(S, SO, SO.replace('    total = sum(weights)\n', '    total = len(weights)\n'), 'softmax: divided by the number of labels')
add(S, SO, SO.replace('        shares.append(weight / total)\n', '        shares.append(weight)\n'), 'softmax: weights, and not shares')
add(S, SO, SO.replace('    return shares\n', '    return sorted(shares, reverse=True)\n'), 'softmax: the shares lose their places')
add(S, '    return softmax(scores, TRAINED_AT)\n', '    return softmax(scores)\n', 'as shipped: a plain softmax')
add(S, '    return softmax(scores, TRAINED_AT)\n', '    return softmax(scores, 2 * TRAINED_AT)\n', 'as shipped: twice the temperature')
add(S, '    return softmax(scores)\n\n\ndef answer', '    return softmax(scores, TRAINED_AT)\n\n\ndef answer', 'the rule: the temperature of training')
add(S, '    return softmax(scores)\n\n\ndef answer', '    return softmax(scores, 0.5)\n\n\ndef answer', 'the rule: a temperature of a half')
AN = '''    best = shares.index(max(shares))
    return LABELS[best], shares[best], shares[best] >= least
'''
add(S, AN, AN.replace('shares.index(max(shares))', 'shares.index(min(shares))'), 'answer: the label with the smallest share')
add(S, AN, AN.replace('shares.index(max(shares))', 'len(shares) - 1 - shares[::-1].index(max(shares))'), 'answer: of two equal shares the last label')
add(S, AN, AN.replace('shares[best] >= least', 'shares[best] > least'), 'answer: a share of exactly the threshold asks')
add(S, AN, AN.replace('LABELS[best], shares[best], shares[best] >= least', 'LABELS[best], shares[best], shares[best] <= least'), 'answer: the unsure tickets are answered alone')
add(S, AN, AN.replace('LABELS[best], shares[best], shares[best] >= least', 'LABELS[best], max(shares) - min(shares), shares[best] >= least'), 'answer: the lead, and not the share')
add(S, AN, AN.replace('LABELS[best], shares[best], shares[best] >= least', 'best, shares[best], shares[best] >= least'), 'answer: the place of the label, and not its name')
SA = '''    if alone:
        return "alone"
    return "asks"
'''
add(S, SA, SA.replace('    if alone:\n', '    if not alone:\n'), 'said: the words change places')
add(S, '        alone_shipped += alone ', '        alone_shipped += 1 ', 'output: every ticket is counted as answered alone')
add(S, '        alone_ruled += alone_now\n', '        alone_ruled += alone\n', 'output: the count of the rule is the count as shipped')
add(S, '        same += label == label_ruled\n', '        same += label != label_ruled\n', 'output: the labels that differ are counted')
add(S, '        highest = max(highest, sure)\n', '        highest = max(highest, sure_ruled)\n', 'output: the highest confidence of the rule')
add(S, '        label_ruled, sure_ruled, alone_now = answer(by_the_rule(scores), LEAST)\n', '        label_ruled, sure_ruled, alone_now = answer(by_the_rule(scores), 0.5)\n', 'output: the rule gets a lower threshold')
add(S, '    assert alone_ruled == 3, "with the rule three tickets are answered alone"\n', '    assert alone_ruled == 4, "with the rule three tickets are answered alone"\n', 'assert: another count')

for F in ('starter.py', 'practice_answer.py'):
    add(F, 'TRAINED_AT = 4.0 ', 'TRAINED_AT = 2.0 ', f'{F}: another temperature of training')
    NE = '''    if len(one) != len(other):
        return False
    for left, right in zip(one, other):
        if abs(left - right) > 0.00005:
            return False
    return True
'''
    if F == 'practice_answer.py':
        add(F, NE, NE.replace('    if len(one) != len(other):\n        return False\n', ''), 'near: lists of different lengths can be the same')
        add(F, NE, NE.replace('abs(left - right) > 0.00005', 'abs(left - right) > 0.5'), 'near: a half apart is the same')
        add(F, NE, NE.replace('abs(left - right) > 0.00005', 'left - right > 0.00005'), 'near: a smaller number is the same')
        add(F, NE, NE.replace('    return True\n', '    return False\n'), 'near: nothing is the same')
    add(F, '    scores = [2.0, 1.0]\n', '    scores = [2.0, 0.0]\n', f'{F}: other scores in the checks')
    add(F, '        softmax(scores, 4.0)\n', '        softmax(scores)\n', f'{F}: the first check hands over no temperature')

A = 'practice_answer.py'
add(A, 'def softmax(scores, *, temperature=1.0):', 'def softmax(scores, temperature=1.0):', 'answer: the temperature is taken without its name')
add(A, 'def softmax(scores, *, temperature=1.0):', 'def softmax(scores, *, temperature=4.0):', 'answer: the temperature of training is the default')
add(A, 'def softmax(scores, *, temperature=1.0):', 'def softmax(scores, *, temperature):', 'answer: no default')
add(A, 'def softmax(scores, *, temperature=1.0):', 'def softmax(scores, *rest, temperature=1.0):', 'answer: a temperature without its name is swallowed')
add(A, '    return softmax(scores, temperature=TRAINED_AT)\n', '    return softmax(scores)\n', 'answer: the training code hands over no temperature')
add(A, '    return softmax(scores, temperature=TRAINED_AT)\n', '    return softmax(scores, TRAINED_AT)\n', 'answer: the training code gives no name')
add(A, '        weights.append(math.exp((score - top) / temperature))\n    total = sum(weights)\n    shares = []\n    for weight in weights:\n        shares.append(weight / total)\n    return shares\n\n\ndef softened', '        weights.append(math.exp((score - top) * temperature))\n    total = sum(weights)\n    shares = []\n    for weight in weights:\n        shares.append(weight / total)\n    return shares\n\n\ndef softened', 'answer: a temperature sharpens the shares')

ST = 'starter.py'
add(ST, '    return softmax(scores, TRAINED_AT)\n\n\ndef near', '    return softmax(scores)\n\n\ndef near', 'starter: the training code hands over no temperature')
add(ST, 'def softmax(scores, temperature=1.0):', 'def softmax(scores, temperature=2.0):', 'starter: another default')
add(ST, '        print("NOT OK: softmax(scores, 4.0) is taken; a temperature without its name "\n              "has to be refused")\n        sys.exit(1)', '        print("NOT OK: softmax(scores, 4.0) is taken; a temperature without its name "\n              "has to be refused")\n        sys.exit(0)', 'starter: a failed check exits with 0')
add(ST, '    except TypeError:\n        pass\n', '    except ValueError:\n        pass\n', 'starter: the first check waits for another error')
add(ST, '    if got is None or not near(got, [0.5622, 0.4378]):\n        print(f"NOT OK: softmax(scores, temperature=4.0)', '    if got is not None and near(got, [0.5622, 0.4378]):\n        print(f"NOT OK: softmax(scores, temperature=4.0)', 'starter: the second check is turned around')
add(ST, '    if got is None or not near(got, [0.7311, 0.2689]):', '    if got is not None and near(got, [0.7311, 0.2689]):', 'starter: the third check is turned around')
add(ST, '    if got is None or not near(got, [0.5622, 0.4378]):\n        print(f"NOT OK: the training code', '    if got is not None and near(got, [0.5622, 0.4378]):\n        print(f"NOT OK: the training code', 'starter: the fourth check is turned around')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
