"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/send-requests-only-to-a-replica-that-is-ready/python/src/ready_not_alive')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
AL = '    return second < begins or second >= up\n'
add(S, AL, '    return second <= begins or second >= up\n', 'alive: a process still runs in the second its restart begins')
add(S, AL, '    return second < begins or second > up\n', 'alive: a process is up one second late')
add(S, AL, '    return second < begins or second >= loaded\n', 'alive: only a replica that is ready counts as alive')
add(S, AL, '    return second >= up\n', 'alive: before its restart a replica does not count')
RE = '    return second < begins or second >= loaded\n'
add(S, RE, '    return second < begins or second >= up\n', 'ready: a replica is ready as soon as its process is up')
add(S, RE, '    return second < begins or second > loaded\n', 'ready: a replica is ready one second late')
add(S, RE, '    return second <= begins or second >= loaded\n', 'ready: a replica is ready in the second its restart begins')
add(S, '        if check(times, second):\n', '        if not check(times, second):\n', 'serving: the replicas that fail the check')
add(S, '        if check(times, second):\n', '        if alive(times, second):\n', 'serving: the check is not asked')
add(S, '            names.append(name)\n', '            names.insert(0, name)\n', 'serving: the replicas come in reverse order')
add(S, '    return names[turn % len(names)]\n', '    return names[0]\n', 'route: the first replica takes every request')
add(S, '    return names[turn % len(names)]\n', '    return names[(turn + 1) % len(names)]\n', 'route: the turn is one off')
add(S, '    if not names:\n        return None\n', '    if not names:\n        return "a"\n', 'route: with no replica, the first one is named')
FA = '''    for second in range(first, last + 1):
        name = route(second, serving(rollout, second, check))
        if name is None or not ready(rollout[name], second):
            count += 1
    return count
'''
add(S, FA, FA.replace('range(first, last + 1)', 'range(first, last)'), 'failed: the last second is left out')
add(S, FA, FA.replace('if name is None or not ready(rollout[name], second):', 'if name is not None and not ready(rollout[name], second):'), 'failed: a request that no replica takes does not count')
add(S, FA, FA.replace('not ready(rollout[name], second)', 'not alive(rollout[name], second)'), 'failed: a request to a replica that is alive counts as answered')
add(S, FA, FA.replace('serving(rollout, second, check)', 'serving(rollout, first, check)'), 'failed: the replicas are looked at once, at the first second')
add(S, FA, FA.replace('route(second, serving', 'route(0, serving'), 'failed: every request is the first one')
add(S, '    "a": (0, 5, 50),\n', '    "a": (0, 5, 40),\n', 'one replica of the input loads faster')
add(S, '    "b": (60, 65, 110),\n', '    "b": (40, 45, 90),\n', 'one restart of the input begins before the replica before it is ready')
add(S, 'SECONDS = 180 ', 'SECONDS = 170 ', 'the input ends ten seconds early')
add(S, '        cuts.update(times)\n', '        cuts.add(times[0])\n', 'the output cuts the time only where a restart begins')
add(S, '        last = after - 1\n', '        last = after\n', 'the output lets each stretch run one second into the next')
add(S, '        are_ready = " ".join(serving(ROLLOUT, first, ready))\n', '        are_ready = " ".join(serving(ROLLOUT, first, alive))\n', 'the output shows the replicas that are alive as ready')
add(S, '    shipped = failed(ROLLOUT, 0, SECONDS - 1, alive)\n', '    shipped = failed(ROLLOUT, 0, SECONDS - 1, ready)\n', 'the output shows the rule as what shipped')
add(S, '        ruled = failed(ROLLOUT, first, last, ready)\n', '        ruled = failed(ROLLOUT, first, last, alive)\n', 'the output shows what shipped in the column of the rule')

