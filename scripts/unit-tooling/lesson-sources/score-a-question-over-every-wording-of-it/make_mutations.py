"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/score-a-question-over-every-wording-of-it/python/src/wordings')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    assert all(one["what"] != what for one in M), what
    M.append({"file": file, "old": old, "new": new, "what": what})

S, P, ST = 'solution.py', 'practice_answer.py', 'starter.py'
FIRST = '    right = 0\n    for row in marks:\n        right += row[0]\n    return right / len(marks)\n'
EVERY = ('    right, held = 0, 0\n    for number, row in enumerate(marks, start=1):\n        if len(row) != len(marks[0]):\n            raise ValueError(f"question {number} has a row of {len(row)}, and the first a row of "\n'
         '                             f"{len(marks[0])}")\n        right += sum(row)\n        if all(row):\n            held += 1\n    return right / (len(marks) * len(marks[0])), held / len(marks)\n')
BY = '    shares = []\n    for column in zip(*marks, strict=True):\n        shares.append(sum(column) / len(column))\n    return shares\n'
AHEAD = '    return max(scores, key=scores.get)\n'
DEP = ('    numbers = []\n    for number, row in enumerate(marks, start=1):\n        if any(row) and not all(row):\n            numbers.append(number)\n    return numbers\n')
STUB = '    return []\n'

def part(file, block, piece, other, what):
    assert block.count(piece) == 1, (what, block.count(piece))
    add(file, block, block.replace(piece, other), what)

# ---- the data of the worked example
add(S, '    "A": [(1, 1, 1), (1, 1, 1), (1, 1, 0),', '    "A": [(1, 1, 1), (1, 1, 1), (1, 1, 1),', 'data: model A answers the third question in every wording')
add(S, '    "A": [(1, 1, 1),', '    "A": [(0, 1, 1),', 'data: model A does not answer the first wording of the first question')
add(S, '(0, 1, 1), (1, 0, 1)],\n    "B"', '(0, 1, 1), (1, 1, 1)],\n    "B"', 'data: model A answers the last question in every wording')
add(S, '(0, 0, 0), (1, 1, 1), (0, 1, 1), (1, 0, 1)],\n', '(0, 0), (1, 1, 1), (0, 1, 1), (1, 0, 1)],\n', 'data: a question of model A has two wordings')
add(S, '    "B": [(1, 0, 0),', '    "B": [(0, 0, 0),', 'data: model B does not answer the first question')
add(S, '(1, 1, 0), (0, 1, 1)],\n}', '(1, 1, 0), (1, 1, 1)],\n}', 'data: model B answers the last question in every wording')
add(S, '    "B": [(1, 0, 0), (1, 1, 0),', '    "B": [(1, 0, 0), (1, 0, 1),', 'data: model B answers another wording of the second question')
add(S, '    "A": [', '    "C": [', 'data: the first model has another name')
add(S, ' (1, 1, 1), (0, 0, 0), (1, 1, 1), (0, 1, 1), (1, 0, 1)],\n    "B"', ' (1, 1, 1), (1, 1, 1), (0, 1, 1), (1, 0, 1)],\n    "B"', 'data: model A has seven questions')

# ---- first_wording
part(S, FIRST, 'right += row[0]', 'right += row[1]', 'first_wording: the second wording is read')
part(S, FIRST, 'right += row[0]', 'right += row[-1]', 'first_wording: the last wording is read')
part(S, FIRST, 'right += row[0]', 'right += sum(row)', 'first_wording: every wording is counted')
part(S, FIRST, 'right += row[0]', 'right += max(row)', 'first_wording: a question counts when any wording is answered')
part(S, FIRST, 'return right / len(marks)', 'return right / (len(marks) + 1)', 'first_wording: divided by one question too many')
part(S, FIRST, 'return right / len(marks)', 'return right', 'first_wording: the count and not the share')
part(S, FIRST, 'right = 0', 'right = 1', 'first_wording: one answer too many')
part(S, FIRST, 'for row in marks:', 'for row in marks[1:]:', 'first_wording: the first question is skipped')

