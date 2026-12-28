"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/scale-down-only-after-the-load-has-stayed-low/python/src/steady_scale')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'CAPACITY = 10 ', 'CAPACITY = 12 ', 'data: a replica answers more')
add(S, 'WARMUP = 2 ', 'WARMUP = 1 ', 'data: a replica loads for one minute')
add(S, 'WARMUP = 2 ', 'WARMUP = 4 ', 'data: a replica loads for four minutes')
add(S, 'WINDOW = 5 ', 'WINDOW = 4 ', 'data: a shorter window')
add(S, 'START = 3 ', 'START = 4 ', 'data: four replicas at the start')
add(S, 'LOADS = [24, 31, 28, 33,', 'LOADS = [24, 29, 28, 33,', 'data: a minute that wants one replica fewer')
add(S, '33, 30, 13, 31, 12, 11, 13, 12, 11, 12, 13, 11]', '33, 30, 13, 31, 12, 11, 13, 12, 31, 12, 13, 11]', 'data: a busy minute in the quiet spell')
WA = '    return math.ceil(load / capacity)\n\n\ndef as_shipped'
add(S, WA, WA.replace('math.ceil(load / capacity)', 'round(load / capacity)'), 'wanted: rounded to the nearest replica')
add(S, WA, WA.replace('math.ceil(load / capacity)', 'int(load / capacity)'), 'wanted: rounded down')
add(S, WA, WA.replace('math.ceil(load / capacity)', 'math.ceil(load / capacity) + 1'), 'wanted: one replica to spare')
add(S, WA, WA.replace('math.ceil(load / capacity)', 'math.ceil((load + 1) / capacity)'), 'wanted: a full replica counts as too few')
AS = '''    plan = [start]
    for load in loads[:-1]:
        plan.append(wanted(load, capacity))
    return plan
'''
add(S, AS, AS.replace('loads[:-1]', 'loads'), 'as shipped: the plan is one minute too long')
add(S, AS, AS.replace('loads[:-1]', 'loads[1:]'), 'as shipped: the plan knows the minute that comes')
add(S, AS, AS.replace('plan = [start]', 'plan = [wanted(loads[0], capacity)]'), 'as shipped: the first minute has what it needs, and not what was there')
add(S, AS, AS.replace('plan.append(wanted(load, capacity))', 'plan.append(max(plan[-1], wanted(load, capacity)))'), 'as shipped: the plan never falls')
add(S, AS, AS.replace('plan.append(wanted(load, capacity))', 'plan.append(wanted(load, capacity) + 1)'), 'as shipped: one replica to spare')
BR = '''    wants = []
    for load in loads:
        wants.append(wanted(load, capacity))
    plan = [start]
    for minute in range(1, len(loads)):
        plan.append(max(wants[max(0, minute - window):minute]))
    return plan
'''
add(S, BR, BR.replace('plan.append(max(wants[max(0, minute - window):minute]))', 'plan.append(min(wants[max(0, minute - window):minute]))'), 'the rule: the fewest wanted in the window')
add(S, BR, BR.replace('wants[max(0, minute - window):minute]', 'wants[minute - window:minute]'), 'the rule: a window that begins before the first minute')
add(S, BR, BR.replace('wants[max(0, minute - window):minute]', 'wants[max(0, minute - window):minute + 1]'), 'the rule: the window holds the minute that comes')
add(S, BR, BR.replace('max(0, minute - window)', 'max(0, minute - window + 1)'), 'the rule: the window is a minute short')
add(S, BR, BR.replace('max(0, minute - window)', 'max(0, minute - window - 1)'), 'the rule: the window is a minute long')
add(S, BR, BR.replace('range(1, len(loads))', 'range(1, len(loads) + 1)'), 'the rule: the plan is one minute too long')
add(S, BR, BR.replace('plan = [start]', 'plan = [wants[0]]'), 'the rule: the first minute has what it needs, and not what was there')
add(S, BR, BR.replace('wants.append(wanted(load, capacity))', 'wants.append(load)'), 'the rule: the requests are taken for replicas')
add(S, BR, BR.replace('plan.append(max(wants[max(0, minute - window):minute]))', 'plan.append(max(plan[-1], wants[minute - 1]))'), 'the rule: the plan never falls')
add(S, BR, BR.replace('plan.append(max(wants[max(0, minute - window):minute]))', 'plan.append(max(wants[:minute]))'), 'the rule: the window is the whole past')
RU = '''    ready_at = [0] * plan[0]      # for every replica, the minute from which it answers
    ready, away, starts, paid = [], [], 0, 0
    for minute, load in enumerate(loads):
        missing = plan[minute] - len(ready_at)
        if missing > 0:
            starts += missing
            ready_at = ready_at + [minute + warmup] * missing
        else:
            ready_at = ready_at[:plan[minute]]
        answering = 0
        for at in ready_at:
            if at <= minute:
                answering += 1
        ready.append(answering)
        away.append(max(0, load - answering * capacity))
        paid += len(ready_at)
    return ready, away, starts, paid
'''
add(S, RU, RU.replace('ready_at = [0] * plan[0] ', 'ready_at = [warmup] * plan[0] '), 'run: the first replicas load too')
add(S, RU, RU.replace('            starts += missing\n', '            starts += 1\n'), 'run: two replicas started together count as one start')
add(S, RU, RU.replace('[minute + warmup] * missing', '[minute] * missing'), 'run: a new replica answers at once')
add(S, RU, RU.replace('[minute + warmup] * missing', '[minute + warmup + 1] * missing'), 'run: a new replica loads a minute longer')
add(S, RU, RU.replace('[minute + warmup] * missing', '[minute + warmup]'), 'run: only one replica is started, however many are missing')
add(S, RU, RU.replace('ready_at = ready_at[:plan[minute]]', 'ready_at = ready_at[len(ready_at) - plan[minute]:]'), 'run: the oldest replicas are stopped first')
add(S, RU, RU.replace('        else:\n            ready_at = ready_at[:plan[minute]]\n', ''), 'run: no replica is ever stopped')
add(S, RU, RU.replace('            if at <= minute:\n', '            if at < minute:\n'), 'run: a replica answers a minute after it is ready')
add(S, RU, RU.replace('            if at <= minute:\n', '            if at >= minute:\n'), 'run: the replicas that are still loading are counted as ready')
add(S, RU, RU.replace('away.append(max(0, load - answering * capacity))', 'away.append(load - answering * capacity)'), 'run: room to spare counts as requests given back')
add(S, RU, RU.replace('away.append(max(0, load - answering * capacity))', 'away.append(max(0, load - answering))'), 'run: a replica answers one request a minute')
add(S, RU, RU.replace('away.append(max(0, load - answering * capacity))', 'away.append(max(0, load - plan[minute] * capacity))'), 'run: a replica that loads is taken to answer')
add(S, RU, RU.replace('        paid += len(ready_at)\n', '        paid += answering\n'), 'run: a replica that loads is not paid for')
add(S, RU, RU.replace('return ready, away, starts, paid', 'return ready, away, paid, starts'), 'run: the two totals change places')
add(S, RU, RU.replace('        ready.append(answering)\n', '        ready.append(len(ready_at))\n'), 'run: every planned replica is listed as ready')
# "if missing > 0" for "if missing >= 0", and "paid += plan[minute]" for "paid += len(ready_at)", change nothing:
# no replica is missing or to spare then, and after the list is made as long as the plan the two are the same.
RO = '''    text = f"{label:<10}"
    for number in numbers:
        text += f"{number:>3}"
    return text
'''
add(S, RO, RO.replace('{label:<10}', '{label:<8}'), 'row: a narrower label')
add(S, RO, RO.replace('{number:>3}', '{number:>2}'), 'row: two places for a number')
add(S, RO, RO.replace('{number:>3}', '{number:<3}'), 'row: the numbers are pushed to the left')
add(S, '    print(row("requests", LOADS))\n', '    print(row("requests", wants))\n', 'output: the line of the requests shows the replicas')
add(S, '        ready, away, starts, paid = run(plan, LOADS, CAPACITY, WARMUP)\n        results.append', '        ready, away, starts, paid = run(plan, LOADS, CAPACITY, 0)\n        results.append', 'output: the plans are played without loading time')
add(S, '        print(row("  ready", ready))\n', '        print(row("  ready", plan))\n', 'output: the plan is printed for the replicas that are ready')
add(S, '        print(row("  away", away))\n', '        print(row("  away", ready))\n', 'output: the ready replicas are printed for the requests turned away')
add(S, 'f"  starts: {starts} | turned away: {sum(away)} of {sum(LOADS)} requests | "', 'f"  starts: {starts} | turned away: {len(away)} of {sum(LOADS)} requests | "', 'output: the minutes are counted, and not the requests turned away')
add(S, 'f"  starts: {starts} | turned away: {sum(away)} of {sum(LOADS)} requests | "', 'f"  starts: {starts} | turned away: {sum(away)} of {len(LOADS)} requests | "', 'output: the minutes are given for the requests')
add(S, '    ruled = by_the_rule(LOADS, START, CAPACITY, WINDOW)\n', '    ruled = by_the_rule(LOADS, START, CAPACITY, 2)\n', 'output: the rule is run with a window of two minutes')
add(S, '    shipped = as_shipped(LOADS, START, CAPACITY)\n', '    shipped = by_the_rule(LOADS, START, CAPACITY, 2)\n', 'output: what shipped is run with a window')
add(S, '    assert results[0] == (9, 49, 69), "what shipped: starts, requests turned away, minutes"\n', '    assert results[0] == (9, 49, 70), "what shipped: starts, requests turned away, minutes"\n', 'assert: other totals')
add(S, '    assert ruled[20:22] == [4, 2], "the rule lets go after five quiet minutes"\n', '    assert ruled[20:22] == [4, 4], "the rule lets go after five quiet minutes"\n', 'assert: the rule never lets go')

