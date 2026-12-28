"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/ask-the-teacher-twice-for-a-floor-on-its-errors/python/src/ask_twice')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, 'FIRST = [\n    "billing", "billing", "billing", "access", "bug",\n    "billing", "billing", "access", "bug", "billing",\n', 'FIRST = [\n    "billing", "billing", "billing", "access", "bug",\n    "refund", "billing", "access", "bug", "billing",\n', 'data: the sixth ticket gets the same label twice')
add(S, '    "refund", "billing", "bug", "bug", "billing",\n', '    "refund", "billing", "access", "bug", "billing",\n', 'data: the eighth ticket gets the same label twice')
add(S, 'BY_HAND = [\n    "billing", "billing", "refund", "access", "bug",\n', 'BY_HAND = [\n    "billing", "billing", "billing", "access", "bug",\n', 'data: the third ticket is a billing ticket by hand')
add(S, '    "refund", "access", "billing", "bug", "billing",\n]\n\n\ndef differing', '    "refund", "access", "refund", "bug", "billing",\n]\n\n\ndef differing', 'data: the eighteenth ticket is a refund ticket by hand')
add(S, '    "billing", "access", "refund", "access", "billing",\n    "billing", "access", "billing", "bug", "billing",\n]\nBY_HAND', '    "billing", "access", "refund", "bug", "billing",\n    "billing", "access", "billing", "bug", "billing",\n]\nBY_HAND', 'data: a fourth ticket differs, between access and bug')

# ---- differing
D = '''    count = 0
    for one, two in zip(first, second, strict=True):
        if one != two:
            count += 1
    return count
'''
add(S, D, D.replace('if one != two:', 'if one == two:'), 'differing: the tickets with the same label twice are counted')
add(S, D, D.replace('count += 1', 'count += 2'), 'differing: both labels of a ticket are counted')
add(S, D, D.replace(', strict=True', ''), 'differing: two askings of different lengths are compared as far as the shorter goes')
add(S, D, D.replace('    count = 0\n', '    count = 1\n'), 'differing: the count begins at one')
add(S, D, D.replace('if one != two:', 'if one.lower() != two.lower():'), 'differing: capital letters are not looked at')

# ---- what shipped, and the rule
add(S, '    return (len(first) - differing(first, second)) / len(first)\n', '    return differing(first, second) / len(first)\n', 'as shipped: the share of tickets that differ')
add(S, '    return (len(first) - differing(first, second)) / len(first)\n', '    return (len(first) - differing(first, second)) / (len(first) + len(second))\n', 'as shipped: of the labels of both askings')
add(S, '    return (len(first) - differing(first, second)) / len(first)\n', '    return 1 - differing(first, second) / (2 * len(first))\n', 'as shipped: one less the floor')
add(S, '    return differing(first, second) / (len(first) + len(second))\n', '    return differing(first, second) / len(first)\n', 'the rule: of the tickets and not of the labels')
add(S, '    return differing(first, second) / (len(first) + len(second))\n', '    return 2 * differing(first, second) / (len(first) + len(second))\n', 'the rule: both labels of a ticket that differs are taken for wrong')
add(S, '    return differing(first, second) / (len(first) + len(second))\n', '    return (len(first) - differing(first, second)) / (len(first) + len(second))\n', 'the rule: the tickets with the same label twice')