# ---- every_wording
part(S, EVERY, 'enumerate(marks, start=1)', 'enumerate(marks, start=0)', 'every_wording: the questions are counted from zero')
part(S, EVERY, 'enumerate(marks, start=1)', 'enumerate(marks[1:], start=2)', 'every_wording: the first question is skipped')
part(S, EVERY, 'if len(row) != len(marks[0]):', 'if len(row) < len(marks[0]):', 'every_wording: a question with more wordings is not refused')
part(S, EVERY, 'if len(row) != len(marks[0]):', 'if len(row) > len(marks[0]):', 'every_wording: a question with fewer wordings is not refused')
part(S, EVERY, '        if len(row) != len(marks[0]):\n            raise ValueError(f"question {number} has a row of {len(row)}, and the first a row of "\n                             f"{len(marks[0])}")\n', '',
     'every_wording: no question is refused')
part(S, EVERY, 'raise ValueError(', 'raise TypeError(', 'every_wording: the refusal is a TypeError')
part(S, EVERY, 'f"question {number} has a row of {len(row)}, and', 'f"question {len(row)} has a row of {number}, and', 'every_wording: the refusal swaps the number and the length')
part(S, EVERY, 'has a row of {len(row)}, and the first a row of "', 'has {len(row)} wordings, and the first has "', 'every_wording: the refusal says something else')
part(S, EVERY, 'f"{len(marks[0])}")', 'f"{len(marks)}")', 'every_wording: the refusal names the number of questions')
part(S, EVERY, 'right += sum(row)', 'right += row[0]', 'every_wording: only the first wording is counted')
part(S, EVERY, 'right += sum(row)', 'right += 1', 'every_wording: every question counts for one answer')
part(S, EVERY, 'right += sum(row)', 'right += max(row)', 'every_wording: a question counts once when any wording is answered')
part(S, EVERY, 'if all(row):', 'if any(row):', 'every_wording: a question is held when one wording is answered')
part(S, EVERY, 'if all(row):', 'if not all(row):', 'every_wording: the questions that are not held are counted')
part(S, EVERY, 'if all(row):', 'if row[0]:', 'every_wording: a question is held when its first wording is answered')
part(S, EVERY, 'held += 1', 'held += 2', 'every_wording: a held question counts for two')
part(S, EVERY, 'return right / (len(marks) * len(marks[0])), held / len(marks)', 'return right / len(marks), held / len(marks)', 'every_wording: the answers are divided by the questions')
part(S, EVERY, 'return right / (len(marks) * len(marks[0])), held / len(marks)', 'return right / (len(marks) * len(marks[0])), held / (len(marks) * len(marks[0]))', 'every_wording: the held questions are divided by the answers')
part(S, EVERY, 'return right / (len(marks) * len(marks[0])), held / len(marks)', 'return held / len(marks), right / (len(marks) * len(marks[0]))', 'every_wording: the two results are swapped')
part(S, EVERY, 'right, held = 0, 0', 'right, held = 1, 0', 'every_wording: one answer too many')
part(S, EVERY, 'right, held = 0, 0', 'right, held = 0, 1', 'every_wording: one held question too many')

# ---- by_wording
part(S, BY, 'zip(*marks, strict=True)', 'zip(*marks)', 'by_wording: rows of different lengths are cut to the shortest')
part(S, BY, 'zip(*marks, strict=True)', 'zip(*marks[1:], strict=True)', 'by_wording: the first question is left out')
part(S, BY, 'for column in zip(*marks, strict=True):', 'for column in marks:', 'by_wording: the rows are taken for the columns')
part(S, BY, 'sum(column) / len(column)', 'sum(column)', 'by_wording: the count and not the share')
part(S, BY, 'sum(column) / len(column)', 'sum(column) / (len(column) + 1)', 'by_wording: divided by one question too many')
part(S, BY, 'shares.append(', 'shares.insert(0, ', 'by_wording: the wordings stand last first')
part(S, BY, 'return shares', 'return shares[1:]', 'by_wording: the first wording is left out')

