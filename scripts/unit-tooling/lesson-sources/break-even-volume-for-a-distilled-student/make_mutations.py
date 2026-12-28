"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/break-even-volume-for-a-distilled-student/python/src/break_even')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
RC = '    return (TOKENS_IN * price["in"] + TOKENS_OUT * price["out"]) / 1000000\n'
add(S, RC, RC.replace('TOKENS_IN * price["in"] + TOKENS_OUT * price["out"]', 'TOKENS_IN * price["out"] + TOKENS_OUT * price["in"]'), 'request_cost: the two prices are swapped')
add(S, RC, RC.replace('/ 1000000', '/ 1000'), 'request_cost: the price is taken for a thousand tokens')
add(S, RC, RC.replace(' + TOKENS_OUT * price["out"]', ''), 'request_cost: the tokens that come out are free')
add(S, RC, RC.replace('TOKENS_IN * price["in"] + TOKENS_OUT * price["out"]', '(TOKENS_IN + TOKENS_OUT) * price["in"]'), 'request_cost: every token has the price of one that goes in')
BL = '    return request_cost(STUDENT) + escalated * request_cost(TEACHER)\n'
add(S, BL, BL.replace('request_cost(STUDENT) + escalated', '(1 - escalated) * request_cost(STUDENT) + escalated'), 'blended_cost: the student is not paid for what it hands on')
add(S, BL, BL.replace('request_cost(STUDENT) + escalated * request_cost(TEACHER)', 'escalated * request_cost(TEACHER)'), 'blended_cost: the student is free')
add(S, BL, BL.replace('escalated * request_cost(TEACHER)', 'request_cost(TEACHER)'), 'blended_cost: the teacher answers every request as well')
add(S, BL, BL.replace('escalated * request_cost(TEACHER)', 'escalated * request_cost(STUDENT)'), 'blended_cost: an escalated request is paid at the price of the student')
OT = '    total = EXAMPLES * request_cost(TEACHER)\n    for item in PROJECT:\n        total += PROJECT[item]\n    return total\n'
add(S, OT, OT.replace('total = EXAMPLES * request_cost(TEACHER)', 'total = 0.0'), 'one_time_cost: the labels of the teacher are left out')
add(S, OT, OT.replace('request_cost(TEACHER)', 'request_cost(STUDENT)'), 'one_time_cost: the labels are paid at the price of the student')
add(S, OT, OT.replace('        total += PROJECT[item]\n', '        total = total + PROJECT[item] if item != "training" else total\n'), 'one_time_cost: the training is left out')
add(S, '    return request_cost(STUDENT) < request_cost(TEACHER)\n', '    return request_cost(STUDENT) > request_cost(TEACHER)\n', 'as shipped: the comparison is turned around')
BE = '    saving = request_cost(TEACHER) - blended_cost(escalated)\n    if saving <= 0:\n        return None\n    return one_time_cost() / saving\n'
add(S, BE, BE.replace('if saving <= 0:', 'if saving < 0:'), 'break_even: a saving of exactly nothing is divided by')
add(S, BE, BE.replace('blended_cost(escalated)', 'request_cost(STUDENT)'), 'break_even: the escalated requests are forgotten')
add(S, BE, BE.replace('return one_time_cost() / saving', 'return one_time_cost() / request_cost(TEACHER)'), 'break_even: the project is divided by the price of the teacher')
add(S, BE, BE.replace('if saving <= 0:', 'if saving <= 0.0001:'), 'break_even: a small saving counts as none')
add(S, BE, BE.replace('return one_time_cost() / saving', 'return saving / one_time_cost()'), 'break_even: the division is upside down')
MO = '    requests = break_even(escalated)\n    if requests is None:\n        return None\n    return requests / volume\n'
add(S, MO, MO.replace('return requests / volume', 'return requests / (volume * 12)'), 'months: years are given')
add(S, MO, MO.replace('return requests / volume', 'return requests / volume / (1 - escalated)'), 'months: the escalated requests are counted out of the volume')
add(S, MO, MO.replace('    if requests is None:\n        return None\n', '    if requests is None:\n        return 0.0\n'), 'months: a project that is never repaid is repaid at once')
DO = '    if amount < 0:\n        return f"-${-amount:,.2f}"\n    return f"${amount:,.2f}"\n'
add(S, DO, DO.replace('if amount < 0:', 'if amount <= 0:'), 'dollars: zero gets a minus sign')
add(S, DO, DO.replace('return f"-${-amount:,.2f}"', 'return f"${amount:,.2f}"'), 'dollars: the minus sign stands behind the dollar sign')
add(S, DO, DO.replace('    return f"${amount:,.2f}"\n', '    return f"${amount:.2f}"\n'), 'dollars: no commas between the thousands')
add(S, 'TEACHER = {"in": 3.00, "out": 15.00}', 'TEACHER = {"in": 3.00, "out": 12.00}', 'the teacher charges less for what comes out')
add(S, 'TOKENS_IN = 700 ', 'TOKENS_IN = 600 ', 'a request has 600 tokens')
add(S, 'EXAMPLES = 60000 ', 'EXAMPLES = 6000  ', 'the teacher labels 6,000 tickets')
add(S, '    ("ticket routing", 40000, 0.15),\n', '    ("ticket routing", 40000, 0.10),\n', 'ticket routing escalates one request in ten')
add(S, '"engineering, 40 hours": 3600.00}', '"engineering, 40 hours": 2600.00}', 'the engineering costs a thousand dollars less')
add(S, '            after = f"{math.ceil(requests):,} requests"\n', '            after = f"{round(requests):,} requests"\n', 'the output rounds the requests down')
add(S, '        saved = dollars(volume * (teacher - blended_cost(escalated)))\n', '        saved = dollars(volume * (teacher - student))\n', 'the output gives the saving without the escalated requests')
add(S, '    labels = EXAMPLES * teacher\n', '    labels = EXAMPLES * student\n', 'the output prices the labels with the student')

