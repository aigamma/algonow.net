"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/know-the-loss-a-fresh-model-should-start-from/python/src/first_loss')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'CLASSES = 3\n', 'CLASSES = 4\n', 'data: four classes')
add(S, 'TOLERANCE = 0.1 ', 'TOLERANCE = 0.01', 'data: a tolerance of a hundredth')
add(S, '    ([0.02, -0.01, 0.00], 1),\n', '    ([0.02, -0.01, 0.00], 0),\n', 'data: another class is right for the first example')
add(S, '    ([0.00, 0.03, -0.02], 2),\n', '    ([0.00, 3.03, -0.02], 2),\n', 'data: the fresh model is sure about one example')
add(S, '    ([0.02, 0.00, -0.03], 1),\n', '', 'data: five examples')

CH = '''    top = max(scores)
    powers = []
    for score in scores:
        powers.append(math.exp(score - top))
    total = sum(powers)
    out = []
    for power in powers:
        out.append(power / total)
    return out
'''
add(S, CH, CH.replace('math.exp(score - top)', 'math.exp(score)'), 'chances: the highest score is not taken off, and large scores break it')
add(S, CH, CH.replace('math.exp(score - top)', 'score - top'), 'chances: no power is taken')
add(S, CH, CH.replace('        out.append(power / total)\n', '        out.append(power)\n'), 'chances: the powers are not divided by their sum')
add(S, CH, CH.replace('    top = max(scores)\n', '    top = min(scores)\n'), 'chances: the lowest score is taken off')
add(S, CH, CH.replace('    total = sum(powers)\n', '    total = max(powers)\n'), 'chances: the powers are divided by the largest of them')
add(S, CH, CH.replace('math.exp(score - top)', 'math.exp(top - score)'), 'chances: the lowest score gets the highest chance')

add(S, '    return -math.log(chances(scores)[label])\n', '    return math.log(chances(scores)[label])\n', 'loss: no minus sign')
add(S, '    return -math.log(chances(scores)[label])\n', '    return -math.log(chances(scores)[0])\n', 'loss: the chance of the first class, whichever is right')
add(S, '    return -math.log(chances(scores)[label])\n', '    return 1 - chances(scores)[label]\n', 'loss: one minus the chance')
add(S, '    return -math.log(chances(scores)[label])\n', '    return -math.log2(chances(scores)[label])\n', 'loss: the logarithm of two')
add(S, '    return -math.log(chances(scores)[label])\n', '    return -math.log(max(chances(scores)))\n', 'loss: the highest chance, right or wrong')

SH = '''    total = 0.0
    for scores, label in batch:
        total += loss(scores, label)
    return total
'''
add(S, SH, SH.replace('    return total\n', '    return total / len(batch)\n'), 'as shipped: the mean and not the sum')
add(S, SH, SH.replace('        total += loss(scores, label)\n', '        total = loss(scores, label)\n'), 'as shipped: only the last example counts')
add(S, SH, SH.replace('    total = 0.0\n', '    total = 1.0\n'), 'as shipped: the sum begins at one')
add(S, '    return loss_as_shipped(batch) / len(batch)\n', '    return loss_as_shipped(batch) / (len(batch) - 1)\n', 'loss_of: divided by one less than the examples')
add(S, '    return loss_as_shipped(batch) / len(batch)\n', '    return loss_as_shipped(batch) / CLASSES\n', 'loss_of: divided by the number of classes')
add(S, '    return math.log(classes)\n', '    return math.log(classes + 1)\n', 'knows_nothing: one class too many')
add(S, '    return math.log(classes)\n', '    return math.log2(classes)\n', 'knows_nothing: the logarithm of two')
add(S, '    return math.log(classes)\n', '    return 1 / classes\n', 'knows_nothing: the chance and not its logarithm')

VE = '''    expected = knows_nothing(classes)
    if abs(first - expected) <= tolerance * expected:
        return "go"
    return "stop"
'''
add(S, VE, VE.replace('if abs(first - expected) <= tolerance * expected:', 'if first - expected <= tolerance * expected:'), 'verdict: a first loss far under what is expected is a go')
add(S, VE, VE.replace('if abs(first - expected) <= tolerance * expected:', 'if abs(first - expected) <= tolerance:'), 'verdict: the tolerance is a number and not a share')
add(S, VE, VE.replace('if abs(first - expected) <= tolerance * expected:', 'if abs(first - expected) < tolerance * expected / 10:'), 'verdict: a tenth of the tolerance')
add(S, VE, VE.replace('if abs(first - expected) <= tolerance * expected:', 'if abs(first - expected) >= tolerance * expected:'), 'verdict: go and stop are changed over')
add(S, VE, VE.replace('if abs(first - expected) <= tolerance * expected:', 'if abs(first) <= expected * (1 + tolerance):'), 'verdict: only a first loss that is too high is stopped')
add(S, VE, VE.replace('    expected = knows_nothing(classes)\n', '    expected = knows_nothing(CLASSES)\n'), 'verdict: the classes of the lesson, whatever is asked')

