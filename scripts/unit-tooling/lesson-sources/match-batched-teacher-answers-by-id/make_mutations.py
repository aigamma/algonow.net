"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/match-batched-teacher-answers-by-id/python/src/by_id')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'SIZE = 4 ', 'SIZE = 3 ', 'data: three tickets in a call')
add(S, 'ROUNDS = 3 ', 'ROUNDS = 1 ', 'data: no ticket is asked a second time')
add(S, 'SKIPS = {1: "t06"}', 'SKIPS = {1: "t07"}', 'data: the teacher leaves out another ticket')
add(S, 'PREFACE = {2: "Here are the labels:"}', 'PREFACE = {0: "Here are the labels:"}', 'data: another call begins with a line that is no answer')
add(S, '"t11": "refund"', '"t11": "other"', 'data: no shifted label is right by luck')
add(S, 'LABELS = ["billing", "login", "refund", "other"]', 'LABELS = ["billing", "login", "refund"]', 'data: one label fewer')

B = '''    out = []
    for start in range(0, len(items), size):
        out.append(items[start:start + size])
    return out
'''
add(S, B, B.replace('range(0, len(items), size)', 'range(0, len(items) - 1, size)'), 'batches: a last call of one item is lost')
add(S, B, B.replace('items[start:start + size]', 'items[start:start + size - 1]'), 'batches: the last item of every call is lost')
add(S, B, B.replace('range(0, len(items), size)', 'range(size, len(items), size)'), 'batches: the first call is lost')
add(S, B, B.replace('items[start:start + size]', 'items[start:start + size + 1]'), 'batches: every call takes the first ticket of the next one as well')

add(S, '        lines.append(f"{name}: {text}")\n    return "\\n".join(lines)', '        lines.append(text)\n    return "\\n".join(lines)', 'prompt: the tickets go in without their ids')
add(S, '    return "\\n".join(lines)', '    return " ".join(lines)', 'prompt: everything on one line')
add(S, 'its id, a colon, and the label."]', 'the label."]', 'prompt: the reply is not asked to carry ids')

T = '''    lines = []
    for name, text in batch:
        if SKIPS.get(call) == name:
            continue
        if with_ids:
            lines.append(f"{name}: {SAYS[name]}")
        else:
            lines.append(SAYS[name])
    if call in PREFACE:
        lines = [PREFACE[call]] + lines
    return lines
'''
add(S, T, T.replace('if SKIPS.get(call) == name:', 'if SKIPS.get(call) != name:'), 'teacher: every other ticket is left out')
add(S, T, T.replace('            continue\n', '            pass\n'), 'teacher: no ticket is left out')
add(S, T, T.replace('lines.append(f"{name}: {SAYS[name]}")', 'lines.append(f"{name}:{SAYS[name]}")'), 'teacher: no space after the colon')
add(S, T, T.replace('lines = [PREFACE[call]] + lines', 'lines = lines + [PREFACE[call]]'), 'teacher: the line that is no answer comes last')
add(S, T, T.replace('        if with_ids:\n', '        if not with_ids:\n'), 'teacher: ids when none are asked for')
add(S, T, T.replace('lines.append(SAYS[name])', 'lines.append(name)'), 'teacher: the id in place of the label')

A = '''    labels, call = {}, 0
    for batch in batches(tickets, SIZE):
        lines = teacher(batch, call, False)
        for (name, text), line in zip(batch, lines):
            labels[name] = line
        call += 1
    return labels, call
'''
add(S, A, A.replace('teacher(batch, call, False)', 'teacher(batch, call, True)'), 'as shipped: the lines are asked with ids and stored whole')
add(S, A, A.replace('zip(batch, lines)', 'zip(batch, lines[1:])'), 'as shipped: the first line of every reply is thrown away')
add(S, A, A.replace('zip(batch, lines)', 'zip(batch, lines, strict=True)'), 'as shipped: a reply with the wrong number of lines stops the run')
add(S, A, A.replace('        call += 1\n', ''), 'as shipped: every call is the first call')
add(S, A, A.replace('labels[name] = line', 'labels[text] = line'), 'as shipped: a label is stored under the text of its ticket')
add(S, A, A.replace('zip(batch, lines)', 'zip(batch, reversed(lines))'), 'as shipped: the lines are taken from the last one on')

