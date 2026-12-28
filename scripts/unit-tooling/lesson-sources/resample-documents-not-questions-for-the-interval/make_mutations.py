"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/resample-documents-not-questions-for-the-interval/python/src/cluster_bootstrap')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
DR = '    return int(rng.random() * count)\n\n\ndef by_question'
add(S, DR, DR.replace('int(rng.random() * count)', 'int(rng.random() * (count - 1))'), 'draw: the last place is never drawn')
add(S, DR, DR.replace('int(rng.random() * count)', 'round(rng.random() * (count - 1))'), 'draw: the number is rounded, so the two ends are drawn half as often')
add(S, DR, DR.replace('int(rng.random() * count)', 'min(int(rng.random() * (count + 1)), count - 1)'), 'draw: the last place is drawn twice as often')
add(S, DR, DR.replace('int(rng.random() * count)', 'int(rng.random() * rng.random() * count)'), 'draw: two calls of random for one number')
BQ = '''    scores = []
    for attempt in range(rounds):
        right = 0
        for pick in range(len(answers)):
            right += answers[draw(rng, len(answers))]
        scores.append(right / len(answers))
    return scores
'''
add(S, BQ, BQ.replace('for pick in range(len(answers)):', 'for pick in range(len(answers) - 1):'), 'by question: one question fewer is drawn')
add(S, BQ, BQ.replace('right += answers[draw(rng, len(answers))]', 'right += answers[pick]'), 'by question: nothing is drawn, and every resample is the benchmark itself')
add(S, BQ, BQ.replace('scores.append(right / len(answers))', 'scores.append(right)'), 'by question: the count is kept, and not the share')
add(S, BQ, BQ.replace('        right = 0\n        for pick in range(len(answers)):', '        right = 0\n        rng.random()\n        for pick in range(len(answers)):'), 'by question: one random number is thrown away in every round')
add(S, BQ, BQ.replace('    for attempt in range(rounds):\n        right = 0\n', '    for attempt in range(rounds + 1):\n        right = 0\n'), 'by question: one resample too many')
add(S, '        for result in results:\n            answers.append(result)\n', '        for result in results[:4]:\n            answers.append(result)\n', 'by question: the last question of every document is left out')
BD = '''    groups = list(documents.values())
    scores = []
    for attempt in range(rounds):
        right, asked = 0, 0
        for pick in range(len(groups)):
            results = groups[draw(rng, len(groups))]
            right += sum(results)
            asked += len(results)
        scores.append(right / asked)
    return scores
'''
add(S, BD, BD.replace('for pick in range(len(groups)):', 'for pick in range(len(groups) - 1):'), 'by document: one document fewer is drawn')
add(S, BD, BD.replace('results = groups[draw(rng, len(groups))]', 'results = groups[pick]'), 'by document: nothing is drawn, and every resample is the benchmark itself')
add(S, BD, BD.replace('            right += sum(results)\n', '            right += results[draw(rng, len(results))] * len(results)\n'), 'by document: one question stands for its whole document')
add(S, BD, BD.replace('        scores.append(right / asked)\n', '        scores.append(right / (len(groups) * 5))\n        asked = 0\n'), 'by document: every document is taken to have five questions')
add(S, BD, BD.replace('            asked += len(results)\n', '            asked += 1\n'), 'by document: the documents are counted, and not their questions')
add(S, BD, BD.replace('        right, asked = 0, 0\n', '        right, asked = 0, 1\n'), 'by document: the count of the questions begins at one')
add(S, BD, BD.replace('    for attempt in range(rounds):\n        right, asked = 0, 0\n', '    for attempt in range(rounds - 1):\n        right, asked = 0, 0\n'), 'by document: one resample too few')
IN = '''    ordered = sorted(scores)
    low = ordered[int(0.025 * len(ordered))]
    high = ordered[int(0.975 * len(ordered)) - 1]
    return low, high
'''
add(S, IN, IN.replace('ordered = sorted(scores)', 'ordered = list(scores)'), 'interval: the scores are not sorted')
add(S, IN, IN.replace('int(0.025 * len(ordered))', 'int(0.05 * len(ordered))'), 'interval: the low end leaves out 5 in 100')
add(S, IN, IN.replace('int(0.975 * len(ordered)) - 1', 'int(0.975 * len(ordered))'), 'interval: the high end is one place too high')
add(S, IN, IN.replace('int(0.975 * len(ordered)) - 1', 'int(0.95 * len(ordered)) - 1'), 'interval: the high end leaves out 5 in 100')
add(S, IN, IN.replace('    return low, high\n', '    return high, low\n'), 'interval: the two ends come back the other way round')
add(S, IN, IN.replace('    ordered = sorted(scores)\n', '    scores.sort()\n    ordered = scores\n'), 'interval: the list of the caller is sorted in place')
add(S, IN, IN.replace('int(0.025 * len(ordered))', 'int(0.025 * len(ordered)) + 1'), 'interval: the low end is one place too high')
add(S, 'ROUNDS = 2000 ', 'ROUNDS = 1000 ', 'a thousand resamples are drawn')
add(S, 'SEED = 7\n', 'SEED = 8\n', 'the seed of the input is 8')
add(S, '    "roles": [1, 1, 0, 1, 1],\n', '    "roles": [1, 1, 1, 1, 1],\n', 'one answer of the input is right where it was wrong')
add(S, '    "export": [0, 0, 0, 0, 0],\n    "sign in": [1, 1, 1, 1, 1],\n', '    "sign in": [1, 1, 1, 1, 1],\n    "export": [0, 0, 0, 0, 0],\n', 'two documents of the input change places')
add(S, '    shipped = interval(by_question(DOCUMENTS, ROUNDS, random.Random(SEED)))\n', '    shipped = interval(by_document(DOCUMENTS, ROUNDS, random.Random(SEED)))\n', 'the output gives the interval of the rule as the one that shipped')
add(S, '    ruled = interval(by_document(DOCUMENTS, ROUNDS, random.Random(SEED)))\n', '    ruled = interval(by_document(DOCUMENTS, ROUNDS, random.Random(SEED + 1)))\n', 'the output draws the documents with another seed')
add(S, '        wide = (high - low) * 100\n', '        wide = (high - low) * 50\n', 'the output gives half the width')
add(S, '{title:<36}from {low:.1%} to {high:.1%},', '{title:<36}from {high:.1%} to {low:.1%},', 'the output prints the two ends the other way round')

