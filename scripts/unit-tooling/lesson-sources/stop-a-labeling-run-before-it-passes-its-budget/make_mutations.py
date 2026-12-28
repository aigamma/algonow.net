"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/stop-a-labeling-run-before-it-passes-its-budget/python/src/spend_cap')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'PRICE_IN = 3 ', 'PRICE_IN = 4 ', 'data: another price for a token that is read')
add(S, 'PRICE_OUT = 15 ', 'PRICE_OUT = 3  ', 'data: a token that is written costs what one that is read costs')
add(S, 'MAX_OUTPUT = 400 ', 'MAX_OUTPUT = 300 ', 'data: a limit that one answer is longer than')
add(S, 'BUDGET = 20000 ', 'BUDGET = 30000 ', 'data: another budget')
add(S, '("t3", 900, 400)', '("t3", 900, 200)', 'data: a shorter answer')
add(S, '("t7", 810, 390), ("t8", 440, 260)]', '("t7", 810, 390)]', 'data: seven tickets')

add(S, '    return f"label of {name}", tokens_in, tokens_out\n', '    return f"label of {name}", tokens_out, tokens_in\n', 'teacher: the two counts are changed over')
add(S, '    return f"label of {name}", tokens_in, tokens_out\n', '    return f"label {name}", tokens_in, tokens_out\n', 'teacher: another label')
add(S, '    return tokens_in * PRICE_IN + tokens_out * PRICE_OUT\n', '    return tokens_in * PRICE_OUT + tokens_out * PRICE_IN\n', 'cost: the two prices are changed over')
add(S, '    return tokens_in * PRICE_IN + tokens_out * PRICE_OUT\n', '    return tokens_in * PRICE_IN\n', 'cost: what is written costs nothing')
add(S, '    return tokens_in * PRICE_IN + tokens_out * PRICE_OUT\n', '    return (tokens_in + tokens_out) * PRICE_IN\n', 'cost: one price for every token')
add(S, 'return f"${amount // 1000000}.{amount % 1000000:06d}"', 'return f"${amount // 100000}.{amount % 1000000:06d}"', 'dollars: the whole dollars are ten times too many')
add(S, 'return f"${amount // 1000000}.{amount % 1000000:06d}"', 'return f"${amount // 1000000}.{amount % 1000000:6d}"', 'dollars: the millionths are filled with spaces')
add(S, 'return f"${amount // 1000000}.{amount % 1000000:06d}"', 'return f"${amount // 1000000}.{amount % 1000000}"', 'dollars: the millionths are not filled at all')
add(S, 'return f"${amount // 1000000}.{amount % 1000000:06d}"', 'return f"{amount // 1000000}.{amount % 1000000:06d}"', 'dollars: no dollar sign')
add(S, 'return f"${amount // 1000000}.{amount % 1000000:06d}"', 'return f"${amount // 1000000}.{amount % 100000:06d}"', 'dollars: the remainder of a hundred thousand')

SHIPPED = '''    estimate = 0
    for name, tokens_in, tokens_out in tickets:
        estimate += tokens_in * PRICE_IN
    if estimate > budget:
        return [], 0, estimate
    labels, spent = [], 0
    for ticket in tickets:
        label, tokens_in, tokens_out = teacher(ticket)
        labels.append(label)
        spent += cost(tokens_in, tokens_out)
    return labels, spent, estimate
'''
add(S, SHIPPED, SHIPPED.replace('estimate += tokens_in * PRICE_IN', 'estimate += cost(tokens_in, tokens_out)'), 'as shipped: the estimate knows what the teacher will write')
add(S, SHIPPED, SHIPPED.replace('if estimate > budget:', 'if estimate >= budget:'), 'as shipped: an estimate that equals the budget stops the run')
add(S, SHIPPED, SHIPPED.replace('return [], 0, estimate', 'return [], 0, 0'), 'as shipped: no estimate is given back when the run does not begin')
add(S, SHIPPED, SHIPPED.replace('        spent += cost(tokens_in, tokens_out)\n', '        spent += cost(tokens_in, tokens_out)\n        if spent > budget:\n            break\n'), 'as shipped: the run looks at the money after every call')
add(S, SHIPPED, SHIPPED.replace('spent += cost(tokens_in, tokens_out)', 'spent += tokens_in * PRICE_IN'), 'as shipped: the bill has no output on it')
add(S, SHIPPED, SHIPPED.replace('        labels.append(label)\n', ''), 'as shipped: no label is kept')
add(S, SHIPPED, SHIPPED.replace('    if estimate > budget:\n        return [], 0, estimate\n', ''), 'as shipped: the run begins whatever the estimate says')
add(S, SHIPPED, SHIPPED.replace('    for ticket in tickets:\n        label', '    for ticket in tickets[:-1]:\n        label'), 'as shipped: the last ticket is not labeled')

