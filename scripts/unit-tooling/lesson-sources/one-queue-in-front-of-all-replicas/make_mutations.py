"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/one-queue-in-front-of-all-replicas/python/src/one_queue')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '    return turn % len(free_at)\n', '    return 0\n', 'in turn: always the first replica')
add(S, '    return turn % len(free_at)\n', '    return (turn + 1) % len(free_at)\n', 'in turn: the turns start at the second replica')
add(S, '    return turn % len(free_at)\n', '    return turn % 3\n', 'in turn: always three replicas')
FF = '    return min(range(len(free_at)), key=lambda replica: free_at[replica])\n'
add(S, FF, FF.replace('min(', 'max('), 'first free: the replica that is free last')
add(S, FF, FF.replace('free_at[replica])', '(free_at[replica], -replica))'), 'first free: of several the highest number')
add(S, FF, '    return min(free_at)\n', 'first free: the second and not the replica')
add(S, FF, FF.replace('range(len(free_at))', 'range(1, len(free_at))') if False else FF.replace('free_at[replica])', 'free_at[replica] // 10)'), 'first free: seconds within ten of each other count as the same')
SV = '        replica = choose(turn, free_at)\n        start = max(arrives, free_at[replica])\n        free_at[replica] = start + needs\n        served.append((replica, start - arrives))\n    return served\n'
add(S, SV, SV.replace('start = max(arrives, free_at[replica])', 'start = free_at[replica]'), 'serve: a request starts when the replica is free, even before it arrives')
add(S, SV, SV.replace('start = max(arrives, free_at[replica])', 'start = arrives'), 'serve: a request starts when it arrives, whatever the replica is doing')
add(S, SV, SV.replace('start = max(arrives, free_at[replica])', 'start = min(arrives, free_at[replica])'), 'serve: the earlier of the two seconds')
add(S, SV, SV.replace('free_at[replica] = start + needs', 'free_at[replica] = arrives + needs'), 'serve: the wait is left out of when the replica is free')
add(S, SV, SV.replace('free_at[replica] = start + needs', 'free_at[replica] = start'), 'serve: work takes no time')
add(S, SV, SV.replace('free_at[replica] = start + needs', 'free_at[replica] += needs'), 'serve: the idle seconds of a replica are forgotten')
add(S, SV, SV.replace('served.append((replica, start - arrives))', 'served.append((replica, start))'), 'serve: the start is given as the wait')
add(S, SV, SV.replace('served.append((replica, start - arrives))', 'served.append((start - arrives, replica))'), 'serve: the wait and the replica change places')
add(S, SV, SV.replace('served.append((replica, start - arrives))', 'served.append((replica, start - arrives + 1))'), 'serve: every wait is a second longer')
add(S, SV, SV.replace('replica = choose(turn, free_at)', 'replica = choose(turn + 1, free_at)'), 'serve: the turns are counted from one')
add(S, SV, SV.replace('replica = choose(turn, free_at)', 'replica = choose(turn, list(reversed(free_at)))'), 'serve: the replicas are handed over in the opposite order')
add(S, '    free_at = [0] * replicas\n', '    free_at = [0] * (replicas + 1)\n', 'serve: one replica too many')
add(S, '    free_at = [0] * replicas\n', '    free_at = [1] * replicas\n', 'serve: no replica is free in the first second')
add(S, '    for turn, (arrives, needs) in enumerate(requests):\n        replica = choose(turn, free_at)\n', '    for turn, (arrives, needs) in enumerate(requests[:-1]):\n        replica = choose(turn, free_at)\n', 'serve: the last request is dropped')
add(S, '        out.append(wait)\n', '        out.append(replica)\n', 'waits: the replicas are given')
add(S, '    replica, wait = pair\n', '    wait, replica = pair\n', 'told: the two numbers change places')
add(S, '    return f"replica {replica}, waits {wait}"\n', '    return f"replica {replica + 1}, waits {wait}"\n', 'told: the replicas are counted from one')
add(S, 'REPLICAS = 3\n', 'REPLICAS = 2\n', 'two replicas')
add(S, '    (0, 30), (2, 3), (4, 3), (6, 3), (8, 3), (10, 30),\n', '    (0, 30), (2, 3), (4, 3), (6, 3), (8, 3), (10, 3),\n', 'one long request of the input is short')
add(S, '    shipped = serve(REQUESTS, REPLICAS, in_turn)\n', '    shipped = serve(REQUESTS, REPLICAS, first_free)\n', 'the output serves both columns from one queue')
add(S, '    queued = serve(REQUESTS, REPLICAS, first_free)\n', '    queued = serve(REQUESTS, REPLICAS, in_turn)\n', 'the output serves both columns in turn')
add(S, '        print(f"{number + 1:<9}{arrives:<9}{needs:<7}', '        print(f"{number:<9}{arrives:<9}{needs:<7}', 'the output counts the requests from zero')
add(S, '{sum(all_waits) / len(all_waits):<11.2f}', '{sum(all_waits) / REPLICAS:<11.2f}', 'the output divides the waits by the number of replicas')
add(S, '{max(all_waits):<14}', '{min(all_waits):<14}', 'the output gives the shortest wait as the longest')
add(S, '    for name, served in [("in turn", shipped), ("one queue", queued)]:\n', '    for name, served in [("in turn", queued), ("one queue", shipped)]:\n', 'the output puts the two results under the wrong names')