# ---- the pairs
add(S, '    return (-count, pair)\n', '    return (count, pair)\n', 'by_count: the smallest count first')
add(S, '    return (-count, pair)\n', '    return (-count,)\n', 'by_count: equal counts stay as they came')
add(S, '    return (-count, pair)\n', '    return (pair, -count)\n', 'by_count: by name before the count')
W = '''    counts = {}
    for one, two in zip(first, second, strict=True):
        if one != two:
            pair = tuple(sorted((one, two)))
            counts[pair] = counts.get(pair, 0) + 1
    return sorted(counts.items(), key=by_count)
'''
add(S, W, W.replace('        if one != two:\n            pair = tuple(sorted((one, two)))\n            counts[pair] = counts.get(pair, 0) + 1\n', '        pair = tuple(sorted((one, two)))\n        counts[pair] = counts.get(pair, 0) + 1\n'), 'wavering: a label that comes twice is a pair too')
add(S, W, W.replace('pair = tuple(sorted((one, two)))', 'pair = (one, two)'), 'wavering: a pair in the order of the askings')
add(S, W, W.replace('counts.get(pair, 0) + 1', 'counts.get(pair, 1) + 1'), 'wavering: a pair counts two the first time')
add(S, W, W.replace('counts[pair] = counts.get(pair, 0) + 1', 'counts[pair] = 1'), 'wavering: every pair counts one')
add(S, W, W.replace('return sorted(counts.items(), key=by_count)', 'return list(counts.items())'), 'wavering: the pairs as they came')
add(S, W, W.replace('return sorted(counts.items(), key=by_count)', 'return sorted(counts.items())'), 'wavering: the pairs by name')
add(S, W, W.replace(', strict=True', ''), 'wavering: two askings of different lengths are compared as far as the shorter goes')
add(S, W, W.replace('if one != two:', 'if one.lower() != two.lower():'), 'wavering: labels that differ by a capital letter are no pair')
add(S, '        parts.append(f"{one} and {two} ({count})")\n', '        parts.append(f"{one}, {two} ({count})")\n', 'told: a comma between the labels of a pair')
add(S, '        parts.append(f"{one} and {two} ({count})")\n', '        parts.append(f"{one} and {two}: {count}")\n', 'told: the count after a colon')
add(S, '    return ", ".join(parts)\n', '    return "; ".join(parts)\n', 'told: a semicolon between two pairs')

# ---- against the labels by hand
add(S, '        if label != true:\n', '        if label == true:\n', 'wrong: the right labels are counted')
add(S, '        if label != true:\n', '        if label.lower() != true.lower():\n', 'wrong: a label with another capital letter counts as right')
add(S, '    for label, true in zip(labels, by_hand, strict=True):\n', '    for label, true in zip(labels, by_hand):\n', 'wrong: labels with no label by hand are left out')
add(S, '        if one == two and one != true:\n', '        if one == two:\n', 'hidden: every ticket with the same label twice')
add(S, '        if one == two and one != true:\n', '        if one != true:\n', 'hidden: every ticket whose first label is wrong')
add(S, '        if one == two and one != true:\n', '        if one == two or one != true:\n', 'hidden: the same label twice, or a wrong first one')
add(S, '        if one == two and one != true:\n', '        if one == two and one == true:\n', 'hidden: the tickets with the right label twice')
add(S, '    for one, two, true in zip(first, second, by_hand, strict=True):\n', '    for one, two, true in zip(first, second, by_hand):\n', 'hidden: lists of different lengths are compared as far as the shortest goes')

# ---- what the file prints
add(S, '    print(f"{tickets} tickets, each labeled twice by the teacher")\n    print()\n', '    print(f"{tickets} tickets, each labeled twice by the teacher")\n', 'output: no empty line')
add(S, '    same = tickets - differ\n', '    same = tickets\n', 'output: every ticket is said to have the same label twice')
add(S, 'f"the plan says that {right_as_shipped(FIRST, SECOND):.1%} of the labels are right")', 'f"the plan says that {right_as_shipped(FIRST, SECOND):.0%} of the labels are right")', 'output: the share as shipped with no decimal')
add(S, 'f"the plan says that {right_as_shipped(FIRST, SECOND):.1%} of the labels are right")', 'f"the plan says that {right_as_shipped(FIRST, BY_HAND):.1%} of the labels are right")', 'output: the plan is given the labels by hand')
add(S, 'at least {differ} of the {2 * tickets} labels are wrong, "', 'at least {differ} of the {tickets} labels are wrong, "', 'output: the floor is told of the tickets')
add(S, '          f"{wrong_at_least(FIRST, SECOND):.1%} or more")', '          f"{differ / tickets:.1%} or more")', 'output: the share of tickets that differ as the floor')
add(S, '    pairs = wavering(FIRST, SECOND)\n', '    pairs = wavering(FIRST, BY_HAND)\n', 'output: the pairs of the first asking and the labels by hand')
add(S, '    first_wrong = wrong(FIRST, BY_HAND)\n', '    first_wrong = wrong(SECOND, BY_HAND)\n', 'output: the second asking is told as the first')
add(S, '    both_wrong = first_wrong + wrong(SECOND, BY_HAND)\n', '    both_wrong = first_wrong + first_wrong\n', 'output: the wrong labels of the first asking, twice')
add(S, '    twice_wrong = hidden(FIRST, SECOND, BY_HAND)\n', '    twice_wrong = hidden(FIRST, FIRST, BY_HAND)\n', 'output: every wrong label of the first asking is told as hidden')
add(S, 'f"  the first asking is right for {tickets - first_wrong} of {tickets} tickets: "', 'f"  the first asking is right for {first_wrong} of {tickets} tickets: "', 'output: the wrong labels are told as the right ones')
add(S, '          f"{(tickets - first_wrong) / tickets:.1%}")', '          f"{first_wrong / tickets:.1%}")', 'output: the share of wrong labels as the share of right ones')
add(S, 'labels are wrong, and {2 * twice_wrong} of them "', 'labels are wrong, and {twice_wrong} of them "', 'output: the tickets are counted where the labels are told')
add(S, '          f"are in the {same} tickets with the same label twice")', '          f"are in the {differ} tickets with the same label twice")', 'output: the tickets that differ are told as those with the same label twice')

