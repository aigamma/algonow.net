"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/ask-the-teacher-with-the-options-in-every-order/python/src/option_order')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'LABELS = ["billing", "access", "bug", "other"]', 'LABELS = ["access", "billing", "bug", "other"]', 'data: access stands first')
add(S, 'FIRST = 0.8 ', 'FIRST = 0.4 ', 'data: a weaker lean to the first place')
add(S, 'FIRST = 0.8 ', 'FIRST = 0.0 ', 'data: a teacher that favors no place')
add(S, '("t2", "access", [0.9, 1.4, 0.2, 0.3]),', '("t2", "access", [0.4, 1.4, 0.2, 0.3]),', 'data: a ticket that leans further from billing')
add(S, '("t8", "other", [0.2, 0.5, 0.4, 1.7]),', '("t8", "bug", [0.2, 0.5, 0.4, 1.7]),', 'data: another gold label')
SO = '''    highest = max(scores)
    exps = []
    for score in scores:
        exps.append(math.exp(score - highest))
    shares = []
    for value in exps:
        shares.append(value / sum(exps))
    return shares
'''
add(S, SO, SO.replace('exps.append(math.exp(score - highest))', 'exps.append(math.exp(score))'), 'softmax: the largest score is not taken off')
add(S, SO, SO.replace('exps.append(math.exp(score - highest))', 'exps.append(score - highest)'), 'softmax: no exp')
add(S, SO, SO.replace('shares.append(value / sum(exps))', 'shares.append(value / max(exps))'), 'softmax: divided by the largest, and not by the sum')
add(S, SO, SO.replace('shares.append(value / sum(exps))', 'shares.append(value / len(exps))'), 'softmax: divided by the number of scores')
add(S, SO, SO.replace('exps.append(math.exp(score - highest))', 'exps.append(math.exp(highest - score))'), 'softmax: the smallest score gets the largest share')
TE = '''    scores = []
    for place, label in enumerate(order):
        score = leans[LABELS.index(label)]
        if place == 0:
            score += FIRST
        scores.append(score)
    return softmax(scores)
'''
add(S, TE, TE.replace('score = leans[LABELS.index(label)]', 'score = leans[place]'), 'teacher: the lean of a place, and not of the label that stands there')
add(S, TE, TE.replace('        if place == 0:\n', '        if place == 1:\n'), 'teacher: the lean is to the second place')
add(S, TE, TE.replace('        if place == 0:\n', '        if label == LABELS[0]:\n'), 'teacher: the lean is to the label billing, wherever it stands')
add(S, TE, TE.replace('            score += FIRST\n', '            score -= FIRST\n'), 'teacher: the first place is held back')
add(S, TE, TE.replace('        if place == 0:\n            score += FIRST\n', ''), 'teacher: no lean to a place')
add(S, TE, TE.replace('return softmax(scores)', 'return scores'), 'teacher: scores, and not shares')
AS = '''    shares = {}
    for label, share in zip(LABELS, teacher(leans, LABELS)):
        shares[label] = share
    return shares


def by_the_rule'''
add(S, AS, AS.replace('zip(LABELS, teacher(leans, LABELS))', 'zip(LABELS, teacher(leans, LABELS[1:] + LABELS[:1]))'), 'as shipped: asked in another order, and read in the fixed one')
add(S, AS, AS.replace('        shares[label] = share\n', '        shares[label] = share / 2\n'), 'as shipped: half shares')
add(S, AS, AS.replace('zip(LABELS, teacher(leans, LABELS))', 'zip(LABELS[::-1], teacher(leans, LABELS))'), 'as shipped: the shares go to the labels from the back')
BR = '''    totals = {}
    for label in LABELS:
        totals[label] = 0.0
    for shift in range(len(LABELS)):
        order = LABELS[shift:] + LABELS[:shift]
        for label, share in zip(order, teacher(leans, order)):
            totals[label] += share
    shares = {}
    for label in LABELS:
        shares[label] = totals[label] / len(LABELS)
    return shares
'''
add(S, BR, BR.replace('for label, share in zip(order, teacher(leans, order)):', 'for label, share in zip(LABELS, teacher(leans, order)):'), 'the rule: the shares are not taken back to their labels')
add(S, BR, BR.replace('order = LABELS[shift:] + LABELS[:shift]', 'order = LABELS[:shift] + LABELS[shift:]'), 'the rule: a rotation that turns nothing')
add(S, BR, BR.replace('order = LABELS[shift:] + LABELS[:shift]', 'order = LABELS[shift:]'), 'the rule: the labels before the turn are left out')
add(S, BR, BR.replace('for shift in range(len(LABELS)):', 'for shift in range(2):'), 'the rule: two rotations')
add(S, BR, BR.replace('for shift in range(len(LABELS)):', 'for shift in range(1, len(LABELS)):'), 'the rule: the fixed order itself is not asked')
add(S, BR, BR.replace('            totals[label] += share\n', '            totals[label] = share\n'), 'the rule: only the last ask counts')
add(S, BR, BR.replace('shares[label] = totals[label] / len(LABELS)', 'shares[label] = totals[label]'), 'the rule: sums, and not means')
add(S, BR, BR.replace('shares[label] = totals[label] / len(LABELS)', 'shares[label] = totals[label] / (len(LABELS) - 1)'), 'the rule: divided by one ask too few')
add(S, BR, BR.replace('for label, share in zip(order, teacher(leans, order)):', 'for label, share in zip(order, teacher(leans, LABELS)):'), 'the rule: asked in the fixed order every time')
TO = '''    best = LABELS[0]
    for label in LABELS:
        if shares[label] > shares[best]:
            best = label
    return best
'''
add(S, TO, TO.replace('if shares[label] > shares[best]:', 'if shares[label] < shares[best]:'), 'top: the label with the smallest share')
add(S, TO, TO.replace('if shares[label] > shares[best]:', 'if shares[label] >= shares[best]:'), 'top: of two equal shares the later label')
add(S, TO, TO.replace('    best = LABELS[0]\n', '    best = LABELS[-1]\n'), 'top: the search begins at the last label')
add(S, '            first[way] += shares[LABELS[0]]\n', '            first[way] += shares[LABELS[1]]\n', 'output: the share of the second label is added up')
add(S, '            if top(shares) == gold:\n', '            if top(shares) != gold:\n', 'output: the wrong tickets are counted as right')
add(S, 'f"{top(ruled):<8} {ruled[top(ruled)]:.2f}")', 'f"{top(ruled):<8} {shipped[top(ruled)]:.2f}")', 'output: the share as shipped is printed for the rule')
add(S, 'tickets; {LABELS[0]} gets {first[way] / len(TICKETS):.2f} of all shares")', 'tickets; {LABELS[0]} gets {first[way]:.2f} of all shares")', 'output: a sum of shares, and not a mean')
add(S, '    print(f"asks for a ticket: 1 as shipped, {len(LABELS)} with the rule")\n', '    print(f"asks for a ticket: 1 as shipped, {len(TICKETS)} with the rule")\n', 'output: the tickets are given for the asks')
add(S, '    assert right == {"as shipped": 5, "the rule": 8}, "the tickets that each way gets right"\n', '    assert right == {"as shipped": 5, "the rule": 7}, "the tickets that each way gets right"\n', 'assert: another count')
add(S, '    assert top(by_the_rule(TICKETS[1][2])) == "access", "with the rule t2 goes to its own label"\n', '    assert top(by_the_rule(TICKETS[1][2])) == "billing", "with the rule t2 goes to its own label"\n', 'assert: another label')

