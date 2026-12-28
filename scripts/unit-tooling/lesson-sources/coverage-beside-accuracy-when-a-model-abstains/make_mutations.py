"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/coverage-beside-accuracy-when-a-model-abstains/python/src/abstain_scores')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
SH = '        if answer is None:\n            continue\n        answered += 1\n        if answer == right:\n            correct += 1\n    return correct / answered\n'
add(S, SH, SH.replace('            continue\n        answered += 1', '            pass\n        answered += 1'), 'as shipped, an open question counts as answered')
add(S, SH, SH.replace('return correct / answered', 'return correct / len(gold)'), 'what shipped is no longer what shipped')
add(S, SH, SH.replace('if answer == right:', 'if answer != right:'), 'as shipped, wrong answers are counted as correct')
add(S, SH, SH.replace('if answer is None:', 'if not answer:'), 'as shipped, an empty answer is taken for silence')
G = '    if len(answers) != len(gold) or not gold:\n        raise ValueError(f"{len(answers)} answers for {len(gold)} questions")\n'
add(S, G, G.replace(' or not gold', ''), 'no questions at all are let through to a division by zero')
add(S, G, G.replace('len(answers) != len(gold) or not gold', 'not gold'), 'answers and questions of different numbers are let through')
add(S, G, G.replace('len(answers) != len(gold)', 'len(answers) < len(gold)'), 'more answers than questions are let through')
add(S, G, G.replace('{len(answers)} answers for {len(gold)} questions', '{len(gold)} answers for {len(answers)} questions'), 'the message has the two numbers the wrong way round')
C = '        if answer is None:\n            abstained += 1\n        elif answer == right:\n            correct += 1\n        else:\n            wrong += 1\n'
add(S, C, C.replace('if answer is None:', 'if not answer:'), 'an empty answer or a zero is taken for silence')
add(S, C, C.replace('elif answer == right:', 'elif answer != right:'), 'correct and wrong are swapped')
add(S, C, C.replace('            abstained += 1\n', '            wrong += 1\n'), 'an open question is counted as a wrong answer')
add(S, C, C.replace('        else:\n            wrong += 1\n', '        else:\n            abstained += 1\n'), 'a wrong answer is counted as an open question')
add(S, '    answered = correct + wrong\n', '    answered = correct + wrong + abstained\n', 'open questions are counted as answered')
add(S, '        "coverage": answered / len(gold),\n', '        "coverage": correct / len(gold),\n', 'the coverage counts correct answers only')
add(S, '        "when_answering": correct / answered if answered else None,\n', '        "when_answering": correct / answered if answered else 0.0,\n', 'a silent model gets an accuracy of 0')
add(S, '        "when_answering": correct / answered if answered else None,\n', '        "when_answering": correct / len(gold) if answered else None,\n', 'the accuracy when answering is taken over all questions')
add(S, '        "when_answering": correct / answered if answered else None,\n', '        "when_answering": correct / answered if correct else None,\n', 'a model with only wrong answers gets no accuracy')
add(S, '        "of_all": correct / len(gold),\n', '        "of_all": correct / answered if answered else 0.0,\n', 'correct of all is taken over the answered questions')
add(S, '        "answered": answered, "correct": correct, "wrong": wrong, "abstained": abstained,\n', '        "answered": answered, "correct": correct, "wrong": abstained, "abstained": wrong,\n', 'the two counts are stored under each other\'s names')
add(S, '    for name, answers in (("A", MODEL_A), ("B", MODEL_B)):\n', '    for name, answers in (("A", MODEL_A), ("B", MODEL_A)):\n', 'the output scores model A twice')
add(S, "{accuracy_shipped(answers, GOLD):>12.0%}", "{result['of_all']:>12.0%}", 'the column for what shipped shows another rate')
add(S, "A answers {a['correct']} correctly and B answers {b['correct']}", "A answers {a['answered']} correctly and B answers {b['answered']}", 'the output counts answers, not correct answers')
add(S, "A gives {a['wrong']} wrong answers and leaves {a['abstained']} questions open", "A gives {a['abstained']} wrong answers and leaves {a['wrong']} questions open", 'the last line swaps wrong and open for A')

A = 'practice_answer.py'
U = '    return result["correct"] - penalty * result["wrong"]\n'
add(A, U, U.replace('penalty * result["wrong"]', 'penalty * (result["wrong"] + result["abstained"])'), 'answer: an open question is charged as well')
add(A, U, U.replace('penalty * result["wrong"]', 'result["wrong"]'), 'answer: the penalty is not used')
add(A, U, U.replace('result["correct"] - penalty', 'result["correct"] + penalty'), 'answer: a wrong answer earns points')
add(A, U, U.replace('penalty * result["wrong"]', 'int(penalty) * result["wrong"]'), 'answer: the penalty is cut to a whole number')
add(A, U, U.replace('result["correct"] - penalty * result["wrong"]', 'result["answered"] - penalty * result["wrong"]'), 'answer: every answer earns a point')
add(A, U, U.replace('result["correct"] - penalty * result["wrong"]', '(result["correct"] - penalty * result["wrong"]) / len(gold)'), 'answer: the points are divided by the questions')
add(A, '{utility(MODEL_B, GOLD, penalty):>6}', '{utility(MODEL_A, GOLD, penalty):>6}', 'answer: the table shows model A in both columns')
add(A, '    for penalty in (0, 1, 2, 3):\n', '    for penalty in (0, 1, 2, 4):\n', 'answer: the table uses another penalty')
add(A, '    even = (a["correct"] - b["correct"]) / (a["wrong"] - b["wrong"])\n', '    even = (a["correct"] - b["correct"]) / (a["answered"] - b["answered"])\n', 'answer: the level point is worked out from the answers, not the wrong ones')
add(A, '        "when_answering": correct / answered if answered else None,\n', '        "when_answering": correct / answered if answered else 0.0,\n', 'answer: its own scored gives a silent model an accuracy of 0')
add(A, '        if answer is None:\n            abstained += 1\n', '        if not answer:\n            abstained += 1\n', 'answer: its own scored takes an empty answer for silence')

T = 'starter.py'
add(T, '    if first != 6:\n', '    if first == 6:\n', 'starter: the first check is turned around')
add(T, '    open_ones = utility(MODEL_B, GOLD, 3)\n', '    open_ones = utility(MODEL_B, GOLD, 0)\n', 'starter: the second check uses a penalty of 0')
add(T, '    if open_ones != 5:\n', '    if open_ones == 5:\n', 'starter: the second check is turned around')
add(T, '    if (high, none) != (0, 9):\n', '    if (high, none) == (0, 9):\n', 'starter: the third check is turned around')
add(T, '    high, none = utility(MODEL_A, GOLD, 3), utility(MODEL_A, GOLD, 0)\n', '    high, none = utility(MODEL_A, GOLD, 1) - 6, utility(MODEL_A, GOLD, 0)\n', 'starter: the third check does not try a penalty of 3')
add(T, '    if half != 7.5:\n', '    if half == 7.5:\n', 'starter: the fourth check is turned around')
add(T, '    half = utility(MODEL_A, GOLD, 0.5)\n', '    half = utility(MODEL_A, GOLD, 1) + 1.5\n', 'starter: the fourth check does not try half a point')
add(T, '    return scored(answers, gold)["correct"]\n', '    return scored(answers, gold)["correct"] - 3\n', 'starter: the stub passes the first check by chance')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-abstain-scores.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