# ---- ahead
part(S, AHEAD, 'max(scores, key=scores.get)', 'min(scores, key=scores.get)', 'ahead: the name with the lowest score')
part(S, AHEAD, 'max(scores, key=scores.get)', 'max(scores)', 'ahead: the last name in the alphabet')
part(S, AHEAD, 'max(scores, key=scores.get)', 'max(reversed(scores), key=scores.get)', 'ahead: of equal scores the last name is given')
part(S, AHEAD, 'max(scores, key=scores.get)', 'max(scores.values())', 'ahead: the score is given and not the name')

# ---- what the file prints
add(S, '''    print(f"{'model':<7}{'first wording':>13}''', '''    print(f"{'model':<6}{'first wording':>13}''', 'main: a narrower head for the model')
add(S, '''{'first wording':>13}{'all wordings':>14}''', '''{'all wordings':>13}{'first wording':>14}''', 'main: the head swaps two columns')
add(S, '          "   by wording")', '          "  by wording")', 'main: the last head stands a place to the left')
add(S, '        shipped[name] = first_wording(marks)\n', '        shipped[name] = every_wording(marks)[0]\n', 'main: as shipped is the rule')
add(S, '        ruled[name], held[name] = every_wording(marks)\n', '        held[name], ruled[name] = every_wording(marks)\n', 'main: the two shares of the rule are swapped')
add(S, '        ruled[name], held[name] = every_wording(marks)\n        columns', '        ruled[name], held[name] = first_wording(marks), every_wording(marks)[1]\n        columns', 'main: the rule has the share that shipped')
add(S, '        for value in by_wording(marks):', '        for value in by_wording(marks)[:2]:', 'main: the last wording is not printed')
add(S, '            columns += f"{value:>7.1%}"', '            columns += f"{value:>6.1%}"', 'main: a narrower share for a wording')
add(S, '            columns += f"{value:>7.1%}"\n', '            columns += f"{value:>7.0%}"\n', 'main: the share of a wording without a place')
add(S, '        print(f"{name:<7}{shipped[name]:>13.1%}', '        print(f"{name:<6}{shipped[name]:>13.1%}', 'main: a narrower name')
add(S, '{shipped[name]:>13.1%}{ruled[name]:>14.1%}', '{ruled[name]:>13.1%}{shipped[name]:>14.1%}', 'main: the first two shares of a line are swapped')
add(S, '{ruled[name]:>14.1%}{held[name]:>15.1%}  {columns}")', '{ruled[name]:>14.1%}{held[name]:>15.0%}  {columns}")', 'main: the held share without a place')
add(S, '{held[name]:>15.1%}  {columns}")\n', '{held[name]:>15.1%} {columns}")\n', 'main: one space before the wordings')
add(S, '    print()\n    old, new = ahead(shipped), ahead(ruled)', '    old, new = ahead(shipped), ahead(ruled)', 'main: no empty line before the results')
add(S, '    old, new = ahead(shipped), ahead(ruled)\n', '    old, new = ahead(ruled), ahead(shipped)\n', 'main: the two leaders are swapped')
add(S, '    print(f"as shipped: {old} is ahead, with {shipped[old]:.1%} on the first wording")', '    print(f"as shipped: {old} is ahead, with {ruled[old]:.1%} on the first wording")', 'main: as shipped the share of the rule is told')
add(S, 'is ahead, with {shipped[old]:.1%} on the first wording")', 'is ahead, with {shipped[old]:.1%} on one wording")', 'main: another line as shipped')
add(S, 'is ahead, with {shipped[old]:.1%} on the first', 'is ahead, with {shipped[new]:.1%} on the first', 'main: as shipped the share of the other model is told')
add(S, '          f"and holds {held[new]:.1%} of the questions in every wording")', '          f"and holds {held[old]:.1%} of the questions in every wording")', 'main: the held share of the other model is told')
add(S, '    print(f"with the rule: {new} is ahead, with {ruled[new]:.1%} over all wordings, "', '    print(f"with the rule: {old} is ahead, with {ruled[new]:.1%} over all wordings, "', 'main: the rule is told with the model that shipped')
add(S, 'with {ruled[new]:.1%} over all wordings, "', 'with {ruled[new]:.1%} over the wordings, "', 'main: another line for the rule')
add(S, 'with {ruled[new]:.1%} over all', 'with {ruled[old]:.1%} over all', 'main: the rule is told with the share of the other model')
add(S, '    assert (old, new) == ("B", "A"), "the first', '    assert (old, new) == ("A", "A"), "the first', 'main: the file expects A to be ahead as shipped')
add(S, '    assert shipped == {"A": 0.75, "B": 0.875}, "six', '    assert shipped == {"A": 0.75, "B": 0.85}, "six', 'main: the file expects another share as shipped')
add(S, '    assert ruled == {"A": 0.75, "B": 0.625}, "18', '    assert ruled == {"A": 0.75, "B": 0.6}, "18', 'main: the file expects another share of the rule')
add(S, '    assert held == {"A": 0.5, "B": 0.125}, "four', '    assert held == {"A": 0.5, "B": 0.25}, "four', 'main: the file expects B to hold two questions')
add(S, '    assert by_wording(RESULTS["B"]) == [0.875, 0.5, 0.5], "B', '    assert by_wording(RESULTS["B"]) == [0.5, 0.5, 0.875], "B', 'main: the file expects B to be right on the last wording')
add(S, '    assert repr(RESULTS) == kept, "the input is as it was"\n    print("OK")', '    assert repr(RESULTS) == kept, "the input is as it was"\n    print("ok")', 'main: another last word')
add(S, '    kept = repr(RESULTS)\n', '    kept = repr(RESULTS["A"])\n', 'main: only the marks of A are kept for the comparison')

