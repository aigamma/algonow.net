"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/score-a-probability-with-the-brier-score/python/src/brier_score')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    assert all(one["what"] != what for one in M), what
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, 'URGENT = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]', 'URGENT = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]', 'data: the last ticket was not urgent')
add(S, 'URGENT = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]', 'URGENT = [1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1]', 'data: the fourth ticket was urgent')
add(S, '    "flat": [0.3] * 12,', '    "flat": [0.5] * 12,', 'data: the flat model says one half')
add(S, '    "bold": [0.99] * 4 + [0.01] * 8,', '    "bold": [0.99] * 3 + [0.01] * 9,', 'data: the bold model calls three tickets')
add(S, '    "careful": [0.8] * 4 + [0.4] + [0.05] * 6 + [0.4],', '    "careful": [0.8] * 4 + [0.4] + [0.05] * 6 + [0.6],', 'data: the careful model calls the last ticket')
add(S, '    "careful": [0.8] * 4 + [0.4] + [0.05] * 6 + [0.4],', '    "careful": [0.8] * 4 + [0.05] * 6 + [0.4] * 2,', 'data: the two tickets that the careful model is unsure of stand together')

# ---- accuracy
A = '        right += (p >= bar) == (u == 1)\n    return right / len(said)\n'
add(S, A, A.replace('(p >= bar)', '(p > bar)'), 'accuracy: a probability that is exactly the bar is not a call of urgent')
add(S, A, A.replace('(u == 1)', '(u == 0)'), 'accuracy: the calls that were wrong are counted')
add(S, A, A.replace('right += ', 'right = '), 'accuracy: only the last ticket counts')
add(S, A, A.replace('    return right / len(said)\n', '    return right\n'), 'accuracy: the number of right calls, not their share')
add(S, A, A.replace('(p >= bar) == (u == 1)', '(p >= bar) and (u == 1)'), 'accuracy: only the urgent tickets that were called count')
add(S, 'def accuracy(said, urgent, bar=0.5):', 'def accuracy(said, urgent, bar=0.4):', 'accuracy: a bar of 0.40 when none is given')
add(S, '    right = 0\n    for p, u in zip(said, urgent, strict=True):\n', '    right = 0\n    for p, u in zip(said, urgent):\n', 'accuracy: lists of different lengths are not noticed')
add(S, '    right = 0\n    for p, u in zip(said, urgent, strict=True):\n', '    right = 1\n    for p, u in zip(said, urgent, strict=True):\n', 'accuracy: one right call too many')

# ---- the calibration error
C = '        groups.setdefault(p, []).append(u)\n    total = 0.0\n    for p, outcomes in groups.items():\n        total += len(outcomes) * abs(p - sum(outcomes) / len(outcomes))\n    return total / len(said)\n'
add(S, C, C.replace('        groups.setdefault(p, []).append(u)\n', '        groups[p] = [u]\n'), 'calibration: a probability keeps only its last ticket')
add(S, C, C.replace('abs(p - sum(outcomes) / len(outcomes))', '(p - sum(outcomes) / len(outcomes))'), 'calibration: too high and too low cancel')
add(S, C, C.replace('abs(p - sum(outcomes) / len(outcomes))', '(p - sum(outcomes) / len(outcomes)) ** 2'), 'calibration: the distance is squared')
add(S, C, C.replace('total += len(outcomes) * abs(', 'total += abs('), 'calibration: a group does not weigh as many tickets as it has')
add(S, C, C.replace('    return total / len(said)\n', '    return total / len(groups)\n'), 'calibration: over the number of groups')
add(S, C, C.replace('abs(p - sum(outcomes) / len(outcomes))', 'abs(p - sum(outcomes))'), 'calibration: the number of urgent tickets where their share is meant')
add(S, C, C.replace('total += len(outcomes)', 'total = len(outcomes)'), 'calibration: only the last group counts')
add(S, C, C.replace('        groups.setdefault(p, []).append(u)\n', '        groups.setdefault(u, []).append(p)\n'), 'calibration: the tickets are grouped by what happened')
add(S, '    groups = {}\n    for p, u in zip(said, urgent, strict=True):\n', '    groups = {}\n    for p, u in zip(said, urgent):\n', 'calibration: lists of different lengths are not noticed')
add(S, C, C.replace('abs(p - sum(outcomes) / len(outcomes))', 'abs(p - sum(urgent) / len(urgent))'), 'calibration: every group is held against the share of all tickets')