for F in ('starter.py', 'practice_answer.py'):
    add(F, 'CAPACITY = 10 ', 'CAPACITY = 12 ', f'{F}: a replica answers more')
    add(F, 'NIGHT = [12, 6, 0, 0, 0, 7, 15]', 'NIGHT = [12, 6, 0, 0, 3, 7, 15]', f'{F}: another night')
    add(F, '    got = wanted(0, CAPACITY)\n    if got != 1:\n', '    got = wanted(0, CAPACITY)\n    if got != 2:\n', f'{F}: the first check wants another number')
    add(F, '    got = wanted(25, CAPACITY)\n    if got != 3:\n', '    got = wanted(25, CAPACITY)\n    if got != 4:\n', f'{F}: the second check wants another number')
    add(F, '    got = wanted(5, CAPACITY, 2)\n    if got != 2:\n', '    got = wanted(5, CAPACITY, 2)\n    if got != 1:\n', f'{F}: the third check wants another number')
    add(F, '    got = wanted(0, CAPACITY, 0)\n    if got != 0:\n', '    got = wanted(0, CAPACITY, 0)\n    if got != 1:\n', f'{F}: the last check wants another number')
    add(F, '        plain.append(math.ceil(load / CAPACITY))\n', '        plain.append(wanted(load, CAPACITY))\n', f'{F}: the line without a floor has the floor')
    add(F, '        kept.append(wanted(load, CAPACITY))\n', '        kept.append(wanted(load, CAPACITY, 2))\n', f'{F}: the output is for a floor of 2')

