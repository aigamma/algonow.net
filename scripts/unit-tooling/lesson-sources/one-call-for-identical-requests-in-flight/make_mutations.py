"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/one-call-for-identical-requests-in-flight/python/src/single_flight')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
P = '''        if prompt in ready and ready[prompt] <= arrival:
            answers.append(("cache", arrival))
        else:
            calls += 1
            done = arrival + duration
            if prompt not in ready:
                ready[prompt] = done
            answers.append(("call", done))
    return calls, answers
'''
add(S, P, P.replace('ready[prompt] <= arrival', 'ready[prompt] < arrival'), 'as shipped: a request at the moment the call is done misses the cache')
add(S, P, P.replace('if prompt in ready and ready[prompt] <= arrival:', 'if prompt in ready:'), 'as shipped: a prompt that was asked before is answered from the cache at once')
add(S, P, P.replace('            if prompt not in ready:\n                ready[prompt] = done\n', '            ready[prompt] = done\n'), 'as shipped: every later call pushes back the time from which the answer is in the cache')
add(S, P, P.replace('            calls += 1\n            done = arrival + duration\n', '            done = arrival + duration\n'), 'as shipped: the calls are not counted')
add(S, P, P.replace('answers.append(("call", done))', 'answers.append(("call", arrival))'), 'as shipped: a call is answered when it starts')
add(S, P, P.replace('answers.append(("cache", arrival))', 'answers.append(("cache", ready[prompt]))'), 'as shipped: a request from the cache is answered when the first call was done')
add(S, P, P.replace('done = arrival + duration', 'done = arrival + 2 * duration'), 'as shipped: a call takes twice as long')
R = '''        if prompt not in ready:
            calls += 1
            ready[prompt] = arrival + duration
            answers.append(("call", ready[prompt]))
        elif ready[prompt] <= arrival:
            answers.append(("cache", arrival))
        else:
            answers.append(("wait", ready[prompt]))
    return calls, answers
'''
add(S, R, R.replace('elif ready[prompt] <= arrival:', 'elif ready[prompt] < arrival:'), 'rule: a request at the moment the call is done waits')
add(S, R, R.replace('answers.append(("wait", ready[prompt]))', 'answers.append(("wait", arrival + duration))'), 'rule: a request that waits is answered as if it had made a call of its own')
add(S, R, R.replace('answers.append(("wait", ready[prompt]))', 'answers.append(("wait", arrival))'), 'rule: a request that waits is answered at once')
add(S, R, R.replace('            answers.append(("wait", ready[prompt]))\n', '            calls += 1\n            answers.append(("wait", ready[prompt]))\n'), 'rule: a request that waits is counted as a call')
add(S, R, R.replace('ready[prompt] = arrival + duration', 'ready[prompt] = duration'), 'rule: the call is done at the same time whenever it starts')
add(S, R, R.replace('        elif ready[prompt] <= arrival:\n            answers.append(("cache", arrival))\n        else:\n            answers.append(("wait", ready[prompt]))\n', '        else:\n            answers.append(("wait", ready[prompt]))\n'), 'rule: every later request waits, and none is answered from the cache')
add(S, R, R.replace('answers.append(("cache", arrival))', 'answers.append(("cache", ready[prompt]))'), 'rule: a request from the cache is answered when the call was done')
add(S, R, R.replace('answers.append(("call", ready[prompt]))', 'answers.append(("wait", ready[prompt]))'), 'rule: the request that starts the call is said to wait')
add(S, R, R.replace('        if prompt not in ready:\n', '        if not ready:\n'), 'rule: only the very first request starts a call')
Wt = '''    total = 0.0
    for (arrival, prompt), (how, answered) in zip(requests, answers):
        total += answered - arrival
    return total
'''
add(S, Wt, Wt.replace('total += answered - arrival', 'total += answered'), 'waited: the times of the answers are added up, and not the waits')
add(S, Wt, Wt.replace('total += answered - arrival', 'total = answered - arrival'), 'waited: only the last wait is kept')
add(S, Wt, Wt.replace('total += answered - arrival', 'total += arrival - answered'), 'waited: the waits are counted the other way round')
add(S, 'DURATION = 3.0 ', 'DURATION = 2.0 ', 'a call takes two seconds')
add(S, '    shipped_calls, shipped = serve_shipped(REQUESTS, DURATION)\n', '    shipped_calls, shipped = serve(REQUESTS, DURATION)\n', 'the output serves both columns with the rule')
add(S, '    calls, answers = serve(REQUESTS, DURATION)\n', '    calls, answers = serve_shipped(REQUESTS, DURATION)\n', 'the output serves both columns as shipped')
add(S, "{how}, answered {round(at, 1)}", "{how_shipped}, answered {round(at, 1)}", 'the output writes what shipped did in the column of the rule')
add(S, '        if prompt not in prompts:\n            prompts.append(prompt)\n', '        prompts.append(prompt)\n', 'the output counts every request as a different prompt')
add(S, 'the requests waited {waited(REQUESTS, answers):.1f} seconds in all', 'the requests waited {waited(REQUESTS, shipped):.1f} seconds in all', 'the output gives the waiting of what shipped twice')
add(S, '    (1.1, "refund policy"), (1.4, "refund policy"), (2.0, "opening hours"), (2.6, "refund policy"),', '    (1.1, "refund policy"), (1.4, "refund policy"), (2.0, "opening hours"), (2.6, "opening hours"),', 'one request of the input asks the other prompt')