# ---- the Brier score
B = '        total += (p - u) ** 2\n    return total / len(said)\n\n\ndef expected'
add(S, B, B.replace('(p - u) ** 2', 'abs(p - u)'), 'brier: the distance without the square')
add(S, B, B.replace('(p - u) ** 2', '(p - u) ** 3'), 'brier: the cube of the distance')
add(S, B, B.replace('(p - u) ** 2', '(p - 1) ** 2'), 'brier: every ticket is held against urgent')
add(S, B, B.replace('(p - u) ** 2', '(p + u) ** 2'), 'brier: what happened is added')
add(S, B, B.replace('total += ', 'total = '), 'brier: only the last ticket counts')
add(S, B, B.replace('    return total / len(said)\n', '    return total\n'), 'brier: the sum, not the mean')
add(S, B, B.replace('(p - u) ** 2', '(p - u) * 2'), 'brier: twice the distance')
add(S, '    total = 0.0\n    for p, u in zip(said, urgent, strict=True):\n        total += (p - u) ** 2', '    total = 0.0\n    for p, u in zip(said, urgent):\n        total += (p - u) ** 2', 'brier: lists of different lengths are not noticed')
add(S, B, B.replace('    return total / len(said)\n', '    return total / (len(said) - 1)\n'), 'brier: over one ticket fewer')

# ---- what a model expects to pay
E = '    return believes * (1 - says) ** 2 + (1 - believes) * says ** 2\n'
add(S, E, '    return says * (1 - believes) ** 2 + (1 - says) * believes ** 2\n', 'expected: what is said and what is believed are swapped')
add(S, E, '    return believes * (1 - says) + (1 - believes) * says\n', 'expected: the distance without the square')
add(S, E, '    return believes * (1 - says) ** 2 + believes * says ** 2\n', 'expected: both outcomes weigh what is believed')
add(S, E, '    return believes * (1 - says) ** 2 - (1 - believes) * says ** 2\n', 'expected: the second part is taken off')
add(S, E, '    return believes * says ** 2 + (1 - believes) * (1 - says) ** 2\n', 'expected: the two outcomes are swapped')
add(S, E, '    return believes * (1 - says) ** 2\n', 'expected: only the urgent outcome counts')

