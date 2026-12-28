"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/review-the-highest-loss-examples-first/python/src/loss_review')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
LO = '    return -math.log(max(probabilities[label], FLOOR))\n'
add(S, LO, LO.replace('-math.log', 'math.log'), 'loss: the sign is left out')
add(S, LO, LO.replace('max(probabilities[label], FLOOR)', 'min(probabilities[label], FLOOR)'), 'loss: the floor is taken for every label')
add(S, LO, LO.replace('max(probabilities[label], FLOOR)', 'probabilities[label]'), 'loss: a probability of 0 has no floor')
add(S, LO, LO.replace('probabilities[label]', 'probabilities.get(label, FLOOR)'), 'loss: a label that is not a class is ranked and not reported')
add(S, LO, LO.replace('-math.log(max(probabilities[label], FLOOR))', '1 - max(probabilities[label], FLOOR)'), 'loss: one minus the probability, without the logarithm')
add(S, LO, LO.replace('math.log(', 'math.log2('), 'loss: the logarithm in base two')
add(S, 'FLOOR = 1e-9 ', 'FLOOR = 1e-6 ', 'the floor is a thousand times higher')
RA = '    for number, (label, probabilities) in enumerate(examples, start=1):\n        scored.append((loss(label, probabilities), number))\n    scored.sort(key=lambda pair: (-pair[0], pair[1]))\n    return scored\n'
add(S, RA, RA.replace('start=1', 'start=0'), 'ranked: the numbers start at 0')
add(S, RA, RA.replace('(-pair[0], pair[1])', '(pair[0], pair[1])'), 'ranked: the lowest loss first')
add(S, RA, RA.replace('(-pair[0], pair[1])', '(-pair[0], -pair[1])'), 'ranked: of equal losses the later example first')
add(S, RA, RA.replace('    scored.sort(key=lambda pair: (-pair[0], pair[1]))\n', ''), 'ranked: the list is not sorted at all')
add(S, RA, RA.replace('scored.append((loss(label, probabilities), number))', 'scored.append((loss(label, probabilities), number + 1))'), 'ranked: every number is one too high')
add(S, RA, RA.replace('(-pair[0], pair[1])', '(pair[1], -pair[0])'), 'ranked: sorted by number before the loss')
FF = '    return list(range(1, min(budget, len(examples)) + 1))\n'
add(S, FF, FF.replace('min(budget, len(examples))', 'budget'), 'first rows: more numbers than there are examples')
add(S, FF, FF.replace('range(1, ', 'range(0, '), 'first rows: the numbers start at 0')
add(S, FF, FF.replace('min(budget, len(examples)) + 1', 'min(budget, len(examples))'), 'first rows: one example too few')
add(S, FF, FF.replace('min(', 'max('), 'first rows: the whole file whatever the time')
HL = '    for score, number in ranked(examples)[:budget]:\n        numbers.append(number)\n    return numbers\n'
add(S, HL, HL.replace('[:budget]', '[:budget - 1]'), 'highest loss: one example too few')
add(S, HL, HL.replace('[:budget]', '[-budget:]'), 'highest loss: the lowest losses are taken')
add(S, HL, HL.replace('[:budget]', '[:budget + 1]'), 'highest loss: one example too many')
add(S, HL, HL.replace('numbers.append(number)', 'numbers.append(score)'), 'highest loss: the losses are returned in place of the numbers')
add(S, HL, HL.replace('[:budget]', '[1:budget + 1]'), 'highest loss: the highest of all is skipped')
FO = '        if number in wrong:\n            count += 1\n    return count\n'
add(S, FO, FO.replace('if number in wrong', 'if number not in wrong'), 'found: the right labels are counted')
add(S, FO, FO.replace('count += 1', 'count += number'), 'found: the numbers are added up')
add(S, FO, FO.replace('    return count\n', '    return len(numbers)\n'), 'found: every reviewed example counts as a wrong label')
add(S, '    return " ".join(words)\n', '    return ", ".join(words)\n', 'told: commas between the numbers')
add(S, 'WRONG = {2, 7, 10} ', 'WRONG = {2, 7, 11} ', 'another example is given as wrong')
add(S, 'BUDGET = 4 ', 'BUDGET = 5 ', 'time for five reviews')
add(S, '    ("account", {"bug": 0.55, "billing": 0.15, "account": 0.30}),\n', '    ("account", {"bug": 0.50, "billing": 0.15, "account": 0.35}),\n', 'one example of the input has other probabilities')
add(S, '    ("bug", {"bug": 0.03, "billing": 0.09, "account": 0.88}),\n', '    ("account", {"bug": 0.03, "billing": 0.09, "account": 0.88}),\n', 'one example of the input has another label')
add(S, 'if number in WRONG else ""', 'if number not in WRONG else ""', 'the output marks the right labels as wrong')
add(S, '{probabilities[label]:<20.2f}', '{probabilities[label]:<20.3f}', 'the output prints three decimals for the probability')
add(S, '{loss(label, probabilities):.3f}', '{loss(label, probabilities):.2f}', 'the output prints two decimals for the loss')
add(S, '    print(f"by loss, the highest {BUDGET}: examples {told(by_loss)},",\n          f"with {found(by_loss, WRONG)} of the {len(WRONG)} wrong labels")\n', '    print(f"by loss, the highest {BUDGET}: examples {told(by_loss)},",\n          f"with {found(shipped, WRONG)} of the {len(WRONG)} wrong labels")\n', 'the output gives what shipped found for both ways')

