"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/score-seen-and-unseen-test-questions-apart/python/src/seen_unseen')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
KE = '    kept = []\n    for sign in text.casefold():\n        if sign.isalnum() or sign.isspace():\n            kept.append(sign)\n    return " ".join("".join(kept).split())\n'
add(S, KE, KE.replace('text.casefold()', 'text'), 'key: capitals make another question')
add(S, KE, KE.replace('sign.isalnum() or sign.isspace()', 'sign.isalnum()'), 'key: the spaces are taken out too')
add(S, KE, KE.replace('sign.isalnum() or sign.isspace()', 'sign.isalpha() or sign.isspace()'), 'key: the digits are taken out')
add(S, KE, KE.replace('if sign.isalnum() or sign.isspace():', 'if not sign.isspace() or sign == " ":'), 'key: the punctuation stays, and tabs go')
add(S, KE, KE.replace('return " ".join("".join(kept).split())', 'return "".join(kept)'), 'key: two spaces make another question')
add(S, KE, KE.replace('return " ".join("".join(kept).split())', 'return "".join(kept).strip()'), 'key: only the spaces at the ends are taken off')
add(S, KE, KE.replace('" ".join("".join(kept).split())', '"".join("".join(kept).split())'), 'key: the words are run together')
add(S, KE, KE.replace('sign.isalnum() or sign.isspace()', 'sign.isalnum() or sign == " "'), 'key: a tab between two words runs them together')
KO = '    keys = set()\n    for question in questions:\n        keys.add(key(question))\n    return keys\n'
add(S, KO, KO.replace('keys.add(key(question))', 'keys.add(question)'), 'keys of: the questions as they are')
add(S, KO, KO.replace('for question in questions:', 'for question in questions[1:]:'), 'keys of: the first question is left out')
SP = '    known = keys_of(training)\n    seen = []\n    unseen = []\n    for question, right in test:\n        if key(question) in known:\n            seen.append((question, right))\n        else:\n            unseen.append((question, right))\n    return seen, unseen\n'
add(S, SP, SP.replace('if key(question) in known:', 'if question in known:'), 'split: the test question is looked up as it is')
add(S, SP, SP.replace('if key(question) in known:', 'if key(question) not in known:'), 'split: the two sides the other way round')
add(S, SP, SP.replace('return seen, unseen', 'return unseen, seen'), 'split: the two lists the other way round')
add(S, SP, SP.replace('seen.append((question, right))', 'seen.append((key(question), right))'), 'split: a seen question is returned as its key')
add(S, SP, SP.replace('unseen.append((question, right))', 'unseen.append((question, True))'), 'split: every unseen question counts as answered right')
add(S, SP, SP.replace('known = keys_of(training)', 'known = set(training)'), 'split: the training questions as they are')
add(S, SP, SP.replace('seen.append((question, right))', 'seen.append((question, right))\n            unseen.append((question, right))'), 'split: a seen question is on both sides')
add(S, SP, SP.replace('    for question, right in test:\n        if key(question) in known:', '    for question, right in test:\n        if right and key(question) in known:'), 'split: a seen question that is answered wrong counts as unseen')
CR = '        if right:\n            count += 1\n    return count\n'
add(S, CR, CR.replace('if right:', 'if not right:'), 'count right: the wrong answers are counted')
add(S, CR, CR.replace('    return count\n', '    return len(items)\n'), 'count right: every answer counts as right')
TO = '    if not items:\n        return "no questions"\n    return f"{count_right(items)} of {len(items)} right ({count_right(items) / len(items):.0%})"\n'
add(S, TO, TO.replace('.0%', '.1%'), 'told: one decimal in the share')
add(S, TO, TO.replace('{count_right(items) / len(items):.0%}', '{len(items) / len(TEST):.0%}'), 'told: the share of the test set in place of the share right')
add(S, TO, TO.replace('    if not items:\n        return "no questions"\n', '    if not items:\n        return "0 of 0 right (0%)"\n'), 'told: a share of nothing is given as 0 percent')
add(S, TO, TO.replace('{count_right(items)} of {len(items)} right', '{len(items) - count_right(items)} of {len(items)} wrong'), 'told: the wrong answers are told')
add(S, '    ("how do I rotate an API key", True),\n', '    ("how do I rotate the API key", True),\n', 'one test question of the input has another word')
add(S, '    ("Does the team plan include priority support?", False),\n', '    ("Does the team plan include priority support?", True),\n', 'one answer of the input is right')
add(S, '    "Can I export my data as CSV?",\n', '    "Can I export my data as JSON?",\n', 'one training question of the input is another question')
add(S, "        where = \"yes\" if key(question) in known else \"no\"\n", "        where = \"yes\" if question in TRAINING else \"no\"\n", 'the output compares the texts as they are')
add(S, "{'right' if right else 'wrong'}", "{'wrong' if right else 'right'}", 'the output names the answers the other way round')
add(S, '    print(f"seen in training:      {told(seen)}")\n    print(f"not seen:              {told(unseen)}")\n', '    print(f"seen in training:      {told(unseen)}")\n    print(f"not seen:              {told(seen)}")\n', 'the output gives the two scores under each other\'s name')
add(S, '    print(f"\\nas shipped, one score: {told(TEST)}")\n', '    print(f"\\nas shipped, one score: {told(unseen)}")\n', 'the output gives the unseen score as the one that shipped')