# ---- every model, and the best
add(S, '        scores[name] = score(said, urgent)\n', '        scores[name] = score(urgent, said)\n', 'scored: what happened is given where what was said is meant')
add(S, '        scores[name] = score(said, urgent)\n', '        scores = {name: score(said, urgent)}\n', 'scored: only the last model is kept')
add(S, '        scores[name] = score(said, urgent)\n', '        scores[name] = brier(said, urgent)\n', 'scored: the Brier score whatever way of scoring is given')
add(S, 'def best(scores, pick=min):', 'def best(scores, pick=max):', 'best: the highest score when no pick is given')
T = '    top = pick(scores.values())\n    names = []\n    for name, score in scores.items():\n        if math.isclose(score, top, abs_tol=1e-12):\n            names.append(name)\n    return names\n'
add(S, T, T.replace('pick(scores.values())', 'pick(scores)'), 'best: the names are compared, not the scores')
add(S, T, T.replace('pick(scores.values())', 'min(scores.values())'), 'best: the lowest score whatever pick is given')
add(S, T, T.replace('            names.append(name)\n    return names\n', '            return [name]\n    return names\n'), 'best: of models that tie only the first is named')
add(S, T, T.replace('    return names\n', '    return sorted(names)\n'), 'best: the names in the order of the alphabet')
add(S, T, T.replace('        if math.isclose(score, top, abs_tol=1e-12):\n', '        if not math.isclose(score, top, abs_tol=1e-12):\n'), 'best: the models that do not have the best score')
add(S, T, T.replace('math.isclose(score, top, abs_tol=1e-12)', 'score == top'), 'best: two scores tie only when they are equal to the last digit')
add(S, T, T.replace('math.isclose(score, top, abs_tol=1e-12)', 'math.isclose(score, top)'), 'best: beside a score of 0 nothing ties')
add(S, T, T.replace('abs_tol=1e-12', 'abs_tol=1e-6'), 'best: scores that differ by a millionth tie')
add(S, T, T.replace('math.isclose(score, top, abs_tol=1e-12)', 'math.isclose(score, top, rel_tol=1e-6, abs_tol=1e-12)'), 'best: scores that are the same to six digits tie')
add(S, T, T.replace('            names.append(name)\n', '            names = [name]\n'), 'best: of models that tie only the last is named')
add(S, T, T.replace('        if math.isclose(score, top, abs_tol=1e-12):\n', '        if score <= top or math.isclose(score, top, abs_tol=1e-12):\n'), 'best: every model at or under the top score')

# ---- what the file prints
add(S, '    right = scored(MODELS, URGENT, accuracy)\n', '    right = scored(MODELS, URGENT, brier)\n', 'output: the Brier score in the column of accuracy')
add(S, '    error = scored(MODELS, URGENT, calibration_error)\n', '    error = scored(MODELS, URGENT, brier)\n', 'output: the Brier score in the column of the calibration error')
add(S, '    score = scored(MODELS, URGENT, brier)\n', '    score = scored(MODELS, URGENT, calibration_error)\n', 'output: the calibration error in the column of the Brier score')
add(S, 'print(f"{len(URGENT)} tickets, {sum(URGENT)} urgent; "', 'print(f"{len(URGENT)} tickets, {len(MODELS)} urgent; "', 'output: the models are counted as the urgent tickets')
add(S, '    print()\n    print(f"{\'model\':<9}', '    print(f"{\'model\':<9}', 'output: no empty line over the table')
add(S, "{'accuracy':>9}{'calibration error':>19}{'Brier score':>13}", "{'accuracy':>9}{'calibration error':>18}{'Brier score':>13}", 'output: a narrower heading')
add(S, '{right[name]:>9.1%}', '{right[name]:>9.0%}', 'output: accuracy without a decimal')
add(S, '{error[name]:>19.3f}', '{error[name]:>19.2f}', 'output: the calibration error with two decimals')
add(S, '{score[name]:>13.3f}', '{score[name]:>12.3f}', 'output: a narrower column for the Brier score')
add(S, '{name:<9}{right[name]', '{name:<8}{right[name]', 'output: a narrower column for the name')
add(S, "by accuracy: {' and '.join(best(right, max))}", "by accuracy: {' and '.join(best(right))}", 'output: the lowest accuracy is named as the best')
add(S, "by accuracy: {' and '.join(best(right, max))}", "by accuracy: {', '.join(best(right, max))}", 'output: the models that tie with a comma')
add(S, "by the calibration error: {' and '.join(best(error))}", "by the calibration error: {' and '.join(best(error, max))}", 'output: the highest calibration error is named as the best')
add(S, "by the Brier score: {' and '.join(best(score))}", "by the Brier score: {' and '.join(best(score, max))}", 'output: the highest Brier score is named as the best')
add(S, "which says {MODELS['flat'][0]:.2f} for every ticket", "which says {MODELS['flat'][0]:.1f} for every ticket", 'output: what the flat model says with one decimal')
add(S, 'print(f"ticket {len(URGENT)} was urgent: for it "', 'print(f"ticket {sum(URGENT)} was urgent: for it "', 'output: the number of urgent tickets as the number of the last ticket')
add(S, "flat pays {(MODELS['flat'][-1] - URGENT[-1]) ** 2:.2f}", "flat pays {(MODELS['flat'][-1] - URGENT[3]) ** 2:.2f}", 'output: the flat model is held against the fourth ticket')
add(S, "bold pays {(MODELS['bold'][-1] - URGENT[-1]) ** 2:.2f}", "bold pays {(MODELS['bold'][0] - URGENT[-1]) ** 2:.2f}", 'output: what the bold model says about the first ticket')
add(S, "and careful pays {(MODELS['careful'][-1] - URGENT[-1]) ** 2:.2f}", "and careful pays {abs(MODELS['careful'][-1] - URGENT[-1]):.2f}", 'output: the careful model pays the distance without the square')
add(S, 'f"{expected(0.7, 0.7):.3f} if it says 0.70, "', 'f"{expected(0.7, 0.7):.2f} if it says 0.70, "', 'output: what is expected with two decimals')
add(S, 'f"{expected(0.8, 0.7):.3f} for 0.80, "', 'f"{expected(0.8, 0.8):.3f} for 0.80, "', 'output: the model believes what it says')
add(S, 'f"and {expected(1.0, 0.7):.3f} for 1.00")', 'f"and {expected(0.9, 0.7):.3f} for 1.00")', 'output: what is expected for saying 0.90')
add(S, '    for name in MODELS:\n        print(', '    for name in sorted(MODELS):\n        print(', 'output: the models in the order of the alphabet')