# ---- the practice answer
part(P, DEP, 'enumerate(marks, start=1)', 'enumerate(marks, start=0)', 'answer: the questions are counted from zero')
part(P, DEP, 'enumerate(marks, start=1)', 'enumerate(marks[1:], start=1)', 'answer: the first question is skipped')
part(P, DEP, 'if any(row) and not all(row):', 'if not all(row):', 'answer: a question that is never answered is named')
part(P, DEP, 'if any(row) and not all(row):', 'if any(row):', 'answer: a question that is always answered is named')
part(P, DEP, 'if any(row) and not all(row):', 'if any(row) or not all(row):', 'answer: every question is named')
part(P, DEP, 'if any(row) and not all(row):', 'if row[0] and not all(row):', 'answer: only questions whose first wording is answered are named')
part(P, DEP, 'if any(row) and not all(row):', 'if any(row) and not row[-1]:', 'answer: a question depends when its last wording is not answered')
part(P, DEP, 'numbers.append(number)', 'numbers.insert(0, number)', 'answer: the numbers stand last first')
part(P, DEP, 'numbers.append(number)', 'numbers.append(row)', 'answer: the marks are given and not the numbers')
part(P, DEP, 'return numbers', 'return numbers[:6]', 'answer: no more than six questions are named')
part(P, DEP, 'return numbers', 'return len(numbers)', 'answer: the count is given and not the numbers')
add(P, '    "A": [(1, 1, 1), (1, 1, 1), (1, 1, 0),', '    "A": [(1, 1, 1), (1, 1, 1), (1, 1, 1),', 'answer file: model A answers the third question in every wording')
add(P, '    "B": [(1, 0, 0),', '    "B": [(0, 0, 0),', 'answer file: model B does not answer the first question')
add(P, '    if got != [2, 4]:', '    if got != [2, 3]:', 'answer file: the first check wants another list')
add(P, '    if got != [1, 2]:', '    if got != [1]:', 'answer file: the second check wants one question')
add(P, '    got = depends([(1, 1, 1), (1, 0, 1), (0, 0, 0), (0, 0, 1)])', '    got = depends([(1, 1, 1), (1, 1, 1), (0, 0, 0), (0, 0, 1)])', 'answer file: the first check has a question that is always answered in the second place')
add(P, '    got = depends([(1, 0), (1, 0), (1, 1)])', '    got = depends([(1, 0), (1, 1), (1, 1)])', 'answer file: the second check has one question that depends')
add(P, '            words.append(str(number))', '            words.append(str(number + 1))', 'answer file: the numbers are told one higher')
add(P, '        print(f"{name}: {len(found)} of {len(marks)} questions depend on the wording: "', '        print(f"{name}: {len(marks)} of {len(found)} questions depend on the wording: "', 'answer file: the two counts are swapped')
add(P, 'questions depend on the wording: "', 'questions depend on their wording: "', 'answer file: another line')
add(P, '''              f"{', '.join(words)}")''', '''              f"{' '.join(words)}")''', 'answer file: the numbers stand without commas')
add(P, '        found = depends(marks)\n', '        found = depends(marks[:7])\n', 'answer file: the last question is left out of the report')
add(P, '''{', '.join(words)}")\n    print("OK")''', '''{', '.join(words)}")\n    print("ok")''', 'answer file: another last word')