A = 'practice_answer.py'
F = '    return arrival - done <= ttl\n# --- answer ends ---'
add(A, F, F.replace('arrival - done <= ttl', 'arrival - done < ttl'), 'answer: an answer dies at its last second')
add(A, F, F.replace('arrival - done <= ttl', 'arrival - done <= TTL'), 'answer: the constant is used and not the value that is handed in')
add(A, F, F.replace('arrival - done <= ttl', 'done - arrival <= ttl'), 'answer: the age is counted the wrong way round')
add(A, F, F.replace('arrival - done <= ttl', 'arrival <= ttl'), 'answer: the time of the request is compared with the time to live')
add(A, F, F.replace('arrival - done <= ttl', 'arrival - done >= ttl'), 'answer: old answers are the fresh ones')
SV = '''        if prompt in ready and ready[prompt] > arrival:
            answers.append(("wait", ready[prompt]))
        elif prompt in ready and fresh(ready[prompt], arrival, ttl):
            answers.append(("cache", arrival))
        else:
            calls += 1
            ready[prompt] = arrival + duration
            answers.append(("call", ready[prompt]))
'''
add(A, SV, SV.replace('elif prompt in ready and fresh(ready[prompt], arrival, ttl):', 'elif prompt in ready:'), 'answer: serve does not ask whether the answer is fresh')
add(A, SV, SV.replace('if prompt in ready and ready[prompt] > arrival:', 'if prompt in ready and ready[prompt] >= arrival:'), 'answer: a request at the moment the call is done waits')
add(A, SV, SV.replace('fresh(ready[prompt], arrival, ttl)', 'fresh(arrival, ready[prompt], ttl)'), 'answer: serve hands the two times over the wrong way round')
add(A, SV, SV.replace('            ready[prompt] = arrival + duration\n', '            ready.setdefault(prompt, arrival + duration)\n'), 'answer: a new call does not renew the time of the answer')
add(A, 'TTL = 60.0 ', 'TTL = 600.0 ', 'answer: an answer lives ten minutes')
add(A, '    requests = REQUESTS + LATER\n', '    requests = REQUESTS + LATER[:5]\n', 'answer: the last request is left out')
add(A, '    (61.0, "refund policy"), (62.5, "opening hours"), (64.3, "refund policy"), (64.8, "refund policy"),', '    (61.0, "refund policy"), (62.5, "opening hours"), (64.3, "refund policy"), (68.8, "refund policy"),', 'answer: one later request comes after the new call is done')

R2 = 'starter.py'
add(R2, '    got = fresh(3.0, 70.0, TTL)\n    if got is not False:\n', '    got = fresh(3.0, 70.0, TTL)\n    if got is False:\n', 'starter: the first check is turned around')
add(R2, '    got = fresh(3.0, 40.0, TTL)\n    if got is not True:\n', '    got = fresh(3.0, 40.0, TTL)\n    if got is True:\n', 'starter: the second check is turned around')
add(R2, '    got = fresh(3.0, 63.0, TTL)\n    if got is not True:\n', '    got = fresh(3.0, 63.0, TTL)\n    if got is True:\n', 'starter: the third check is turned around')
add(R2, '    got = fresh(50.0, 70.0, 10.0)\n    if got is not False:\n', '    got = fresh(50.0, 70.0, 10.0)\n    if got is False:\n', 'starter: the last check is turned around')
add(R2, '    got = fresh(3.0, 63.0, TTL)\n', '    got = fresh(3.0, 62.0, TTL)\n', 'starter: the third check asks about an answer that is a second younger')
add(R2, '    got = fresh(50.0, 70.0, 10.0)\n', '    got = fresh(50.0, 170.0, 10.0)\n', 'starter: the last check asks about an answer that is old by any measure')
add(R2, 'which is more than {TTL}: not fresh; got {got}")\n        sys.exit(1)\n', 'which is more than {TTL}: not fresh; got {got}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'which is less than {TTL}: fresh; got {got}")\n        sys.exit(1)\n', 'which is less than {TTL}: fresh; got {got}")\n', 'starter: the second check reports and goes on')
add(R2, 'seconds old may still be used; got {got}")\n        sys.exit(1)\n', 'seconds old may still be used; got {got}")\n', 'starter: the third check reports and goes on')
add(R2, 'with 10 seconds to live is not fresh; got {got}")\n        sys.exit(1)\n', 'with 10 seconds to live is not fresh; got {got}")\n', 'starter: the last check reports and goes on')
add(R2, '    fresh whatever its age."""\n    return True\n', '    fresh whatever its age."""\n    return 1\n', 'starter: as shipped fresh gives a number')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-single-flight.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