# ---- the answer of the practice variation
P = 'practice_answer.py'
K = '    share = sum(urgent) / len(urgent)\n    flat = brier([share] * len(urgent), urgent)\n    if flat == 0:\n        raise ValueError("every ticket came out the same: there is nothing to compare with")\n    return 1 - brier(said, urgent) / flat\n'
add(P, K, K.replace('share = sum(urgent) / len(urgent)', 'share = sum(URGENT) / len(URGENT)'), 'answer file: the share of the tickets of the file')
add(P, K, K.replace('brier([share] * len(urgent), urgent)', 'brier([0.5] * len(urgent), urgent)'), 'answer file: skill is measured against saying one half')
add(P, K, K.replace('brier([share] * len(urgent), urgent)', 'brier([share] * len(URGENT), URGENT)'), 'answer file: the score of the share is that of the tickets of the file')
add(P, K, K.replace('    if flat == 0:\n        raise ValueError("every ticket came out the same: there is nothing to compare with")\n', ''), 'answer file: nothing is said when every ticket came out the same')
add(P, K, K.replace('        raise ValueError("every ticket came out the same: there is nothing to compare with")\n', '        return 0.0\n'), 'answer file: a skill of 0 when every ticket came out the same')
add(P, K, K.replace('    return 1 - brier(said, urgent) / flat\n', '    return brier(said, urgent) / flat\n'), 'answer file: the share of the score that is left')
add(P, K, K.replace('    return 1 - brier(said, urgent) / flat\n', '    return 1 - brier(said, urgent)\n'), 'answer file: the score is not divided by that of the share')
add(P, K, K.replace('    return 1 - brier(said, urgent) / flat\n', '    return 1 - flat / brier(said, urgent)\n'), 'answer file: the two scores are divided the other way round')
add(P, K, K.replace('    return 1 - brier(said, urgent) / flat\n', '    return max(0.0, 1 - brier(said, urgent) / flat)\n'), 'answer file: skill never goes under 0')
add(P, K, K.replace('    return 1 - brier(said, urgent) / flat\n', '    return flat - brier(said, urgent)\n'), 'answer file: the difference of the two scores, not its share')
add(P, K, K.replace('    if flat == 0:\n', '    if flat < 0.2:\n'), 'answer file: a share far from one half is refused')
add(P, '        total += (p - u) ** 2\n', '        total += abs(p - u)\n', 'answer file: brier without the square')
add(P, '    for p, u in zip(said, urgent, strict=True):\n', '    for p, u in zip(said, urgent):\n', 'answer file: lists of different lengths are not noticed')
add(P, '    return total / len(said)\n', '    return total\n', 'answer file: brier is the sum, not the mean')
add(P, 'URGENT = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]', 'URGENT = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1]', 'answer file: one more urgent ticket')
add(P, '    "bold": [0.99] * 4 + [0.01] * 8,', '    "bold": [0.9] * 4 + [0.1] * 8,', 'answer file: the bold model is less sure')
add(P, '{name:<10}Brier {brier(said, URGENT):.3f}', '{name:<9}Brier {brier(said, URGENT):.3f}', 'answer file: a narrower column for the name')
add(P, 'skill {skill(said, URGENT):>6.3f}', 'skill {skill(said, URGENT):>6.2f}', 'answer file: skill with two decimals')
add(P, 'skill {skill(said, URGENT):>6.3f}', 'skill {skill(said, URGENT):.3f}', 'answer file: skill without its width')
add(P, 'f"of saying {share:.2f} for every ticket that a model takes away")', 'f"of saying {share:.1f} for every ticket that a model takes away")', 'answer file: the share with one decimal')

