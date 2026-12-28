"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/notice-a-changed-teacher-with-a-canary-set/python/src/canary_set')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '    return name == NAME\n', '    return name.startswith(NAME)\n', 'as shipped: a name that begins like the old one passes')
add(S, '    return name == NAME\n', '    return name.lower() == NAME\n', 'as shipped: capital letters in the name do not count')
add(S, '    return name == NAME\n', '    return True\n', 'as shipped: nothing is checked at all')
SA = '''    count = 0
    for old, new in zip(before, now, strict=True):
        if old == new:
            count += 1
    return count
'''
add(S, SA, SA.replace('zip(before, now, strict=True)', 'zip(before, now)'), 'same: zip stops at the shorter list without a word')
add(S, SA, SA.replace('if old == new:', 'if old != new:'), 'same: the labels that differ are counted')
add(S, SA, SA.replace('    count = 0\n', '    count = 1\n'), 'same: the count begins at one')
add(S, SA, SA.replace('if old == new:', 'if new in before:'), 'same: a label counts when it stands anywhere in the list of the start')
add(S, SA, SA.replace('            count += 1\n', '            count += 1\n            break\n'), 'same: the count stops at the first same label')
add(S, SA, SA.replace('    return count\n', '    return count / max(len(before), 1)\n'), 'same: a share comes back in place of a count')
GO = '''    if not before:
        raise ValueError("the canary set is empty")
    return same(before, now) / len(before) >= limit
'''
add(S, GO, GO.replace('>= limit', '> limit'), 'goes on: exactly at the limit the run stops')
add(S, GO, GO.replace('/ len(before) >= limit', '/ len(before) <= limit'), 'goes on: the comparison is turned around')
add(S, GO, GO.replace('same(before, now) / len(before) >= limit', 'same(before, now) >= limit'), 'goes on: the count is compared with the limit, and not the share')
add(S, GO, GO.replace('    if not before:\n        raise ValueError("the canary set is empty")\n', ''), 'goes on: an empty canary is divided by zero')
add(S, GO, GO.replace('    if not before:\n        raise ValueError("the canary set is empty")\n', '    if not before:\n        return True\n'), 'goes on: with an empty canary the run goes on')
add(S, GO, GO.replace('"the canary set is empty"', '"no canary"'), 'goes on: the error has another message')
add(S, GO, GO.replace('/ len(before) >= limit', '/ (len(before) - 1) >= limit'), 'goes on: the share is taken of one ticket fewer')
add(S, 'LIMIT = 0.8 ', 'LIMIT = 0.95 ', 'the limit of the input is 0.95')
add(S, 'LIMIT = 0.8 ', 'LIMIT = 0.5 ', 'the limit of the input is 0.5')
add(S, 'NAME = "teacher-large"\n', 'NAME = "teacher-small"\n', 'the name at the start is another one')
add(S, '''    ("tuesday", "teacher-large", ["refund", "billing", "login", "refund", "order",
                                  "billing", "refund", "billing", "order", "refund"]),''', '''    ("tuesday", "teacher-large", ["refund", "billing", "login", "refund", "order",
                                  "login", "refund", "billing", "order", "refund"]),''', 'on tuesday no label differs')
add(S, '''          "login", "refund", "billing", "order", "refund"]\nPARTS''', '''          "login", "refund", "billing", "order", "order"]\nPARTS''', 'the last canary label of the start is another one')
add(S, '        was = "go" if same_name(name) else "stop"\n', '        was = "go" if goes_on(CANARY, labels, LIMIT) else "stop"\n', 'the output prints the decision of the rule in the column as shipped')
add(S, '        now = "go" if goes_on(CANARY, labels, LIMIT) else "stop"\n', '        now = "go" if same_name(name) else "stop"\n', 'the output prints the decision as shipped in the column of the rule')
add(S, '        count = f"{same(CANARY, labels)} of {len(CANARY)}"\n', '        count = f"{len(CANARY) - same(CANARY, labels)} of {len(CANARY)}"\n', 'the output prints the count of the labels that differ')
add(S, '        if now == "stop" and stopped is None:\n            stopped = day\n', '        if now == "stop":\n            stopped = day\n', 'the output names the last part with a stop')
add(S, '        if stopped is None:\n            ran.append(day)\n', '        ran.append(day)\n', 'the output counts every part as run by the rule')
add(S, '        if was == "go" and now == "stop":\n            late += 1\n', '        if now == "stop":\n            late += 2\n', 'the output counts each late part twice')
add(S, '    for day, name, labels in PARTS:\n        was', '    for day, name, labels in reversed(PARTS):\n        was', 'the output goes through the parts from the last one')