A = 'practice_answer.py'
AN = '    first = set(key(one).split())\n    second = set(key(other).split())\n    return len(first & second) / len(first | second)\n# --- answer ends ---'
add(A, AN, AN.replace('len(first | second)', 'len(first)'), 'answer: divided by the words of the first question')
add(A, AN, AN.replace('len(first | second)', 'max(len(first), len(second))'), 'answer: divided by the larger set')
add(A, AN, AN.replace('len(first & second) / len(first | second)', 'len(first | second) / max(1, len(first & second))'), 'answer: the two counts the other way round')
add(A, AN, AN.replace('first = set(key(one).split())', 'first = set(one.split())'), 'answer: the first question is taken as it is')
add(A, AN, AN.replace('second = set(key(other).split())', 'second = set(key(other))'), 'answer: the letters of the second question in place of its words')
add(A, AN, AN.replace('len(first & second) / len(first | second)', 'len(first & second) / (len(first) + len(second))'), 'answer: divided by the two counts added up')
add(A, '        if most_alike(question, training) >= LIMIT:\n', '        if most_alike(question, training) > LIMIT + 0.05:\n', 'answer: split wants more than the limit')
add(A, '        best = max(best, overlap(question, other))\n', '        best = min(best, overlap(question, other))\n', 'answer: the lowest overlap is taken')
add(A, '        best = max(best, overlap(question, other))\n', '        best = overlap(question, other)\n', 'answer: the overlap with the last training question is taken')
add(A, 'LIMIT = 0.7 ', 'LIMIT = 0.75 ', 'answer: the limit is higher')
add(A, '    ("What happens when my trial ends?", True),\n', '    ("What happens when my trial ends?", False),\n', 'answer: one answer of the input is wrong')
add(A, "{most_alike(question, TRAINING):<9.2f}", "{most_alike(question, TRAINING):<9.1f}", 'answer: the output prints one decimal for the overlap')

R2 = 'starter.py'
add(R2, '    if got != 1.0:\n', '    if got == 1.0:\n', 'starter: the first check is turned around')
add(R2, '    if got != 0.625:\n', '    if got == 0.625:\n', 'starter: the second check is turned around')
add(R2, '    if got != 0.5:\n', '    if got == 0.5:\n', 'starter: the last check is turned around')
add(R2, '    got = overlap("Does the plan include seats?", "How many seats does the team plan include?")\n', '    got = overlap("How many seats does the team plan include?", "Does the plan include seats?")\n    got = 0.625 if got == 1.0 else got\n', 'starter: the second check forgives a share of the words of one question')
add(R2, '    got = overlap("add a workspace", "delete a workspace")\n    if got != 0.5:\n', '    got = overlap("add a workspace", "add a workspace now")\n    if got != 0.75:\n', 'starter: the last check has one set inside the other')
add(R2, '    got = overlap("Does the free plan include the audit logs?", "Does the free plan include audit logs?")\n', '    got = overlap("Does the free plan include audit logs?", "does the free plan include audit logs")\n', 'starter: the first check has two questions with one key')
add(R2, "so the overlap is 1.0; got {got!r}\")\n        sys.exit(1)\n", "so the overlap is 1.0; got {got!r}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "which is 0.625; got {got!r}\")\n        sys.exit(1)\n", "which is 0.625; got {got!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "which is 0.5; got {got!r}\")\n        sys.exit(1)\n", "which is 0.5; got {got!r}\")\n", 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-seen-unseen.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
