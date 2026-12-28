import json, pathlib
pkg = pathlib.Path('scenarios/gold-labels-win-over-teacher-labels/python/src/gold_first')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '    return {**gold, **teacher}\n', '    return {**teacher, **gold}\n', 'what shipped is no longer what shipped')
add(S, '    return {**gold, **teacher}\n', '    return dict(teacher)\n', 'as shipped, a ticket with a gold label only is lost')
add(S, '    return {**gold, **teacher}\n', '    return gold\n', 'as shipped, the gold labels themselves are returned')
T_LOOP = '    for ticket, label in teacher.items():\n        labels[ticket] = (label, "teacher")\n'
G_LOOP = '    for ticket, label in gold.items():\n        labels[ticket] = (label, "gold")\n'
add(S, T_LOOP + G_LOOP, G_LOOP + T_LOOP, 'the teacher is written over gold')
add(S, T_LOOP, T_LOOP.replace('"teacher")', '"gold")'), 'every label is said to be gold')
add(S, G_LOOP, G_LOOP.replace('"gold")', '"teacher")'), 'every label is said to be the teacher\'s')
add(S, G_LOOP, G_LOOP.replace('labels[ticket] = (label, "gold")', 'labels.setdefault(ticket, (label, "gold"))'), 'a gold label does not replace the teacher\'s')
add(S, G_LOOP, G_LOOP.replace('labels[ticket] = (label, "gold")', 'labels[ticket] = (labels.get(ticket, (label, ""))[0], "gold")'), 'the teacher\'s label with the source gold')
add(S, G_LOOP, '', 'the gold labels are not merged at all')
add(S, T_LOOP, '', 'the teacher\'s labels are not merged at all')
add(S, G_LOOP, G_LOOP.replace('for ticket, label in gold.items():', 'for ticket, label in gold.items():\n        if ticket not in teacher:\n            continue'), 'a ticket with a gold label only is left out')
add(S, T_LOOP, T_LOOP.replace('labels[ticket] = (label, "teacher")', 'labels[ticket] = [label, "teacher"]'), 'an entry is a list, not a tuple')
D = '        if ticket in teacher and teacher[ticket] != label:\n            found.append((ticket, label, teacher[ticket]))\n'
add(S, D, D.replace('!= label', '== label'), 'agreements are listed as disagreements')
add(S, D, D.replace('(ticket, label, teacher[ticket])', '(ticket, teacher[ticket], label)'), 'the two labels of a disagreement are swapped')
add(S, D, D.replace('ticket in teacher and teacher[ticket] != label', 'teacher.get(ticket) != label'), 'a ticket that the teacher did not label is a disagreement')
add(S, D, D.replace('found.append((ticket, label, teacher[ticket]))', 'found.append(ticket)'), 'only the ticket of a disagreement is kept')
add(S, '    found = []\n    for ticket, label in gold.items():\n', '    found = []\n    for ticket, label in sorted(gold.items()):\n', 'the disagreements are sorted, not in the order of the gold labels')
add(S, '    return found\n', '    return found[:1]\n', 'only the first disagreement is returned')
add(S, '        if ticket in GOLD and shipped[ticket] == GOLD[ticket]:\n            kept += 1\n', '        if ticket in GOLD:\n            kept += 1\n', 'every gold ticket counts as kept in the output')
add(S, '        if ticket in GOLD and shipped[ticket] != GOLD[ticket]:\n', '        if ticket in GOLD and shipped[ticket] == GOLD[ticket]:\n', 'the note marks the labels that were kept')
add(S, "{TEACHER.get(ticket, '-'):<10}", "{TEACHER.get(ticket, '?'):<10}", 'a missing teacher label is shown as a question mark')
add(S, '        if ticket in TEACHER:\n            both += 1\n', '        both += 1\n', 'every gold ticket counts as labeled by both')
add(S, '        if source == "gold":\n            from_gold += 1\n', '        if source == "teacher":\n            from_gold += 1\n', 'the sources are counted the wrong way round')
# (sorted(shipped) in place of sorted(labels) is the same list: both tables hold every ticket, which a test pins)
add(S, '    for ticket in sorted(labels):\n', '    for ticket in sorted(TEACHER):\n', 'the ticket with a gold label only is not printed')

