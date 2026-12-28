"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/take-turns-between-tenants-in-the-queue/python/src/fair_turns')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '    The waiting requests are in the order of arrival, so it is the first."""\n    return 0\n', '    The waiting requests are in the order of arrival, so it is the first."""\n    return len(waiting) - 1\n', 'first come: the request that came last is served first')
TT = '    best = 0\n    for place in range(1, len(waiting)):\n        if last_served.get(waiting[place][1], -1) < last_served.get(waiting[best][1], -1):\n            best = place\n    return best\n'
add(S, TT, TT.replace('-1) < last_served', '-1) <= last_served'), 'turns: of two requests that are equal, the later one')
add(S, TT, TT.replace('-1) < last_served', '-1) > last_served'), 'turns: the tenant that was served last goes first')
add(S, TT, TT.replace('last_served.get(waiting[place][1], -1) < last_served.get(waiting[best][1], -1)', 'last_served.get(waiting[place][1], 0) < last_served.get(waiting[best][1], 0)'), 'turns: a tenant that was never served counts as served in the tick 0')
add(S, TT, TT.replace('range(1, len(waiting))', 'range(1, len(waiting) - 1)'), 'turns: the request that came last is not looked at')
add(S, TT, TT.replace('waiting[place][1], -1) <', 'waiting[place][0], -1) <'), 'turns: the tick of arrival is taken for the tenant')
add(S, TT, TT.replace('            best = place\n', '            best = place\n            break\n'), 'turns: the first tenant that is better is taken, and not the best')
add(S, TT, TT.replace('    return best\n', '    return 0\n'), 'turns: first come, first served after all')
SV = '        while arrived < len(requests) and requests[arrived][0] <= tick:\n            waiting.append((requests[arrived][0], requests[arrived][1], arrived))\n            arrived += 1\n        if waiting:\n            arrives, tenant, number = waiting.pop(choose(waiting, last_served))\n            served_at[number] = tick\n            last_served[tenant] = tick\n        tick += 1\n    return served_at\n'
add(S, SV, SV.replace('requests[arrived][0] <= tick', 'requests[arrived][0] < tick'), 'serve: a request joins the queue a tick after it arrives')
add(S, SV, SV.replace('            last_served[tenant] = tick\n', ''), 'serve: nobody notes when a tenant was served')
add(S, SV, SV.replace('served_at[number] = tick', 'served_at[number] = tick + 1'), 'serve: the tick of service is one too high')
add(S, SV, SV.replace('waiting.pop(choose(waiting, last_served))', 'waiting.pop(0)'), 'serve: the chooser is not asked')
add(S, SV, SV.replace('last_served[tenant] = tick', 'last_served[tenant] = arrives'), 'serve: the tick of arrival is noted as the tick of service')
add(S, SV, SV.replace('waiting.pop(choose(waiting, last_served))', 'waiting[choose(waiting, last_served)]\n            waiting.pop(0)'), 'serve: one request is served, and another is taken out of the queue')
add(S, SV, SV.replace('requests[arrived][1], arrived))', 'requests[arrived][1], arrived + 1))'), 'serve: the numbers of the requests are one too high')
add(S, '    while arrived < len(requests) or waiting:\n', '    while arrived < len(requests) and waiting:\n', 'serve: the loop ends when the queue is empty for once')
WO = '        waits.setdefault(tenant, []).append(tick - arrives)\n    return waits\n'
add(S, WO, WO.replace('tick - arrives', 'tick'), 'waits: the tick of service is given as the wait')
add(S, WO, WO.replace('tick - arrives', 'arrives - tick'), 'waits: below zero')
add(S, WO, WO.replace('waits.setdefault(tenant, []).append(tick - arrives)', 'waits[tenant] = [tick - arrives]'), 'waits: only the last request of a tenant is kept')
add(S, '    return f"{sum(waits) / len(waits):.1f}, {max(waits)}"\n', '    return f"{sum(waits) / len(waits):.1f}, {min(waits)}"\n', 'told: the shortest wait is given as the longest')
add(S, '    return f"{sum(waits) / len(waits):.1f}, {max(waits)}"\n', '    return f"{sum(waits) / 2:.1f}, {max(waits)}"\n', 'told: the sum is divided by two')
add(S, '    (1, "bolt"), (2, "core"), (4, "bolt"),\n', '    (1, "bolt"), (2, "core"), (3, "bolt"),\n', 'one request of the input arrives a tick sooner')
add(S, '    (1, "bolt"), (2, "core"), (4, "bolt"),\n', '    (1, "bolt"), (2, "bolt"), (4, "bolt"),\n', 'one request of the input comes from another tenant')
add(S, "{REQUESTS[shipped.index(tick)][1]:<12}{REQUESTS[fair.index(tick)][1]}", "{REQUESTS[fair.index(tick)][1]:<12}{REQUESTS[shipped.index(tick)][1]}", 'the output puts the two orders in the wrong columns')
add(S, '    for tick in range(len(REQUESTS)):\n', '    for tick in range(len(REQUESTS) - 1):\n', 'the output leaves the last tick out')
add(S, "{told(before[tenant]):<12}{told(after[tenant])}", "{told(after[tenant]):<12}{told(before[tenant])}", 'the output puts the waits in the wrong columns')
add(S, '        every_after += after[tenant]\n', '        every_after += before[tenant]\n', 'the output adds up the waits as shipped twice')

A = 'practice_answer.py'
AD = '    count = 0\n    for arrives, other, number in waiting:\n        if other == tenant:\n            count += 1\n    return count < cap\n# --- answer ends ---'
add(A, AD, AD.replace('if other == tenant:', 'if other != tenant:'), 'answer: the requests of the other tenants are counted')
add(A, AD, AD.replace('return count < cap', 'return count <= cap'), 'answer: one request too many is let in')
add(A, AD, AD.replace('return count < cap', 'return count < cap - 1'), 'answer: one request too few is let in')
add(A, AD, AD.replace('count += 1', 'count += 2'), 'answer: every waiting request counts twice')
add(A, AD, AD.replace('return count < cap', 'return len(waiting) < cap'), 'answer: the cap is for the whole queue')
add(A, AD, AD.replace('return count < cap', 'return count > cap'), 'answer: turned around')
add(A, '            if admit(waiting, requests[arrived][1], cap):\n', '            if not admit(waiting, requests[arrived][1], cap):\n', 'answer: serve lets in what admit refuses')
add(A, '                refused.append(arrived)\n', '                refused.append(arrived + 1)\n', 'answer: the numbers of the refused requests are one too high')
add(A, 'CAP = 5 ', 'CAP = 6 ', 'answer: a tenant may have six requests waiting')
add(A, '            last = max(last, served_at[number])\n', '            last = min(last, served_at[number])\n', 'answer: the output gives the first tick as the last')

R2 = 'starter.py'
add(R2, '    if got is not False:\n', '    if got is False:\n', 'starter: the first check is turned around')
add(R2, '    if got is not True:\n        print(f"NOT OK: the requests of other tenants', '    if got is True:\n        print(f"NOT OK: the requests of other tenants', 'starter: the second check is turned around')
add(R2, '    if got is not True:\n        print(f"NOT OK: with 4 requests waiting', '    if got is True:\n        print(f"NOT OK: with 4 requests waiting', 'starter: the last check is turned around')
add(R2, '    got = admit(five, "bolt", 5)\n', '    got = admit([], "bolt", 5)\n', 'starter: the second check hands over an empty queue')
add(R2, '    got = admit(five[:4], "acme", 5)\n', '    got = admit(five[:3], "acme", 5)\n', 'starter: the last check has three requests waiting')
add(R2, '    got = admit(five, "acme", 5)\n', '    got = admit(five, "acme", 4)\n', 'starter: the first check has a cap of four')
add(R2, "gets the next one refused; got {got!r}\")\n        sys.exit(1)\n", "gets the next one refused; got {got!r}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "bolt has nothing waiting; got {got!r}\")\n        sys.exit(1)\n", "bolt has nothing waiting; got {got!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "the fifth is let in; got {got!r}\")\n        sys.exit(1)\n", "the fifth is let in; got {got!r}\")\n", 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-fair-turns.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
