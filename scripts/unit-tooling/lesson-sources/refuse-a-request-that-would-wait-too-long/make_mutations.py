"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/refuse-a-request-that-would-wait-too-long/python/src/load_shedding')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
O = '    answered = []\n    free_at = 0.0\n    for arrive in arrivals:\n        start = max(arrive, free_at)\n        free_at = start + service\n        answered.append(free_at)\n    return answered\n'
add(S, O, O.replace('start = max(arrive, free_at)', 'start = free_at'), 'as shipped: an idle replica does not wait for the request to arrive')
add(S, O, O.replace('start = max(arrive, free_at)', 'start = arrive'), 'as shipped: every request starts the moment it arrives')
add(S, O, O.replace('free_at = start + service', 'free_at = arrive + service'), 'as shipped: the replica is free a service time after the arrival')
add(S, O, O.replace('answered.append(free_at)', 'answered.append(start)'), 'as shipped: the start is returned for the answer')
add(S, O, O.replace('free_at = 0.0', 'free_at = 1.0'), 'as shipped: the replica is busy for the first second')
add(S, O, O.replace('start = max(arrive, free_at)', 'start = min(arrive, free_at)'), 'as shipped: a request starts at the earlier of the two moments')
R = '    answered = []\n    free_at = 0.0\n    for arrive in arrivals:\n        start = max(arrive, free_at)\n        if start + service - arrive > patience:\n            answered.append(None)\n            continue\n        free_at = start + service\n        answered.append(free_at)\n    return answered\n'
add(S, R, R.replace('if start + service - arrive > patience:', 'if start + service - arrive >= patience:'), 'the rule: an answer at the very moment the caller would leave is refused')
add(S, R, R.replace('if start + service - arrive > patience:', 'if start - arrive > patience:'), 'the rule: the time of the answer itself is not counted')
add(S, R, R.replace('if start + service - arrive > patience:', 'if start + service > patience:'), 'the rule: the patience is counted from the moment zero')
add(S, R, R.replace('            answered.append(None)\n            continue\n', '            answered.append(None)\n'), 'the rule: a refused request is answered all the same')
add(S, R, R.replace('            continue\n', '            break\n'), 'the rule: nothing is looked at after the first refusal')
add(S, R, R.replace('        if start + service - arrive > patience:\n            answered.append(None)\n            continue\n        free_at = start + service\n', '        free_at = start + service\n        if free_at - arrive > patience:\n            answered.append(None)\n            continue\n'), 'the rule: a refused request still takes its turn at the replica')
add(S, R, R.replace('answered.append(None)', 'answered.append(0.0)'), 'the rule: a refusal is written as an answer at the moment zero')
add(S, R, R.replace('start = max(arrive, free_at)', 'start = free_at'), 'the rule: an idle replica does not wait for the request to arrive')
add(S, R, R.replace('        free_at = start + service\n        answered.append(free_at)\n    return answered\n', '        free_at = start + service\n        answered.append(start)\n    return answered\n'), 'the rule: the start is returned for the answer')
I = '    count = 0\n    for place in range(len(arrivals)):\n        if answered[place] is not None and answered[place] - arrivals[place] <= patience:\n            count += 1\n    return count\n'
add(S, I, I.replace('answered[place] is not None and ', ''), 'in_time: a refusal is taken for an answer')
add(S, I, I.replace('<= patience', '< patience'), 'in_time: an answer at the very moment the caller would leave does not count')
add(S, I, I.replace('count += 1', 'count += 2'), 'in_time: every answer counts twice')
add(S, I, I.replace('answered[place] - arrivals[place] <= patience', 'answered[place] <= patience'), 'in_time: the patience is counted from the moment zero')
add(S, I, I.replace('answered[place] - arrivals[place] <= patience', 'answered[place] - arrivals[place] > patience'), 'in_time: the late answers are counted')
U = '    last = 0.0\n    for moment in answered:\n        if moment is not None and moment > last:\n            last = moment\n    return last\n'
add(S, U, U.replace('moment is not None and moment > last', 'moment is not None and moment < last'), 'busy_until: the earliest answer')
add(S, U, U.replace('moment is not None and moment > last', 'moment is not None'), 'busy_until: the last answer in the list, not the latest')
add(S, U, U.replace('last = 0.0', 'last = 1.0'), 'busy_until: an idle replica is busy for a second')
C = '    if moment is None:\n        return f"refused at {arrive:.1f}"\n    if moment - arrive > patience:\n        return f"answered at {moment:4.1f}, too late"\n    return f"answered at {moment:4.1f}"\n'
add(S, C, C.replace('if moment - arrive > patience:', 'if moment - arrive >= patience:'), 'cell: an answer at the very moment the caller would leave is called too late')
add(S, C, C.replace('return f"refused at {arrive:.1f}"', 'return f"refused at {arrive:.0f}"'), 'cell: the moment of a refusal loses its decimal')
add(S, C, C.replace('too late"\n    return f"answered at {moment:4.1f}"\n', 'too late"\n    return f"answered at {moment:.1f}"\n'), 'cell: an answer in time is written without its width')
add(S, '    old = run_shipped(ARRIVALS, SERVICE)\n', '    old = run(ARRIVALS, SERVICE, PATIENCE)\n', 'the output runs the rule under the name of what shipped')
add(S, '    new = run(ARRIVALS, SERVICE, PATIENCE)\n', '    new = run(ARRIVALS, SERVICE, PATIENCE + 1.5)\n', 'the output runs the rule with more patience')
add(S, 'SERVICE = 2.0 ', 'SERVICE = 1.5 ', 'a faster replica')
add(S, 'PATIENCE = 5.0 ', 'PATIENCE = 4.0 ', 'less patience')
add(S, '    late = len(ARRIVALS) - in_time(ARRIVALS, old, PATIENCE)\n', '    late = len(ARRIVALS) - in_time(ARRIVALS, new, PATIENCE)\n', 'the output counts the late answers in the wrong run')
add(S, '    refused = new.count(None)\n', '    refused = old.count(None)\n', 'the output counts the refusals in the wrong run')
add(S, '4.0, 4.5, 5.0, 5.5]', '4.0, 4.5, 5.0, 6.5]', 'the last request comes a second later')
add(S, 'answered after the caller left, busy until {busy_until(old):.1f}")', 'answered after the caller left, busy until {busy_until(new):.1f}")', 'the output gives the wrong end of the work as shipped')