A = 'practice_answer.py'
AN = '''    counts = {}
    for old, new in zip(before, now, strict=True):
        if old != new:
            counts[(old, new)] = counts.get((old, new), 0) + 1
    return counts
# --- answer ends ---'''
add(A, AN, AN.replace('counts[(old, new)] = counts.get((old, new), 0) + 1', 'counts[(new, old)] = counts.get((new, old), 0) + 1'), 'answer: the new label stands first in the pair')
add(A, AN, AN.replace('        if old != new:\n            counts[(old, new)] = counts.get((old, new), 0) + 1', '        counts[(old, new)] = counts.get((old, new), 0) + 1'), 'answer: the labels that stayed are counted too')
add(A, AN, AN.replace('counts.get((old, new), 0) + 1', '1'), 'answer: every pair has a count of one')
add(A, AN, AN.replace('counts[(old, new)] = counts.get((old, new), 0) + 1', 'counts[old] = counts.get(old, 0) + 1'), 'answer: the count is by the old label, as shipped')
add(A, AN, AN.replace('zip(before, now, strict=True)', 'zip(before, now)'), 'answer: zip stops at the shorter list without a word')
add(A, AN, AN.replace('counts.get((old, new), 0) + 1', 'counts.get((old, new), 1) + 1'), 'answer: a new pair begins at two')
add(A, AN, AN.replace('if old != new:', 'if old != new and new != "order":'), 'answer: a label that became order is left out')
add(A, '         "login", "billing", "billing", "order", "refund"]\n', '         "login", "billing", "billing", "order", "billing"]\n', 'answer: one more refund ticket of the input is under billing')
add(A, "sorted(counts.items(), key=lambda item: -item[1])", "sorted(counts.items(), key=lambda item: item[1])", 'answer: the output lists the rarest pair first')
add(A, '    changed = sum(counts.values())\n', '    changed = len(counts)\n', 'answer: the output counts the pairs, and not the tickets')
add(A, '        print(f"{old:<9}{new:<9}{count}")\n', '        print(f"{new:<9}{old:<9}{count}")\n', 'answer: the output puts the two labels the other way round')

R2 = 'starter.py'
add(R2, '    if len(got) != 2:\n', '    if len(got) == 2:\n', 'starter: the first check is turned around')
add(R2, '    if len(got) != 1:\n', '    if len(got) == 1:\n', 'starter: the second check is turned around')
add(R2, '    if got != {("refund", "billing"): 1}:\n', '    if got == {("refund", "billing"): 1}:\n', 'starter: the last check is turned around')
add(R2, '    got = moved(["refund", "refund"], ["billing", "order"])\n', '    got = moved(["refund", "login"], ["billing", "order"])\n', 'starter: the first check has two old labels')
add(R2, '    got = moved(["refund", "login"], ["refund", "order"])\n', '    got = moved(["refund", "login"], ["billing", "order"])\n    got = dict(list(got.items())[:1])\n', 'starter: the second check has no label that stayed')
add(R2, '    got = moved(["refund"], ["billing"])\n    if got != {("refund", "billing"): 1}:\n', '    got = moved(["refund"], ["billing"])\n    if len(got) != 1:\n', 'starter: the last check asks only for one entry')
add(R2, "makes two entries: 2; got {len(got)}\")\n        sys.exit(1)\n", "makes two entries: 2; got {len(got)}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "is not counted: 1 entry; got {len(got)}\")\n        sys.exit(1)\n", "is not counted: 1 entry; got {len(got)}\")\n", 'starter: the second check reports and goes on')
add(R2, "and then what it became; got {got!r}\")\n        sys.exit(1)\n", "and then what it became; got {got!r}\")\n", 'starter: the last check reports and goes on')
add(R2, '            counts[old] = counts.get(old, 0) + 1\n', '            counts[new] = counts.get(new, 0) + 1\n', 'starter: as shipped the count is by the new label')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-canary-set.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