A = 'practice_answer.py'
add(A, '    free_at = list(ready_at)\n', '    free_at = ready_at\n', 'answer: the list that is handed in is changed')
add(A, '    free_at = list(ready_at)\n', '    free_at = sorted(ready_at)\n', 'answer: the seconds are put in order')
add(A, '    free_at = list(ready_at)\n', '    free_at = [0] * len(ready_at)\n', 'answer: every replica is free from the start')
add(A, '    free_at = list(ready_at)\n', '    free_at = [max(ready_at)] * len(ready_at)\n', 'answer: every replica waits for the last one')
add(A, '    free_at = list(ready_at)\n', '    free_at = list(reversed(ready_at))\n', 'answer: the replicas are numbered from the other end')
AV = '        start = max(arrives, free_at[replica])\n        free_at[replica] = start + needs\n        served.append((replica, start - arrives))\n    return served\n# --- answer ends ---'
add(A, AV, AV.replace('start = max(arrives, free_at[replica])', 'start = max(arrives, ready_at[replica])'), 'answer: only the second at which a replica is ready holds a request back')
add(A, 'READY_AT = [0, 0, 12]\n', 'READY_AT = [0, 0, 10]\n', 'answer: the new replica is ready two seconds sooner')
add(A, '    before = serve(REQUESTS, [0, 0, 0], first_free)\n', '    before = serve(REQUESTS, [0, 0, 0], in_turn)\n', 'answer: the output compares with in turn')
add(A, '{told(before[number]):<26}{told(queued[number])}', '{told(queued[number]):<26}{told(before[number])}', 'answer: the two columns change places')
# In practice_answer.py a copy handed to serve changes nothing that a run can see (its serve is right), so that
# change is made in the starter, where the checks have to catch a wrong version.

R2 = 'starter.py'
add(R2, '    if got != (1, 1):\n', '    if got == (1, 1):\n', 'starter: the first check is turned around')
add(R2, '    if READY_AT != [0, 0, 12]:\n', '    if READY_AT == [0, 0, 12]:\n', 'starter: the second check is turned around')
add(R2, '    if got != (1, 0):\n', '    if got == (1, 0):\n', 'starter: the last check is turned around')
add(R2, '    got = queued[2]\n', '    got = queued[1]\n', 'starter: the first check looks at the second request')
add(R2, '    queued = serve(REQUESTS, READY_AT, first_free)\n', '    queued = serve(REQUESTS, list(READY_AT), first_free)\n', 'starter: the function is handed a copy, so a changed list is not seen')
add(R2, '    if READY_AT != [0, 0, 12]:\n', '    if len(READY_AT) != 3:\n', 'starter: the second check counts the replicas only')
add(R2, '    got = serve(REQUESTS, [12, 0, 0], first_free)[0]\n', '    got = serve(REQUESTS, [0, 12, 0], first_free)[1]\n', 'starter: the last check asks about a list that is in order after one step')
add(R2, '    if got != (1, 0):\n', '    if got[1] != 0:\n', 'starter: the last check looks at the wait only')
add(R2, 'and waits a second; got {got!r}")\n        sys.exit(1)\n', 'and waits a second; got {got!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'when the replicas are ready; got {READY_AT!r}")\n        sys.exit(1)\n', 'when the replicas are ready; got {READY_AT!r}")\n', 'starter: the second check reports and goes on')
add(R2, 'the first request goes to replica 1; got {got!r}")\n        sys.exit(1)\n', 'the first request goes to replica 1; got {got!r}")\n', 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-one-queue.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