# Another order of the labels, or another lean of one ticket, changes nothing that the answer prints: over all
# rotations the share of a place does not depend on which label is called what, and hardly on what a ticket is
# about. So these two are changes of the practice file alone, where they change what shipped prints.
add('starter.py', 'LABELS = ["billing", "access", "bug", "other"]', 'LABELS = ["access", "billing", "bug", "other"]', 'starter.py: access stands first')
add('starter.py', '("t5", "access", [0.1, 1.8, 0.6, 0.4]),', '("t5", "access", [0.1, 1.8, 0.6, 1.4]),', 'starter.py: another ticket')
for F in ('starter.py', 'practice_answer.py'):
    add(F, '        if place == 0:\n            score += first\n', '        if place == 1:\n            score += first\n', f'{F}: the teacher leans to the second place')
    add(F, '        exps.append(math.exp(score - highest))\n', '        exps.append(math.exp(highest - score))\n', f'{F}: softmax turned around')
    add(F, '        parts.append(f"{share:.2f}")\n', '        parts.append(f"{share:.1f}")\n', f'{F}: shares are shown with one decimal')
    add(F, '    if abs(sum(got) - 1) > 1e-9:\n', '    if abs(sum(got) - 2) > 1e-9:\n', f'{F}: the first check wants shares that add up to 2')
    add(F, '    print(f"shares by place, first to last: {shown(place_shares(TICKETS, 0.8))}")\n', '    print(f"shares by place, first to last: {shown(place_shares(TICKETS, 0.4))}")\n', f'{F}: the output is for another lean')
    add(F, '    print(f"a teacher that favors no place: {shown(place_shares(TICKETS, 0.0))}")\n', '    print(f"a teacher that favors no place: {shown(place_shares(TICKETS, 0.8))}")\n', f'{F}: the second line of output has the lean')