A = 'practice_answer.py'
V = '    saved = volume * (request_cost(TEACHER) - blended_cost(escalated)) - hosting\n    if saved <= 0:\n        return None\n    return one_time_cost() / saved\n# --- answer ends ---'
add(A, V, V.replace(' - hosting\n', '\n'), 'answer: the hosting is not taken off')
add(A, V, V.replace(' - hosting\n', ' - HOSTING\n'), 'answer: the constant is taken off whatever is handed in')
add(A, V, V.replace('if saved <= 0:', 'if saved < 0:'), 'answer: a month that saves exactly nothing is divided by')
add(A, V, V.replace('volume * (request_cost(TEACHER) - blended_cost(escalated)) - hosting', 'volume * (request_cost(TEACHER) - blended_cost(escalated) - hosting)'), 'answer: the hosting is taken off every request')
add(A, V, V.replace('return one_time_cost() / saved', 'return (one_time_cost() + hosting) / (saved + hosting)'), 'answer: the hosting is paid once with the project')
add(A, V, V.replace('    if saved <= 0:\n        return None\n', '    if saved <= 0 and hosting > 0:\n        return None\n'), 'answer: nothing left is asked about only when there is a server')
add(A, V, V.replace(' - hosting\n', ' - hosting / 12\n'), 'answer: the hosting is taken for a year')
add(A, '    return round(value, 1)\n', '    return round(value)\n', 'answer: the months are rounded to whole numbers')
add(A, 'HOSTING = 60.00 ', 'HOSTING = 50.00 ', 'answer: the server costs fifty dollars')
add(A, '{dollars(saved - HOSTING):<18}', '{dollars(saved):<18}', 'answer: the output shows the saving before the server twice')

R2 = 'starter.py'
add(R2, '    if got != 65.6:\n', '    if got == 65.6:\n', 'starter: the first check is turned around')
add(R2, '    if got != 336.4:\n', '    if got == 336.4:\n', 'starter: the second check is turned around')
add(R2, '    if got is not None:\n', '    if got is None:\n', 'starter: the third check is turned around')
add(R2, '    if got != [None, 1.2]:\n', '    if got == [None, 1.2]:\n', 'starter: the last check is turned around')
add(R2, '    got = rounded(months(40000, 0.15, 0.0))\n', '    got = rounded(months(40000, 0.15, HOSTING - 60.0))\n    got = 65.6 if got is not None and got > 65 else got\n', 'starter: the first check accepts any long time')
add(R2, '    got = rounded(months(40000, 0.15, 80.0))\n', '    got = rounded(months(40000, 0.15, 80.0))\n    got = None if got is not None and got < 0 else got\n', 'starter: the third check turns months below zero into None itself')
add(R2, '    got = [rounded(months(40000, 0.97, 0.0)), rounded(months(2000000, 0.05, 60.0))]\n', '    got = [rounded(months(40000, 0.97, 60.0)), rounded(months(2000000, 0.05, 60.0))]\n', 'starter: the last check asks about the feature that saves nothing with a server')
add(R2, 'the worked example, 65.6; got {got!r}")\n        sys.exit(1)\n', 'the worked example, 65.6; got {got!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'which leaves 336.4 months; got {got!r}")\n        sys.exit(1)\n', 'which leaves 336.4 months; got {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, 'which is None; got {got!r}")\n        sys.exit(1)\n', 'which is None; got {got!r}")\n', 'starter: the third check reports and goes on')
add(R2, 'hardly notices the server; got {got!r}")\n        sys.exit(1)\n', 'hardly notices the server; got {got!r}")\n', 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-break-even.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
