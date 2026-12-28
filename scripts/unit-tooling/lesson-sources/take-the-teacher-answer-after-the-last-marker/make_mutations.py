"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/take-the-teacher-answer-after-the-last-marker/python/src/answer_marker')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
P = '    before, marker, after = output.partition(MARKER)\n    if marker == "":\n        return output.strip()\n    return after.strip()\n'
add(S, P, P.replace('output.partition(MARKER)', 'output.rpartition(MARKER)'), 'as shipped: the last marker is taken')
add(S, P, P.replace('        return output.strip()\n', '        return ""\n'), 'as shipped: an output without a marker gets an empty label')
add(S, P, P.replace('    return after.strip()\n', '    return after\n'), 'as shipped: the spaces around the label are kept')
add(S, P, P.replace('    return after.strip()\n', '    return after.strip().lower()\n'), 'as shipped: the label is put in lower case')
add(S, P, P.replace('    return after.strip()\n', '    return after.strip(" .\\n")\n'), 'as shipped: full stops are removed')
add(S, P, P.replace('        return output.strip()\n', '        return output\n'), 'as shipped: an output without a marker is kept with its spaces')
C = '    return after.strip(" .\\n").lower()\n\n\ndef read('
add(S, C, C.replace('after.strip(" .\\n").lower()', 'after.strip().lower()'), 'clean: a full stop stays')
add(S, C, C.replace('after.strip(" .\\n").lower()', 'after.strip(" .\\n")'), 'clean: capitals stay')
add(S, C, C.replace('after.strip(" .\\n").lower()', 'after.strip(" .").lower()'), 'clean: line ends stay')
add(S, C, C.replace('after.strip(" .\\n").lower()', 'after.strip(".\\n").lower()'), 'clean: spaces stay')
add(S, C, C.replace('after.strip(" .\\n").lower()', 'after.replace(".", "").strip().lower()'), 'clean: full stops inside the answer are removed as well')
add(S, C, C.replace('after.strip(" .\\n").lower()', 'after.strip(" .\\n!*").lower()'), 'clean: other signs are removed as well')
add(S, C, C.replace('after.strip(" .\\n").lower()', 'after.lstrip(" .\\n").lower()'), 'clean: only the start is cleaned')
R = '    before, marker, after = output.rpartition(MARKER)\n    if marker == "":\n        return None, "no marker"\n    label = clean(after)\n    if label not in labels:\n        return None, "not a label"\n    return label, None\n'
add(S, R, R.replace('output.rpartition(MARKER)', 'output.partition(MARKER)'), 'read: the first marker is taken')
add(S, R, R.replace('    if marker == "":\n        return None, "no marker"\n', ''), 'read: an output without a marker is not looked for')
add(S, R, R.replace('    if label not in labels:\n        return None, "not a label"\n', ''), 'read: whatever follows the marker is kept')
add(S, R, R.replace('label = clean(after)', 'label = after.strip()'), 'read: the answer is not cleaned')
add(S, R, R.replace('label = clean(after)', 'label = clean(before)'), 'read: what stands before the marker is taken')
add(S, R, R.replace('return None, "not a label"', 'return None, "no marker"'), 'read: the reason is always that there is no marker')
add(S, R, R.replace('return None, "no marker"', 'return None, "not a label"'), 'read: the reason is always that it is not a label')
add(S, R, R.replace('    return label, None\n', '    return label, "kept"\n'), 'read: a kept label has a reason as well')
add(S, R, R.replace('if label not in labels:', 'if label not in LABELS:'), 'read: the labels of the lesson are used whatever is handed in')
add(S, R, R.replace('if marker == "":', 'if before == "":'), 'read: an output that begins with the marker is taken for one without')
K = '        label, reason = read(output, labels)\n        if label is None:\n            rejected.append((ticket, reason))\n        else:\n            kept.append((ticket, label))\n'
add(S, K, K.replace('if label is None:', 'if reason is None:'), 'collect: the two lists are swapped')
add(S, K, K.replace('rejected.append((ticket, reason))', 'rejected.append((ticket, label))'), 'collect: the rejected pairs carry no reason')
add(S, K, K.replace('kept.append((ticket, label))', 'kept.append((label, ticket))'), 'collect: the kept pairs are the other way round')
add(S, K, K.replace('            rejected.append((ticket, reason))\n', '            rejected.append((ticket, reason))\n            kept.append((ticket, reason))\n'), 'collect: a rejected output is kept as well, with its reason as label')
add(S, K, K.replace('rejected.append((ticket, reason))', 'rejected.insert(0, (ticket, reason))'), 'collect: the rejected pairs in the opposite order')
H = '    text = text.replace("\\n", " / ")\n    if len(text) > width:\n        return text[:width - 3] + "..."\n    return text\n'
add(S, H, H.replace('if len(text) > width:', 'if len(text) >= width:'), 'short: a text of exactly the width is cut')
add(S, H, H.replace('text[:width - 3] + "..."', 'text[:width] + "..."'), 'short: the cut text is three places too long')
add(S, H, H.replace('text.replace("\\n", " / ")', 'text.replace("\\n", " ")'), 'short: a line end becomes a space')
add(S, '    kept, rejected = collect(OUTPUTS, LABELS)\n    labels = dict(kept)\n', '    kept, rejected = collect(OUTPUTS[:11], LABELS)\n    labels = dict(kept)\n', 'the output leaves the last output out of the rule')
add(S, '{short(shipped[-1], 31):<34}', '{short(shipped[-1], 28):<34}', 'the output cuts the shipped label shorter')
add(S, '        if label in LABELS:\n            known += 1\n', '        if label.lower() in LABELS:\n            known += 1\n', 'the output counts a shipped label as known whatever its case')
add(S, '{len(set(shipped))} different labels', '{len(shipped)} different labels', 'the output counts every shipped example as a different label')
add(S, '{len(set(labels.values()))} different labels', '{len(labels)} different labels', 'the output counts every kept example as a different label')
add(S, '    ("t11", "The customer wants to close the account and to have all data deleted.\\nAnswer: ACCOUNT"),', '    ("t11", "The customer wants to close the account and to have all data deleted.\\nAnswer: account"),', 'one output of the input has its label in small letters')
add(S, 'MARKER = "Answer:"\n', 'MARKER = "Answer"\n', 'the marker has no colon')