# ---- the practice answer
A = 'practice_answer.py'
add(A, '    for labels in zip(*askings, strict=True):\n', '    for labels in zip(*askings):\n', 'answer: askings of different lengths are counted as far as the shortest goes')
add(A, '            most = max(most, labels.count(label))\n', '            most = labels.count(label)\n', 'answer: the count of the last label of a ticket')
add(A, '            most = max(most, labels.count(label))\n', '            most = min(len(labels), most + 1)\n', 'answer: every label of a ticket is taken for the most frequent one')
add(A, '        count += len(labels) - most\n', '        count += 3 - most\n', 'answer: written for three askings alone')
add(A, '        count += len(labels) - most\n', '        count += len(set(labels)) - 1\n', 'answer: the different labels of a ticket are counted')
add(A, '        count += len(labels) - most\n', '        if most < len(labels):\n            count += 1\n', 'answer: one for every ticket that is not of one mind')
add(A, '        count += len(labels) - most\n', '        count += most\n', 'answer: the most frequent labels are counted')
add(A, '    "billing", "billing", "billing", "access", "access",\n', '    "billing", "billing", "billing", "access", "bug",\n', 'answer file: the fifth ticket gets the same label three times')
add(A, '    if count != 5:\n', '    if count == 5:\n', 'answer file: the first check is the wrong way round')
add(A, '    if two != differing(FIRST, SECOND):\n', '    if two == differing(FIRST, SECOND):\n', 'answer file: the second check is the wrong way round')
add(A, '    if apart != 2:\n', '    if apart != 3:\n', 'answer file: the third check asks for three')
add(A, '    if halves != 2:\n', '    if halves != 1:\n', 'answer file: the fourth check asks for one')
add(A, '    print(f"at least {count} of the {labels} labels are wrong: {count / labels:.1%} or more")\n', '    print(f"at least {count} of the {labels} labels are wrong: {count / labels:.0%} or more")\n', 'answer file: the share with no decimal')
add(A, '    labels = len(askings) * len(FIRST)\n', '    labels = len(FIRST)\n', 'answer file: the tickets are told as the labels')
add(A, '          f"{two / (2 * len(FIRST)):.1%} or more")\n', '          f"{two / len(FIRST):.1%} or more")\n', 'answer file: the floor of two askings is told of the tickets')
add(A, '    two = at_least_wrong([list(FIRST), list(SECOND)])\n', '    two = at_least_wrong([list(FIRST), list(THIRD)])\n', 'answer file: the first and the third asking are told as the first two')

# ---- the practice file as shipped
ST = 'starter.py'
add(ST, '    return differing(askings[0], askings[1])\n', '    return differing(askings[0], askings[2])\n', 'starter: as shipped the first and the third asking are compared')
add(ST, '        if one != two:\n', '        if one == two:\n', 'starter: differing counts the tickets with the same label twice')
add(ST, 'which makes 5")\n        sys.exit(1)', 'which makes 5")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '"all labels of a ticket but the most frequent one are wrong, which makes 5")', '"all labels of a ticket but the most frequent one are wrong")', 'starter: a shorter message')
add(ST, '    if count != 5:\n', '    if count < 5:\n', 'starter: the first check lets a count that is too high pass')
add(ST, '    if two != differing(FIRST, SECOND):\n', '    if two < differing(FIRST, SECOND):\n', 'starter: the second check lets a count that is too high pass')
add(ST, '    if apart != 2:\n', '    if apart > 2:\n', 'starter: the third check lets a count that is too low pass')
add(ST, '    if halves != 2:\n', '    if halves > 2:\n', 'starter: the fourth check lets a count that is too low pass')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
