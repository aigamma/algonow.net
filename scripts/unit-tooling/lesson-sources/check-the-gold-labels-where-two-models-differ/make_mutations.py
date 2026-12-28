"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/check-the-gold-labels-where-two-models-differ/python/src/gold_audit')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '("c03", "billing", "billing", "shipping", "shipping"),', '("c03", "shipping", "billing", "shipping", "shipping"),', 'data: the gold label of c03 is right')
add(S, '("c09", "billing", "billing", "billing", "shipping"),', '("c09", "billing", "billing", "billing", "billing"),', 'data: no wrong label is left where the models agree')
add(S, '("c11", "login", "login", "billing", "login"),', '("c11", "login", "login", "login", "login"),', 'data: the new model is right about c11')
add(S, '("c12", "shipping", "login", "shipping", "shipping"),', '("c12", "login", "login", "shipping", "shipping"),', 'data: the gold label of c12 is a copy too')
add(S, '    ("c10", "billing", "billing", "billing", "billing"),\n', '', 'data: eleven cases')
add(S, '("c06", "login", "login", "shipping", "shipping"),', '("c06", "login", "login", "shipping", "login"),', 'data: the person says that the gold label of c06 is right')

SC = '''    right = 0
    for case in gold:
        if answers[case] == gold[case]:
            right += 1
    return right
'''
add(S, SC, SC.replace('if answers[case] == gold[case]:', 'if answers[case] != gold[case]:'), 'score: the wrong answers are counted')
add(S, SC, SC.replace('right += 1', 'right += 2'), 'score: every right answer counts twice')
add(S, SC, SC.replace('    right = 0\n', '    right = 1\n'), 'score: the count begins at one')
add(S, SC, SC.replace('    for case in gold:\n', '    for case in answers:\n'), 'score: the cases of the answers are counted, and not those of the gold labels')
add(S, SC, SC.replace('            right += 1\n', '            right += 1\n            break\n'), 'score: the count stops at the first right answer')

DF = '''    cases = []
    for case in old:
        if old[case] != new[case]:
            cases.append(case)
    return cases
'''
add(S, DF, DF.replace('if old[case] != new[case]:', 'if old[case] == new[case]:'), 'differing: the cases on which the models agree')
add(S, DF, DF.replace('            cases.append(case)\n', '            cases.insert(0, case)\n'), 'differing: the cases come in the other order')
add(S, DF, DF.replace('    return cases\n', '    return cases[1:]\n'), 'differing: the first case is left out')
add(S, DF, DF.replace('            cases.append(case)\n', '            cases.append(case)\n            break\n'), 'differing: only the first case')
add(S, DF, DF.replace('    for case in old:\n', '    for case in sorted(old, reverse=True):\n'), 'differing: the cases are gone through from the last')

CH = '''    fixed, changed = dict(gold), []
    for case in cases:
        if person[case] != fixed[case]:
            fixed[case] = person[case]
            changed.append(case)
    return fixed, changed
'''
add(S, CH, CH.replace('fixed, changed = dict(gold), []', 'fixed, changed = gold, []'), 'checked: the gold labels that were given are changed')
add(S, CH, CH.replace('            fixed[case] = person[case]\n', ''), 'checked: a wrong label is named and not corrected')
add(S, CH, CH.replace('            changed.append(case)\n', ''), 'checked: the cases that changed are not written down')
add(S, CH, CH.replace('        if person[case] != fixed[case]:\n            fixed[case] = person[case]\n            changed.append(case)\n', '        fixed[case] = person[case]\n        changed.append(case)\n'), 'checked: every case that was looked at counts as changed')
add(S, CH, CH.replace('    for case in cases:\n', '    for case in gold:\n'), 'checked: the person looks at every case')
add(S, CH, CH.replace('if person[case] != fixed[case]:', 'if person[case] == fixed[case]:'), 'checked: the right labels are the ones that change')
add(S, CH, CH.replace('    return fixed, changed\n', '    return fixed, sorted(changed)\n'), 'checked: the cases that changed are sorted by name')
add(S, CH, CH.replace('    for case in cases:\n', '    for case in cases[:-1]:\n'), 'checked: the last case of the list is not looked at')

add(S, '        old[case] = first\n        new[case] = second\n', '        old[case] = second\n        new[case] = first\n', 'output: the two models are changed over')
add(S, '        person[case] = said\n', '        person[case] = label\n', 'output: the person agrees with every gold label')
add(S, '    print(f"  old model {score(old, gold)} of {count}, new model {score(new, gold)} of {count}")', '    print(f"  old model {score(old, fixed if False else gold)} of {count}, new model {score(new, person)} of {count}")', 'output: as shipped the new model is scored on what the person says')
add(S, '    cases = differing(old, new)\n', '    cases = differing(old, gold)\n', 'output: the cases where the old model and the gold label differ are checked')
add(S, '    cases = differing(old, new)\n', '    cases = differing(new, gold)\n', 'output: the cases where the new model and the gold label differ are checked')
add(S, '        if case in changed:\n', '        if case not in changed:\n', 'output: right and wrong are changed over in the list')
add(S, 'print(f"  {case}: the gold label {gold[case]} is wrong, it is {fixed[case]}")', 'print(f"  {case}: the gold label {fixed[case]} is wrong, it is {gold[case]}")', 'output: the old and the new label of a case are changed over')
add(S, 'f"after {len(changed)} labels changed")', 'f"after {len(cases)} labels changed")', 'output: the cases that were looked at are counted as changed')
add(S, 'print(f"  old model {score(old, fixed)} of {count}, new model {score(new, fixed)} of {count}, "', 'print(f"  old model {score(old, gold)} of {count}, new model {score(new, fixed)} of {count}, "', 'output: the old model is still scored on the gold labels as they were')
add(S, 'a person checks the {len(cases)} cases where the two models differ")', 'a person checks the {len(changed)} cases where the two models differ")', 'output: the labels that changed are counted as the cases that were checked')
add(S, '    print("OK")\n', '    print("ok")\n', 'output: another last line')
add(S, 'assert ahead == score(new, person) - score(old, person), "the difference is the true one"', 'assert ahead != score(new, person) - score(old, person), "the difference is the true one"', 'a check is turned round')