A = 'practice_answer.py'
AN = '''    return max(least, math.ceil(load / capacity))
# --- answer ends ---
'''
add(A, AN, AN.replace('max(least, math.ceil(load / capacity))', 'min(least, math.ceil(load / capacity))'), 'answer: never more than the floor')
add(A, AN, AN.replace('max(least, math.ceil(load / capacity))', 'least + math.ceil(load / capacity)'), 'answer: the floor is added')
add(A, AN, AN.replace('max(least, math.ceil(load / capacity))', 'max(1, math.ceil(load / capacity))'), 'answer: a floor of one, whatever the caller says')
add(A, AN, AN.replace('max(least, math.ceil(load / capacity))', 'math.ceil(max(load, least) / capacity)'), 'answer: the floor is put on the requests')
add(A, AN, AN.replace('max(least, math.ceil(load / capacity))', 'max(least or 1, math.ceil(load / capacity))'), 'answer: a floor of zero is taken for no floor')
add(A, AN, AN.replace('max(least, math.ceil(load / capacity))', 'max(least, round(load / capacity))'), 'answer: rounded to the nearest replica')
add(A, 'def wanted(load, capacity, least=1):\n    """The replicas that a minute', 'def wanted(load, capacity, least=2):\n    """The replicas that a minute', 'answer: a floor of two unless the caller says otherwise')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '    return math.ceil(load / capacity)\n\n\nif __name__', '    return math.floor(load / capacity)\n\n\nif __name__', 'starter: as shipped the replicas are rounded down')
add(ST, 'got {got}")\n        sys.exit(1)\n    got = wanted(25, CAPACITY)\n', 'got {got}")\n        sys.exit(0)\n    got = wanted(25, CAPACITY)\n', 'starter: a failed check exits with 0')
add(ST, '    got = wanted(0, CAPACITY)\n    if got != 1:\n', '    got = wanted(0, CAPACITY)\n    if got == 1:\n', 'starter: the first check is turned around')
add(ST, '    got = wanted(25, CAPACITY)\n    if got != 3:\n', '    got = wanted(25, CAPACITY)\n    if got == 3:\n', 'starter: the second check is turned around')
add(ST, '    got = wanted(5, CAPACITY, 2)\n    if got != 2:\n', '    got = wanted(5, CAPACITY, 2)\n    if got == 2:\n', 'starter: the third check is turned around')
add(ST, '    got = wanted(0, CAPACITY, 0)\n    if got != 0:\n', '    got = wanted(0, CAPACITY, 0)\n    if got == 0:\n', 'starter: the last check is turned around')
add(ST, '    got = wanted(5, CAPACITY, 2)\n', '    got = wanted(5, CAPACITY, 1)\n', 'starter: the third check asks for a floor of one')
add(ST, '    got = wanted(0, CAPACITY, 0)\n', '    got = wanted(1, CAPACITY, 0)\n', 'starter: the last check asks about a minute with a request')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