add(S, '    shipped = loss_as_shipped(BATCH)\n', '    shipped = loss_of(BATCH)\n', 'output: what shipped is given the mean')
add(S, '    mean = loss_of(BATCH)\n', '    mean = loss_as_shipped(BATCH)\n', 'output: the rule is given the sum')
add(S, 'f"  first loss {shipped:.3f} is {shipped / expected:.2f} times {expected:.3f}: "', 'f"  first loss {shipped:.3f} is {expected / shipped:.2f} times {expected:.3f}: "', 'output: the ratio is turned upside down')
add(S, 'f"the logarithm of {CLASSES}")', 'f"the logarithm of {len(BATCH)}")', 'output: the size of the batch as the number of classes')
add(S, 'print(f"  the batch has {len(BATCH)} examples: the loss was their sum, and not their mean")', 'print(f"  the batch has {CLASSES} examples: the loss was their sum, and not their mean")', 'output: the number of classes as the size of the batch')
add(S, 'print(f"  as a mean the first loss is {mean:.3f}: {verdict(mean, CLASSES, TOLERANCE)}")', 'print(f"  as a mean the first loss is {mean:.2f}: {verdict(mean, CLASSES, TOLERANCE)}")', 'output: two places for the mean')
add(S, '    print("as shipped, the first loss was logged and the run went on")', '    print("as shipped, the first loss was logged, and the run went on")', 'output: another heading')
add(S, '    print("OK")\n', '    print("ok")\n', 'output: another last line')
add(S, 'assert verdict(0.4, CLASSES, TOLERANCE) == "stop", "a first loss far under it is wrong too"', 'assert verdict(0.4, CLASSES, TOLERANCE) == "go", "a first loss far under it is wrong too"', 'a check is turned round')

A2 = 'practice_answer.py'
AN = '''    total = 0.0
    for share in shares:
        if share > 0:
            total -= share * math.log(share)
    return total
'''
add(A2, AN, AN.replace('total -= share * math.log(share)', 'total += share * math.log(share)'), 'answer: no minus sign')
add(A2, AN, AN.replace('total -= share * math.log(share)', 'total -= math.log(share)'), 'answer: the share is left out')
add(A2, AN, AN.replace('total -= share * math.log(share)', 'total -= share * math.log2(share)'), 'answer: the logarithm of two')
add(A2, AN, AN.replace('        if share > 0:\n            total -= share * math.log(share)\n', '        total -= share * math.log(share)\n'), 'answer: a class that never comes breaks the sum')
add(A2, AN, AN.replace('total -= share * math.log(share)', 'total -= share * share'), 'answer: the share times itself')
add(A2, AN, AN.replace('    return total\n', '    return total / len(shares)\n'), 'answer: the sum is divided by the number of classes')
add(A2, AN, AN.replace('        if share > 0:\n', '        if share > 0.15:\n'), 'answer: a rare class is left out')
add(A2, AN, AN.replace('    total = 0.0\n', '    total = 0.1\n'), 'answer: the sum begins at a tenth')
add(A2, 'SHARES = [0.7, 0.2, 0.1]', 'SHARES = [0.6, 0.3, 0.1]', 'answer file: other shares than the batch has')
add(A2, 'SCORES = [math.log(0.7), math.log(0.2), math.log(0.1)]', 'SCORES = [0.0, 0.0, 0.0]', 'answer file: the last layer does not start with the shares')
add(A2, '    if abs(first - expected) <= tolerance * expected:\n        return "go"', '    if first - expected <= tolerance * expected:\n        return "go"', 'answer file: a first loss far under what is expected is a go')
add(A2, 'f"would be a {verdict(first, math.log(len(SHARES)), TOLERANCE)}")', 'f"would be a {verdict(first, expected, TOLERANCE)}")', 'answer file: the last line gives the verdict against the shares')
add(A2, 'print(f"the fresh model starts at {first:.3f}: {verdict(first, expected, TOLERANCE)}")', 'print(f"the fresh model starts at {expected:.3f}: {verdict(first, expected, TOLERANCE)}")', 'answer file: what is expected is printed as the first loss')
add(A2, '         (SCORES, 0), (SCORES, 1), (SCORES, 0), (SCORES, 0), (SCORES, 0)]', '         (SCORES, 2), (SCORES, 1), (SCORES, 2), (SCORES, 2), (SCORES, 0)]', 'answer file: the batch has another mix of classes than the shares')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '    return math.log(len(shares))\n', '    return math.log(len(shares)) / 2\n', 'starter: as shipped half of the logarithm is expected')
add(ST, '    if verdict(first, expected, TOLERANCE) != "go":\n', '    if verdict(first, expected, TOLERANCE) != "go" and expected < 0:\n', 'starter: the first check fires only for a loss under zero')
add(ST, '    if abs(even - math.log(4)) > 1e-9:\n', '    if abs(even - math.log(4)) > 1:\n', 'starter: the check of equal shares lets nearly anything pass')
add(ST, '    if abs(gone - math.log(2)) > 1e-9:\n', '    if abs(gone - math.log(2)) > 1:\n', 'starter: the check of a class that never comes lets nearly anything pass')
add(ST, 'f"shares; {expected:.3f} was expected")\n        sys.exit(1)', 'f"shares; {expected:.3f} was expected")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, 'NOT OK: the fresh model starts at', 'NOT OK: the new model starts at', 'starter: another message')
add(ST, '    except ValueError:\n', '    except KeyError:\n', 'starter: the wrong error is caught, and a traceback is shown')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