A = 'practice_answer.py'
AN = '''    totals = [0.0] * len(LABELS)
    for name, gold, leans in tickets:
        for shift in range(len(LABELS)):
            order = LABELS[shift:] + LABELS[:shift]
            shares = teacher(leans, order, first)
            for place in range(len(LABELS)):
                totals[place] += shares[place]
    means = []
    for total in totals:
        means.append(total / (len(tickets) * len(LABELS)))
    return means
# --- answer ends ---
'''
add(A, AN, AN.replace('means.append(total / (len(tickets) * len(LABELS)))', 'means.append(total / len(tickets))'), 'answer: divided by the tickets alone')
add(A, AN, AN.replace('totals[place] += shares[place]', 'totals[LABELS.index(order[place])] += shares[place]'), 'answer: the shares go back to the labels')
add(A, AN, AN.replace('for shift in range(len(LABELS)):', 'for shift in range(2):').replace('means.append(total / (len(tickets) * len(LABELS)))', 'means.append(total / (len(tickets) * 2))'), 'answer: two rotations only')
add(A, AN, AN.replace('order = LABELS[shift:] + LABELS[:shift]', 'order = LABELS[:shift] + LABELS[shift:]'), 'answer: a rotation that turns nothing')
add(A, AN, AN.replace('shares = teacher(leans, order, first)', 'shares = teacher(leans, order, 0.0)'), 'answer: the lean is not handed to the teacher')
add(A, AN, AN.replace('shares = teacher(leans, order, first)', 'shares = teacher(leans, LABELS, first)'), 'answer: asked in the fixed order every time')
add(A, AN, AN.replace('totals[place] += shares[place]', 'totals[place] += shares[0]'), 'answer: every place gets the share of the first')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '        shares = teacher(leans, LABELS, first)\n', '        shares = teacher(leans, LABELS[::-1], first)\n', 'starter: as shipped the labels are asked from the back')
add(ST, 'got {shown(got)}")\n        sys.exit(1)\n\n    print', 'got {shown(got)}")\n        sys.exit(0)\n\n    print', 'starter: the failed check as shipped exits with 0')
add(ST, '    if max(got) - min(got) > 1e-9:\n', '    if max(got) - min(got) > 0.1:\n', 'starter: the second check lets a lean of a few points pass')
add(ST, '    got = place_shares(TICKETS, 0.0)\n    if max(got)', '    got = place_shares(TICKETS[:1] * 4, 0.0)\n    if max(got)', 'starter: the second check asks about one ticket four times')
add(ST, '    if abs(sum(got) - 1) > 1e-9:\n', '    if abs(sum(got) - 1) > 1:\n', 'starter: the first check lets shares pass that add up to 2')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