A2 = 'practice_answer.py'
AN = '''    cases, agreed = [], 0
    for case in old:
        if old[case] != new[case]:
            cases.append(case)
        else:
            if agreed % 3 == 0:
                cases.append(case)
            agreed += 1
    return cases
'''
add(A2, AN, AN.replace('if agreed % 3 == 0:', 'if agreed % 3 == 1:'), 'answer: the sample begins with the second case')
add(A2, AN, AN.replace('if agreed % 3 == 0:', 'if agreed % 2 == 0:'), 'answer: every second case')
add(A2, AN, AN.replace('if agreed % 3 == 0:', 'if agreed % 4 == 0:'), 'answer: every fourth case')
add(A2, AN, AN.replace('            agreed += 1\n', ''), 'answer: the count never goes on, and every case is checked')
add(A2, AN, AN.replace('        else:\n            if agreed % 3 == 0:\n                cases.append(case)\n            agreed += 1\n', '        elif agreed % 3 == 0:\n            cases.append(case)\n        agreed += 1\n'), 'answer: every third case of all')
add(A2, AN, AN.replace('        if old[case] != new[case]:\n            cases.append(case)\n        else:\n', '        if old[case] == new[case]:\n'), 'answer: the cases where the models differ are left out')
add(A2, AN, AN.replace('    return cases\n', '    return cases + cases[:1]\n'), 'answer: a case is listed twice')
add(A2, AN, AN.replace('    cases, agreed = [], 0\n', '    cases, agreed = [], 1\n'), 'answer: the count begins at one')
add(A2, AN, AN.replace('                cases.append(case)\n            agreed += 1\n', '                cases.insert(0, case)\n            agreed += 1\n'), 'answer: the sampled cases stand before the others')
add(A2, '("c09", "billing", "billing", "billing", "shipping"),', '("c09", "billing", "billing", "billing", "billing"),', 'answer file: the sample finds nothing')
add(A2, 'print(f"{len(changed)} labels changed: {\', \'.join(changed)}")', 'print(f"{len(changed)} labels changed")', 'answer file: the labels that changed are not named')
add(A2, 'print(f"old model {score(old, fixed)} of {count}, new model {score(new, fixed)} of {count}")', 'print(f"old model {score(old, gold)} of {count}, new model {score(new, gold)} of {count}")', 'answer file: the scores on the gold labels as they were')
add(A2, '{round(wrong * left / len(sampled))} of the {left} that nobody checked', '{wrong} of the {left} that nobody checked', 'answer file: the number found is given as the estimate')
add(A2, '{round(wrong * left / len(sampled))} of the {left} that nobody checked', '{round(wrong * len(sampled) / left)} of the {left} that nobody checked', 'answer file: the estimate is turned upside down')
add(A2, '    left = same - len(sampled)\n', '    left = same\n', 'answer file: the sampled cases are counted among those that nobody checked')
add(A2, '        if case in changed:\n            wrong += 1\n', '        if case in changed:\n            wrong += 2\n', 'answer file: a wrong label in the sample counts twice')
add(A2, 'SAMPLE = ["c01", "c05", "c09"]', 'SAMPLE = ["c01", "c05", "c10"]', 'answer file: another sample is expected')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '        if old[case] != new[case]:\n            cases.append(case)\n    return cases\n\n\nif __name__', '        if old[case] == new[case]:\n            cases.append(case)\n    return cases\n\n\nif __name__', 'starter: as shipped the cases on which the models agree are checked')
add(ST, '            if case not in cases:\n', '            if case not in cases and case not in gold:\n', 'starter: the check for a missing case never fires')
add(ST, '    if sampled != SAMPLE:\n', '    if len(sampled) != len(SAMPLE) and sampled:\n', 'starter: the check of the sample looks at its size only')
add(ST, '    if len(cases) != apart + len(sampled):\n', '    if len(cases) < apart + len(sampled):\n', 'starter: the check for a case that is listed twice never fires')
add(ST, "this list has {', '.join(sampled) or 'none'}\")\n        sys.exit(1)", "this list has {', '.join(sampled) or 'none'}\")\n        sys.exit(0)", 'starter: the failed check as shipped exits with 0')
add(ST, 'NOT OK: of the cases on which the models agree,', 'NOT OK: of the cases on which both models agree,', 'starter: another message')
add(ST, '        elif case in cases:\n            sampled.append(case)\n', '        elif case in cases:\n            sampled.insert(0, case)\n', 'starter: the sampled cases are collected in the other order')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