A = 'practice_answer.py'
K = '    earliest = free_at - (patience - service)\n    return max(earliest - arrive, 0.0)\n# --- answer ends ---'
add(A, K, K.replace('free_at - (patience - service)', 'free_at - patience - service'), 'answer: the service time is taken away, not given back')
add(A, K, K.replace('free_at - (patience - service)', 'free_at - patience'), 'answer: the service time is forgotten')
add(A, K, K.replace('free_at - (patience - service)', 'free_at'), 'answer: the caller waits until the replica is free')
add(A, K, K.replace('max(earliest - arrive, 0.0)', 'earliest - arrive'), 'answer: the wait can be less than nothing')
add(A, K, K.replace('max(earliest - arrive, 0.0)', 'max(earliest - arrive, 1.0)'), 'answer: the wait is at least a second')
add(A, K, K.replace('max(earliest - arrive, 0.0)', 'max(arrive - earliest, 0.0)'), 'answer: the difference is taken the wrong way round')
add(A, K, K.replace('max(earliest - arrive, 0.0)', 'max(earliest, 0.0)'), 'answer: the moment is returned, not the wait')
add(A, '        if start + service - arrive > patience:\n            out.append((place + 1, arrive, free_at))\n', '        if start + service - arrive >= patience:\n            out.append((place + 1, arrive, free_at))\n', 'answer: its refused turns away an answer at the very moment')
add(A, '            out.append((place + 1, arrive, free_at))\n', '            out.append((place, arrive, free_at))\n', 'answer: the requests are numbered from zero')
add(A, '            out.append((place + 1, arrive, free_at))\n            continue\n', '            out.append((place + 1, arrive, free_at))\n', 'answer: a refused request still takes its turn in refused')
add(A, '        if wait > 1.0:\n            early += 1\n', '        if wait >= 1.0:\n            early += 1\n', 'answer: a hint of exactly one second counts as too early')
add(A, '        if wait < 1.0:\n            late += 1\n', '        if wait <= 1.0:\n            late += 1\n', 'answer: a hint of exactly one second counts as too late')
add(A, '{free_at:>12.1f}{wait:>14.1f}', '{wait:>12.1f}{free_at:>14.1f}', 'answer: two columns of the output change places')

R2 = 'starter.py'
add(R2, '    if got != 1.5:\n', '    if got == 1.5:\n', 'starter: the first check is turned around')
add(R2, '    if got != 0.0:\n', '    if got == 0.0:\n', 'starter: the second check is turned around')
add(R2, '    got = retry_after(1.5, 6.0, SERVICE, PATIENCE)\n', '    got = retry_after(2.0, 6.0, SERVICE, PATIENCE)\n', 'starter: the first check asks about request 5, whose right answer is the second that shipped')
add(R2, '    got = retry_after(0.0, 0.0, SERVICE, PATIENCE)\n', '    got = retry_after(3.0, 6.0, SERVICE, PATIENCE)\n', 'starter: the second check asks about a request whose wait is exactly nothing')
add(R2, 'come back in 1.5; got {got:.1f}")\n        sys.exit(1)\n', 'come back in 1.5; got {got:.1f}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'and never less; got {got:.1f}")\n        sys.exit(1)\n', 'and never less; got {got:.1f}")\n', 'starter: the second check reports and goes on')
add(R2, 'As shipped every caller is told one second."""\n    return 1.0\n', 'As shipped every caller is told one second."""\n    return 0.0\n', 'starter: as shipped every caller is told to come back at once')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-load-shedding.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