A = 'practice_answer.py'
P = '        if ticket in held_out:\n            continue\n        table[ticket] = entry\n'
add(A, P, P.replace('if ticket in held_out:', 'if ticket not in held_out:'), 'answer: only the held out tickets are kept')
add(A, P, P.replace('            continue\n', '            pass\n'), 'answer: nothing is left out')
add(A, P, P.replace('table[ticket] = entry', 'table[ticket] = entry[0]'), 'answer: the label without its source')
add(A, P, P.replace('if ticket in held_out:', 'if ticket in held_out and ticket in gold:'), 'answer: only gold tickets can be held out')
add(A, '    for ticket, entry in merged(gold, teacher).items():\n        if ticket in held_out:\n', '    for ticket, entry in merged(teacher, gold).items():\n        if ticket in held_out:\n', 'answer: the two sources are swapped')
add(A, '    for ticket, entry in merged(gold, teacher).items():\n        if ticket in held_out:\n', '    for ticket, entry in merged(gold, teacher).items():\n        gold.pop(ticket, None)\n        if ticket in held_out:\n', 'answer: the gold labels that came in are emptied')
add(A, '    return " ".join(sorted(tickets)) or "none"\n', '    return " ".join(tickets) or "none"\n', 'answer: a set is printed in the order it happens to have')
add(A, '    return " ".join(sorted(tickets)) or "none"\n', '    return ", ".join(sorted(tickets)) or "none"\n', 'answer: tickets are joined with commas')
add(A, '        if source == "gold":\n            from_gold += 1\n', '        if source != "gold":\n            from_gold += 1\n', 'answer: the sources are counted the wrong way round in the output')
add(A, '        labels[ticket] = (label, "gold")\n', '        labels.setdefault(ticket, (label, "gold"))\n', 'answer: its own merge lets the teacher win')
add(A, 'HELD_OUT = {"t05", "t07"} ', 'HELD_OUT = {"t05", "t09"} ', 'answer: other tickets are held out')

T = 'starter.py'
add(T, '        if ticket in table:\n            inside.append(ticket)\n', '        if ticket not in table:\n            inside.append(ticket)\n', 'starter: the first check is turned around')
add(T, '    for ticket in HELD_OUT:\n        if ticket in table:\n', '    for ticket in ["t05"]:\n        if ticket in table:\n', 'starter: the first check looks at one of the two tickets')
add(T, '    if listed(table) != "t01 t02 t03 t04 t06 t08 t09 t10 t11":\n', '    if listed(table) == "t01 t02 t03 t04 t06 t08 t09 t10 t11":\n', 'starter: the second check is turned around')
add(T, '    if listed(table) != "t01 t02 t03 t04 t06 t08 t09 t10 t11":\n', '    if len(table) > 9:\n', 'starter: the second check only counts')
add(T, '(("refund", "gold"), ("chargeback", "gold"), ("refund", "teacher")):\n', '(("billing", "teacher"), ("chargeback", "teacher"), ("refund", "teacher")):\n', 'starter: the third check expects the teacher\'s labels')
add(T, '    if (table["t09"], table["t11"], table["t01"]) != (', '    if (table["t11"], table["t11"], table["t01"]) != (', 'starter: the third check does not look at t09')
add(T, ') != (5, 10, merged(GOLD, TEACHER)):\n', ') == (5, 10, merged(GOLD, TEACHER)):\n', 'starter: the fourth check is turned around')
add(T, '    if (len(GOLD), len(TEACHER), training_table(GOLD, TEACHER, set())) != (5, 10, merged(GOLD, TEACHER)):\n', '    if (len(GOLD), len(TEACHER)) != (5, 10):\n', 'starter: the fourth check does not try an empty set')
add(T, '    if (len(GOLD), len(TEACHER), training_table(GOLD, TEACHER, set())) != (5, 10, merged(GOLD, TEACHER)):\n', '    if training_table(GOLD, TEACHER, set()) != merged(GOLD, TEACHER):\n', 'starter: the fourth check does not count the labels that came in')
add(T, '    return merged(gold, teacher)\n\n\ndef listed(', '    return {}\n\n\ndef listed(', 'starter: the stub returns an empty table')
out = pathlib.Path(r'C:/Users/eric/AppData/Local/Temp/claude/s/827649917190/scratchpad/mut-gold-first.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written')