R = '''    names = []
    for name, text in batch:
        names.append(name)
    found, strays = {}, 0
    for line in lines:
        name, colon, label = line.partition(": ")
        if name in names and name not in found and label in LABELS:
            found[name] = label
        else:
            strays += 1
    return found, strays
'''
add(S, R, R.replace('if name in names and name not in found and label in LABELS:', 'if name not in found and label in LABELS:'), 'read: an id of another call counts')
add(S, R, R.replace('if name in names and name not in found and label in LABELS:', 'if name in names and label in LABELS:'), 'read: of two lines for an id the last one counts')
add(S, R, R.replace('if name in names and name not in found and label in LABELS:', 'if name in names and name not in found:'), 'read: a label that is none of the labels counts')
add(S, R, R.replace('line.partition(": ")', 'line.partition(":")'), 'read: the space after the colon stays in the label')
add(S, R, R.replace('            strays += 1\n', '            strays += 0\n'), 'read: no line is counted as left out')
add(S, R, R.replace('found[name] = label', 'found[label] = name'), 'read: the id is stored under the label')
add(S, R, R.replace('        names.append(name)\n', '        names.append(text)\n'), 'read: the ids of the call are taken from the texts')
add(S, R, R.replace('    return found, strays\n', '    return found, len(lines)\n'), 'read: every line is counted as left out')

U = '''    labels = {}
    counts = {"calls": 0, "asked": 0, "strays": 0}
    waiting = list(tickets)
    for _ in range(ROUNDS):
        missing = []
        for batch in batches(waiting, SIZE):
            found, strays = read(batch, teacher(batch, counts["calls"], True))
            counts["calls"] += 1
            counts["asked"] += len(batch)
            counts["strays"] += strays
            labels.update(found)
            for ticket in batch:
                if ticket[0] not in found:
                    missing.append(ticket)
        waiting = missing
        if not waiting:
            break
    return labels, counts, waiting
'''
add(S, U, U.replace('teacher(batch, counts["calls"], True)', 'teacher(batch, counts["calls"], False)'), 'the rule: the teacher is asked without ids')
add(S, U, U.replace('            counts["calls"] += 1\n', ''), 'the rule: the calls are not counted')
add(S, U, U.replace('counts["asked"] += len(batch)', 'counts["asked"] += 1'), 'the rule: a call counts as one ticket asked')
add(S, U, U.replace('            counts["strays"] += strays\n', ''), 'the rule: the lines that were left out are not counted')
add(S, U, U.replace('labels.update(found)', 'labels = found'), 'the rule: only the labels of the last call are kept')
add(S, U, U.replace('                    missing.append(ticket)\n', '                    pass\n'), 'the rule: a ticket without a line is not asked again')
add(S, U, U.replace('        waiting = missing\n', ''), 'the rule: every round asks all tickets again')
add(S, U, U.replace('for _ in range(ROUNDS):', 'for _ in range(ROUNDS - 1):'), 'the rule: one round fewer')
add(S, U, U.replace('    return labels, counts, waiting\n', '    return labels, counts, []\n'), 'the rule: no ticket is ever given back')
add(S, U, U.replace('if ticket[0] not in found:', 'if ticket[0] in found:'), 'the rule: the tickets that got a label are asked again')
add(S, U, U.replace('for batch in batches(waiting, SIZE):', 'for batch in batches(waiting, 1):'), 'the rule: one ticket in a call')

W = '''    count = 0
    for name, label in labels.items():
        if label != SAYS[name]:
            count += 1
    return count
'''
add(S, W, W.replace('if label != SAYS[name]:', 'if label == SAYS[name]:'), 'wrong: the right labels are counted')
add(S, W, W.replace('count += 1', 'count += 2'), 'wrong: every wrong label counts twice')