# ---- the practice file as shipped
ST = 'starter.py'
add(ST, '    return brier(said, urgent)\n\n\nif __name__', '    return 1.0\n\n\nif __name__', 'starter: as shipped every model has a skill of 1')
add(ST, '    return brier(said, urgent)\n\n\nif __name__', '    return 1 - brier(said, urgent)\n\n\nif __name__', 'starter: as shipped one minus the Brier score')
add(ST, 'it is 1, since nothing of the score is left")\n        sys.exit(1)', 'it is 1, since nothing of the score is left")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, 'it is 1, since nothing of the score is left")', 'it is 1")', 'starter: a shorter message')
add(ST, '        perfect.append(float(u))\n', '        perfect.append(1.0)\n', 'starter: the model of the first check says 1 for every ticket')
add(ST, '    if got != 1:\n', '    if got > 1:\n', 'starter: the first check lets a skill under 1 pass')
add(ST, '    got = skill([share] * len(URGENT), URGENT)\n    if abs(got) > 1e-9:\n', '    got = skill([share] * len(URGENT), URGENT)\n    if got > 1e-9:\n', 'starter: the second check lets a skill under 0 pass')
add(ST, '    got = skill([share] * len(URGENT), URGENT)\n', '    got = skill([0.3] * len(URGENT), URGENT)\n', 'starter: the second check asks about saying 0.30')
add(ST, '        wrong.append(1.0 - u)\n', '        wrong.append(0.5)\n', 'starter: the model of the third check says one half')
add(ST, '    if got >= 0:\n', '    if got > 0:\n', 'starter: the third check lets a skill of 0 pass')
add(ST, '    got = skill([0.5, 0.5, 0.5, 0.5], [1, 1, 0, 0])\n    if abs(got) > 1e-9:\n', '    got = skill([0.5, 0.5, 0.5, 0.5], [1, 1, 0, 0])\n    if got > 1e-9:\n', 'starter: the fourth check lets a skill under 0 pass')
add(ST, '    got = skill([0.5, 0.5, 0.5, 0.5], [1, 1, 0, 0])\n', '    got = skill([0.5, 0.5, 0.5, 0.5], [1, 0, 0, 0])\n', 'starter: the fourth check has one urgent ticket of four')
add(ST, '    except ZeroDivisionError:\n        print("NOT OK: when every ticket came out the same, skill divided by zero; "', '    except ArithmeticError:\n        print("NOT OK: when every ticket came out the same, skill divided; "', 'starter: another message for a division by zero')
add(ST, '    if got is not None:\n', '    if got:\n', 'starter: the fifth check lets a skill of 0 pass for tickets that came out the same')
add(ST, '        got = skill([0.9, 0.9], [1, 1])\n', '        got = skill([0.9, 0.9], [1, 0])\n', 'starter: the tickets of the fifth check did not come out the same')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