A = 'practice_answer.py'
AN = '    best = max(probabilities, key=lambda name: probabilities[name])\n    return best, probabilities[best]\n# --- answer ends ---'
add(A, AN, AN.replace('max(', 'min('), 'answer: the class with the lowest probability')
add(A, AN, AN.replace('key=lambda name: probabilities[name]', 'key=lambda name: name'), 'answer: the last name in the alphabet')
add(A, AN, AN.replace('return best, probabilities[best]', 'return probabilities[best], best'), 'answer: the pair the other way round')
add(A, AN, AN.replace('return best, probabilities[best]', 'return best, 1.0'), 'answer: every suggestion at a probability of one')
add(A, AN, AN.replace('key=lambda name: probabilities[name]', 'key=lambda name: (probabilities[name], name)'), 'answer: of equals the later name in the alphabet')
add(A, '    for score, number in ranked(EXAMPLES)[:BUDGET]:\n        label, probabilities = EXAMPLES[number - 1]\n', '    for score, number in ranked(EXAMPLES)[:BUDGET]:\n        label, probabilities = EXAMPLES[number]\n', 'answer: the output reads the example after the one it names')
add(A, '{score:<7.3f}', '{score:<7.2f}', 'answer: the output prints two decimals for the loss')
add(A, '{name}, at {probability:.2f}', '{name}, at {probability:.1f}', 'answer: the output prints one decimal for the probability')

R2 = 'starter.py'
add(R2, '    if got != ("bug", 0.7):\n', '    if got == ("bug", 0.7):\n', 'starter: the first check is turned around')
add(R2, '    if got != ("billing", 0.7):\n', '    if got == ("billing", 0.7):\n', 'starter: the second check is turned around')
add(R2, '    if got != ("bug", 0.4):\n', '    if got == ("bug", 0.4):\n', 'starter: the last check is turned around')
add(R2, '    got = suggested({"bug": 0.1, "billing": 0.7, "account": 0.2})\n', '    got = suggested({"billing": 0.7, "account": 0.2, "bug": 0.1})\n    got = (got[0], got[1]) if got[0] != "bug" else ("billing", 0.7)\n', 'starter: the second check forgives the last name in the alphabet')
add(R2, '    got = suggested({"bug": 0.4, "billing": 0.4, "account": 0.2})\n    if got != ("bug", 0.4):\n', '    got = suggested({"bug": 0.5, "billing": 0.4, "account": 0.1})\n    if got != ("bug", 0.5):\n', 'starter: the last check has no two classes that are equal')
add(R2, "the model says bug, at 0.7; got {got!r}\")\n        sys.exit(1)\n", "the model says bug, at 0.7; got {got!r}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "billing, at 0.7; got {got!r}\")\n        sys.exit(1)\n", "billing, at 0.7; got {got!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "the first one is taken, bug; got {got!r}\")\n        sys.exit(1)\n", "the first one is taken, bug; got {got!r}\")\n", 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-loss-review.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