A = 'practice_answer.py'
V = '    lines = after.strip().splitlines()\n    if not lines:\n        return ""\n    return lines[0].strip(" .").lower()\n# --- answer ends ---'
add(A, V, V.replace('lines = after.strip().splitlines()', 'lines = after.splitlines()'), 'answer: the first line is taken as it stands, empty or not')
add(A, V, V.replace('    if not lines:\n        return ""\n', ''), 'answer: a line is expected to be there')
add(A, V, V.replace('lines[0].strip(" .").lower()', 'lines[0].strip(" .")'), 'answer: capitals stay')
add(A, V, V.replace('lines[0].strip(" .").lower()', 'lines[0].strip().lower()'), 'answer: a full stop stays')
add(A, V, V.replace('lines[0].strip(" .").lower()', 'lines[-1].strip(" .").lower()'), 'answer: the last line is taken')
add(A, V, V.replace('        return ""\n', '        return "refund"\n'), 'answer: nothing after the marker is taken for a refund')
add(A, V, V.replace('lines = after.strip().splitlines()', 'lines = after.strip().split()'), 'answer: the first word is taken and not the first line')
add(A, '    outputs = OUTPUTS + MORE\n', '    outputs = OUTPUTS\n', 'answer: the three new outputs are left out')
add(A, '    for ticket, label in kept[-2:]:\n', '    for ticket, label in kept[-3:]:\n', 'answer: the output lists three kept examples')
add(A, '    ("t15", "The customer asks how to pay by bank transfer.\\nAnswer:\\n"),', '    ("t15", "The customer asks how to pay by bank transfer.\\nAnswer:\\nrefund"),', 'answer: the last new output has an answer')

R2 = 'starter.py'
add(R2, '    if got != "refund":\n', '    if got == "refund":\n', 'starter: the first check is turned around')
add(R2, '    if got != "exchange":\n', '    if got == "exchange":\n', 'starter: the second check is turned around')
add(R2, '    if got != ["", ""]:\n', '    if got == ["", ""]:\n', 'starter: the third check is turned around')
add(R2, '    if got != "account":\n', '    if got == "account":\n', 'starter: the last check is turned around')
add(R2, '        got = clean("\\n\\nexchange\\nI am fairly sure.")\n', '        got = clean("exchange\\nI am fairly sure.")\n', 'starter: the second check has its answer on the first line')
add(R2, '        got = [clean(""), clean(" \\n ")]\n', '        got = [clean("."), clean(" . ")]\n', 'starter: the third check has a full stop after the marker')
add(R2, '    got = clean(" Account. ")\n', '    got = clean(" account ")\n', 'starter: the last check has no full stop and no capital')
add(R2, "'refund' is wanted; got {got!r}\")\n        sys.exit(1)\n", "'refund' is wanted; got {got!r}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, 'the first line that holds any text is wanted; got {got!r}")\n        sys.exit(1)\n', 'the first line that holds any text is wanted; got {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, 'give back the empty text, and not an error")\n        sys.exit(1)\n', 'give back the empty text, and not an error")\n        got = ["", ""]\n', 'starter: the third check reports an error and goes on')
add(R2, 'the empty text is wanted; got {got!r}")\n        sys.exit(1)\n', 'the empty text is wanted; got {got!r}")\n', 'starter: the third check reports a wrong text and goes on')
add(R2, "'account' is wanted; got {got!r}\")\n        sys.exit(1)\n", "'account' is wanted; got {got!r}\")\n", 'starter: the last check reports and goes on')
add(R2, '    lower case."""\n    return after.strip(" .\\n").lower()\n', '    lower case."""\n    return after.strip(" .\\n")\n', 'starter: as shipped, capitals stay')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-answer-marker.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