A = 'practice_answer.py'
AN = '''    right, asked = 0, 0
    for results in drawn:
        right += sum(results)
        asked += len(results)
    return right / asked
# --- answer ends ---'''
add(A, AN, AN.replace('    return right / asked\n', '    return right / len(drawn)\n'), 'answer: the right answers are divided by the number of documents')
add(A, AN, AN.replace('    return right / asked\n', '    return round(right / asked, 1)\n'), 'answer: the score is rounded to one decimal')
add(A, AN, AN.replace('        asked += len(results)\n', '        asked += 5\n'), 'answer: every document counts five questions')
add(A, AN, AN.replace('    for results in drawn:\n', '    for results in drawn[1:]:\n'), 'answer: the first drawn document is left out')
add(A, AN, AN.replace('        right += sum(results)\n', '        right += max(results) * len(results)\n'), 'answer: one right answer makes its whole document right')
add(A, '    "export": [0, 0],\n', '    "export": [0, 0, 0],\n', 'answer: one document of the input has a question more')
add(A, '            drawn.append(groups[draw(rng, len(groups))])\n', '            drawn.append(groups[pick])\n', 'answer: nothing is drawn')
add(A, '    low, high = interval(by_document(DOCUMENTS, ROUNDS, random.Random(SEED)))\n', '    low, high = interval(by_document(DOCUMENTS, ROUNDS // 2, random.Random(SEED)))\n', 'answer: the output draws half the resamples')
add(A, '    print(f"right answers over questions: from {low:.1%} to {high:.1%}")\n', '    print(f"right answers over questions: from {high:.1%} to {low:.1%}")\n', 'answer: the output prints the two ends the other way round')

R2 = 'starter.py'
add(R2, '    if got != 0.8:\n', '    if got == 0.8:\n', 'starter: the first check is turned around')
add(R2, '    if got != 0.5:\n', '    if got == 0.5:\n', 'starter: the second check is turned around')
add(R2, '    if got != 0.75:\n', '    if got == 0.75:\n', 'starter: the last check is turned around')
add(R2, '    got = score_of([[1, 1, 1, 1], [0]])\n', '    got = score_of([[1, 1, 1, 1], [1, 0, 1, 1, 1]])\n', 'starter: the first check has two documents with the same share')
add(R2, '    got = score_of([[1], [1], [0, 0]])\n', '    got = score_of([[1], [0], [1, 0]])\n', 'starter: the second check has no document twice')
add(R2, '    got = score_of([[1, 1], [1, 0]])\n', '    got = score_of([[1, 1], [0, 0]])\n    got = 0.75 if got == 0.5 else got\n', 'starter: the last check has a score with one decimal')
add(R2, "4 right answers of 5 questions: 0.8; got {got:.3f}\")\n        sys.exit(1)\n", "4 right answers of 5 questions: 0.8; got {got:.3f}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "counts twice: 0.5; got {got:.3f}\")\n        sys.exit(1)\n", "counts twice: 0.5; got {got:.3f}\")\n", 'starter: the second check reports and goes on')
add(R2, "on the way: 0.75; got {got:.3f}\")\n        sys.exit(1)\n", "on the way: 0.75; got {got:.3f}\")\n", 'starter: the last check reports and goes on')
add(R2, '        total += sum(results) / len(results)\n    return total / len(drawn)\n', '        total += sum(results) / len(results)\n    return total\n', 'starter: as shipped the accuracies are added and not divided')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-cluster-bootstrap.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