add(S, 'for name, text in TICKETS[SIZE:]:', 'for name, text in TICKETS[SIZE + 1:]:', 'output: the table begins one ticket late')
add(S, "shipped.get(name, '(no label)')", "shipped.get(name, '(none)')", 'output: another word for a ticket without a label')
add(S, "{counts['asked'] - len(TICKETS)} ticket again", "{counts['asked']} ticket again", 'output: every ticket is counted as asked again')
add(S, 'print(prompt([TICKETS[5]]))', 'print(prompt([TICKETS[4]]))', 'output: the prompt of another ticket')
add(S, '{SAYS[name]:<17}', '{SAYS[name]:<16}', 'output: a column is one character narrower')
add(S, "and {wrong(shipped)} of the {len(shipped)} are not what the teacher said", "and {wrong(ruled)} of the {len(shipped)} are not what the teacher said", 'output: the wrong labels of the rule are given for what shipped')

A2 = 'practice_answer.py'
AN = '''    found, strays, dropped = {}, 0, []
    for line in lines:
        name, colon, label = line.partition(": ")
        if name not in names or label not in LABELS or name in dropped:
            strays += 1
        elif name not in found:
            found[name] = label
        elif found[name] != label:
            del found[name]
            dropped.append(name)
            strays += 2
        else:
            strays += 1
    return found, strays
'''
add(A2, AN, AN.replace('elif found[name] != label:', 'elif found[name] == label:'), 'answer: two lines with the same label are dropped, and two different ones kept')
add(A2, AN, AN.replace('            dropped.append(name)\n', ''), 'answer: a dropped id is forgotten')
add(A2, AN, AN.replace(' or name in dropped:', ':'), 'answer: a dropped id comes back with a third line')
add(A2, AN, AN.replace('            del found[name]\n', ''), 'answer: the first of two labels stays')
add(A2, AN, AN.replace('            strays += 2\n', '            strays += 1\n'), 'answer: the first line of a dropped id is not counted as left out')
add(A2, AN, AN.replace('if name not in names or label not in LABELS or name in dropped:', 'if name not in names or name in dropped:'), 'answer: a text that is no label counts as a second label')
add(A2, AN, AN.replace('        else:\n            strays += 1\n    return found, strays', '        else:\n            strays += 0\n    return found, strays'), 'answer: a line that repeats a label is not counted as left out')
add(A2, AN, AN.replace('if name not in names or label not in LABELS or name in dropped:', 'if label not in LABELS or name in dropped:'), 'answer: an id of another call counts')
PT = '''        if call in TWICE and TWICE[call][0] == name:
            lines.append(f"{name}: {TWICE[call][1]}")
        lines.append(f"{name}: {SAYS[name]}")
'''
add(A2, PT, PT.replace('if call in TWICE and TWICE[call][0] == name:', 'if call in TWICE and TWICE[call][0] != name:'), 'answer file: the teacher writes every other ticket twice')
add(A2, PT, '        lines.append(f"{name}: {SAYS[name]}")\n        if call in TWICE and TWICE[call][0] == name:\n            lines.append(f"{name}: {TWICE[call][1]}")\n', 'answer file: the slip comes after the label')
add(A2, 'TWICE = {0: ("t03", "billing")}', 'TWICE = {0: ("t03", "refund")}', 'answer file: the teacher writes the same label twice')
add(A2, '"t03": "refund", "t04": "other",', '"t03": "login", "t04": "other",', 'answer file: the teacher says another label about t03')
add(A2, 'TWICE = {0: ("t03", "billing")}', 'TWICE = {0: ("t03", "billing"), 2: ("t03", "billing")}', 'answer file: the teacher says two things again when it is asked again')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, 'if name in names and name not in found and label in LABELS:', 'if name in names and label in LABELS:', 'starter: as shipped the last of two lines counts')
add(ST, 'gets none; got {found}")\n        sys.exit(1)', 'gets none; got {found}")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '    if found != {"t01": "billing", "t04": "other"}:\n', '    if len(found) > 3:\n', 'starter: the first check lets a guess between two labels pass')
add(ST, '    if found != {"t03": "refund"}:\n', '    if "t03" not in found:\n', 'starter: the second check lets a label that came back pass')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