RULE = '''    labels, spent = [], 0
    for ticket in tickets:
        worst = cost(ticket[1], MAX_OUTPUT)
        if spent + worst > budget:
            return labels, spent, ticket[0]
        label, tokens_in, tokens_out = teacher(ticket)
        labels.append(label)
        spent += cost(tokens_in, tokens_out)
    return labels, spent, None
'''
add(S, RULE, RULE.replace('worst = cost(ticket[1], MAX_OUTPUT)', 'worst = cost(ticket[1], ticket[2])'), 'the rule: what the call will really cost is set aside')
add(S, RULE, RULE.replace('worst = cost(ticket[1], MAX_OUTPUT)', 'worst = cost(ticket[1], 0)'), 'the rule: only the input is set aside')
add(S, RULE, RULE.replace('if spent + worst > budget:', 'if spent + worst >= budget:'), 'the rule: a call that fits to the millionth is not made')
add(S, RULE, RULE.replace('if spent + worst > budget:', 'if worst > budget:'), 'the rule: what is spent is not counted')
add(S, RULE, RULE.replace('            return labels, spent, ticket[0]\n', '            continue\n'), 'the rule: the run skips ahead to tickets that fit')
add(S, RULE, RULE.replace('spent += cost(tokens_in, tokens_out)', 'spent += worst'), 'the rule: the worst case is kept as the cost')
add(S, RULE, RULE.replace('return labels, spent, None', 'return labels, spent, ""'), 'the rule: an empty text for no stop')
add(S, RULE, RULE.replace('return labels, spent, ticket[0]', 'return labels, spent, ticket'), 'the rule: the whole ticket is given as the stop')
add(S, RULE, RULE.replace('        worst = cost(ticket[1], MAX_OUTPUT)\n        if spent + worst > budget:', '        worst = 0\n        if spent > budget:'), 'the rule looks only at what is spent')
add(S, RULE, RULE.replace('        labels.append(label)\n', ''), 'the rule: no label is kept')
add(S, RULE, RULE.replace('        if spent + worst > budget:\n            return labels, spent, ticket[0]\n', ''), 'the rule: no stop at all')
add(S, RULE, RULE.replace('if spent + worst > budget:', 'if spent + worst > budget and labels:'), 'the rule: the first call is always made')

add(S, 'f"{dollars(spent - BUDGET)} over the budget")', 'f"{dollars(spent)} over the budget")', 'output: the whole bill as the amount over the budget')
add(S, 'f"and {dollars(BUDGET - paid)} is left")', 'f"and {dollars(paid)} is left")', 'output: what was spent as what is left')
add(S, '    worst = cost(TICKETS[len(ruled)][1], MAX_OUTPUT)\n', '    worst = cost(TICKETS[0][1], MAX_OUTPUT)\n', 'output: the worst case of the first ticket')
add(S, 'f"${PRICE_IN} to read and ${PRICE_OUT} to write")', 'f"${PRICE_OUT} to read and ${PRICE_IN} to write")', 'output: the two prices are changed over')
add(S, '    print("OK")\n', '    print("ok")\n', 'output: another last line')
add(S, 'assert paid <= BUDGET, "with the rule the budget holds"', 'assert paid > BUDGET, "with the rule the budget holds"', 'the check of the budget is turned round')
add(S, '    labels, spent, estimate = as_shipped(TICKETS, BUDGET)\n', '    labels, spent, estimate = as_shipped(TICKETS[:4], BUDGET)\n', 'output: what shipped is run on half of the tickets')
add(S, 'f"  {len(labels)} of {count} tickets labeled for {dollars(spent)}: "', 'f"  {len(labels)} of {count} tickets labeled for {dollars(estimate)}: "', 'output: the estimate is printed as the bill')