A = 'practice_answer.py'
VE = '''    if not is_alive:
        return "restart"
    if not is_ready and waited > LIMIT:
        return "restart"
    return "leave"
# --- answer ends ---'''
add(A, VE, VE.replace('waited > LIMIT', 'waited >= LIMIT'), 'answer: at exactly the limit a replica is restarted')
add(A, VE, VE.replace('if not is_ready and waited > LIMIT:', 'if waited > LIMIT:'), 'answer: the limit forgets to ask whether the replica is ready')
add(A, VE, VE.replace('if not is_ready and waited > LIMIT:', 'if not is_ready or waited > LIMIT:'), 'answer: a replica that is not ready is restarted, as shipped')
add(A, VE, VE.replace('    if not is_alive:\n        return "restart"\n', ''), 'answer: a process that does not run is left alone')
add(A, VE, VE.replace('    if not is_ready and waited > LIMIT:\n        return "restart"\n', ''), 'answer: a stuck replica loads forever')
add(A, VE, VE.replace('    return "leave"\n', '    return "restart"\n'), 'answer: everything is restarted')
add(A, '        is_ready = waited >= load\n', '        is_ready = waited > load\n', 'answer: its demonstration takes a model for ready one look late')
add(A, '            since = second\n', '            since = 0\n', 'answer: its demonstration forgets when the process came up again')
add(A, '            return since + load, restarts\n', '            return second, restarts\n', 'answer: its demonstration gives the second of the look, and not of the load')
add(A, '            restarts += 1\n', '            restarts += 2\n', 'answer: its demonstration counts every restart twice')
add(A, '    return None, restarts\n', '    return give_up, restarts\n', 'answer: its demonstration calls a replica ready when it gives up')
add(A, 'LIMIT = 120 ', 'LIMIT = 60 ', 'answer: the limit of the input is one minute')
add(A, 'LOADS = [20, 45, 90, 200] ', 'LOADS = [20, 45, 90, 100] ', 'answer: no model of the input is too slow for the limit')
add(A, 'EVERY = 30 ', 'EVERY = 20 ', 'answer: the supervisor of the input looks every 20 seconds')
add(A, '        if second is None:\n', '        if second is not None:\n', 'answer: the output gives each line to the other case')

R2 = 'starter.py'
add(R2, '    got = verdict(True, False, 20)\n    if got != "leave":\n', '    got = verdict(True, False, 20)\n    if got not in ("leave", "restart"):\n', 'starter: the first check takes either answer')
add(R2, '    got = verdict(False, False, 20)\n    if got != "restart":\n', '    got = verdict(False, False, 20)\n    if got not in ("leave", "restart"):\n', 'starter: the second check takes either answer')
add(R2, '    got = verdict(True, False, 130)\n    if got != "restart":\n', '    got = verdict(True, False, 130)\n    if got not in ("leave", "restart"):\n', 'starter: the third check takes either answer')
add(R2, '    got = verdict(True, True, 500)\n    if got != "leave":\n', '    got = verdict(True, True, 500)\n    if got not in ("leave", "restart"):\n', 'starter: the fourth check takes either answer')
add(R2, '    got = verdict(True, False, LIMIT)\n    if got != "leave":\n', '    got = verdict(True, False, LIMIT)\n    if got not in ("leave", "restart"):\n', 'starter: the last check takes either answer')
add(R2, '    got = verdict(True, False, 20)\n    if got != "leave":\n', '    got = verdict(True, False, 20)\n    if got == "leave":\n', 'starter: the first check is turned around')
add(R2, '    got = verdict(True, True, 500)\n    if got != "leave":\n', '    got = verdict(True, True, 500)\n    if got == "leave":\n', 'starter: the fourth check is turned around')
add(R2, 'still loading: leave; got {got!r}")\n        sys.exit(1)\n', 'still loading: leave; got {got!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'does not run: restart; got {got!r}")\n        sys.exit(1)\n', 'does not run: restart; got {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, 'past the limit: restart; got {got!r}")\n        sys.exit(1)\n', 'past the limit: restart; got {got!r}")\n', 'starter: the third check reports and goes on')
add(R2, 'however long it took: leave; got {got!r}")\n        sys.exit(1)\n', 'however long it took: leave; got {got!r}")\n', 'starter: the fourth check reports and goes on')
add(R2, 'there is still time: leave; got {got!r}")\n        sys.exit(1)\n', 'there is still time: leave; got {got!r}")\n', 'starter: the last check reports and goes on')
add(R2, '    if not is_ready:\n        return "restart"\n    return "leave"\n', '    if not is_alive:\n        return "restart"\n    return "leave"\n', 'starter: as shipped only a process that does not run is restarted')
add(R2, '        is_ready = waited >= load\n', '        is_ready = waited > load\n', 'starter: its demonstration takes a model for ready one look late')
add(R2, 'LIMIT = 120 ', 'LIMIT = 60 ', 'starter: the limit of the input is one minute')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-ready-not-alive.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