# ---- the practice starter
part(ST, STUB, 'return []', 'return None', 'starter: as shipped nothing is given')
part(ST, STUB, 'return []', 'return [1]', 'starter: as shipped the first question is named')
add(ST, '    """Your change goes here. As shipped: no question."""\n    return []\n', '    """Your change goes here. As shipped: no question."""\n' + DEP, 'starter: as shipped the change is already made')
add(ST, '    got = depends([(1, 1, 1), (1, 0, 1), (0, 0, 0), (0, 0, 1)])', '    got = depends([(1, 1, 1), (1, 1, 1), (0, 0, 0), (0, 0, 1)])', 'starter: the first check has a question that is always answered in the second place')
add(ST, '    if got != [2, 4]:', '    if got == [2, 4]:', 'starter: the first check reports the right list')
add(ST, 'but depends gave {got} and not [2, 4]")', 'but depends gave {len(got)} and not [2, 4]")', 'starter: the first message tells how many it got')
add(ST, 'and not in others, but depends gave', 'and not in the others, but depends gave', 'starter: another first message')
add(ST, 'and not [2, 4]")\n        sys.exit(1)', 'and not [2, 4]")\n        sys.exit(2)', 'starter: the first check exits with 2')
add(ST, '    got = depends([(1, 0), (1, 0), (1, 1)])', '    got = depends([(1, 0), (0, 1), (1, 1)])', 'starter: the second check has two different rows')
add(ST, '    if got != [1, 2]:', '    if got != [1, 1]:', 'starter: the second check wants the first question twice')
add(ST, '"they are two questions, the first and the second, so it is [1, 2]")', '"they are two questions, so it is [1, 2]")', 'starter: another second message')
add(ST, 'so it is [1, 2]")\n        sys.exit(1)', 'so it is [1, 2]")\n        sys.exit(2)', 'starter: the second check exits with 2')
add(ST, '            words.append(str(number))', '            words.append(str(number - 1))', 'starter: the numbers are told one lower')
add(ST, '        print(f"{name}: {len(found)} of {len(marks)} questions', '        print(f"{name} {len(found)} of {len(marks)} questions', 'starter: a line without its colon')
add(ST, '(1, 1, 0), (0, 1, 1)],\n}', '(1, 1, 0), (1, 1, 1)],\n}', 'starter: model B answers the last question in every wording')
add(ST, '''{', '.join(words)}")\n    print("OK")''', '''{', '.join(words)}")\n    print("ok")''', 'starter: another last word')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