A2 = 'practice_answer.py'
AN = '''    labels, spent, groups, place = [], 0, 0, 0
    while place < len(tickets):
        group, promised = [], 0
        while place < len(tickets) and len(group) < at_once:
            worst = cost(tickets[place][1], MAX_OUTPUT)
            if spent + promised + worst > budget:
                break
            group.append(tickets[place])
            promised += worst
            place += 1
        if not group:
            break
        groups += 1
        for ticket in group:
            label, tokens_in, tokens_out = teacher(ticket)
            labels.append(label)
            spent += cost(tokens_in, tokens_out)
    return labels, spent, groups
'''
add(A2, AN, AN.replace('if spent + promised + worst > budget:', 'if spent + worst > budget:'), 'answer: the calls that are on their way are not counted')
add(A2, AN, AN.replace('            promised += worst\n', ''), 'answer: nothing is promised')
add(A2, AN, AN.replace('    labels, spent, groups, place = [], 0, 0, 0\n', '    labels, spent, groups, place, promised = [], 0, 0, 0, 0\n').replace('        group, promised = [], 0\n', '        group = []\n'), 'answer: a promise is never let go')
add(A2, AN, AN.replace('worst = cost(tickets[place][1], MAX_OUTPUT)', 'worst = cost(tickets[place][1], tickets[place][2])'), 'answer: what a call will really cost is set aside')
add(A2, AN, AN.replace('len(group) < at_once', 'len(group) < 1'), 'answer: one call at a time')
add(A2, AN, AN.replace('len(group) < at_once', 'len(group) <= at_once'), 'answer: one call more than may go out at once')
add(A2, AN, AN.replace('        groups += 1\n', ''), 'answer: the groups are not counted')
add(A2, AN, AN.replace('spent += cost(tokens_in, tokens_out)', 'spent += cost(tokens_in, MAX_OUTPUT)'), 'answer: the worst case is kept as the cost')
add(A2, AN, AN.replace('if spent + promised + worst > budget:', 'if spent + promised + worst >= budget:'), 'answer: a call that fits to the millionth is not made')
add(A2, AN, AN.replace('            labels.append(label)\n', ''), 'answer: no label is kept')
add(A2, AN, AN.replace('promised += worst', 'promised += 2 * worst'), 'answer: twice the worst case is promised')
add(A2, 'AT_ONCE = 4 ', 'AT_ONCE = 1 ', 'answer file: one call at a time')
add(A2, 'tickets labeled for {dollars(spent)}, in {groups} groups")', 'tickets labeled for {dollars(spent)}, {groups} groups")', 'answer file: other words in the output')
add(A2, '    more, paid, sent = run(TICKETS, 2 * BUDGET, AT_ONCE)\n', '    more, paid, sent = run(TICKETS, 3 * BUDGET, AT_ONCE)\n', 'answer file: the second run has three times the budget')
add(A2, 'PRICE_OUT = 15 ', 'PRICE_OUT = 10 ', 'answer file: another price')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '            if spent + worst > budget:\n', '            if spent + 4 * worst > budget:\n', 'starter: as shipped room is kept for four calls')
add(ST, '    if spent > BUDGET:\n', '    if spent > 2 * BUDGET:\n', 'starter: the first check lets a run pass that is over its budget')
add(ST, '    if len(labels) != 3 or groups != 2:\n', '    if len(labels) > 3:\n', 'starter: the second check lets too few tickets and any number of groups pass')
add(ST, '    if len(more) != 6 or sent != 2:\n', '    if len(more) != 6:\n', 'starter: the third check lets any number of groups pass')
add(ST, 'over its budget of {dollars(BUDGET)}")\n        sys.exit(1)', 'over its budget of {dollars(BUDGET)}")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, 'NOT OK: the run spent', 'NOT OK: the run paid', 'starter: another message')
add(ST, 'AT_ONCE = 4 ', 'AT_ONCE = 3 ', 'starter: three calls at once')
add(ST, 'BUDGET = 20000 ', 'BUDGET = 24000 ', 'starter: a budget that what shipped just keeps')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
