"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/hedge-a-slow-request-after-a-delay/python/src/hedged_requests')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
P = '    ordered = sorted(values)\n    rank = math.ceil(p * len(ordered) / 100)\n    return ordered[max(rank, 1) - 1]\n'
add(S, P, P.replace('math.ceil(', 'math.floor('), 'percentile: the rank is rounded down')
add(S, P, P.replace('math.ceil(', 'round('), 'percentile: the rank is rounded to the nearest')
add(S, P, P.replace('ordered[max(rank, 1) - 1]', 'ordered[rank - 1]'), 'percentile: a rank of zero takes the largest value')
add(S, P, P.replace('ordered[max(rank, 1) - 1]', 'ordered[min(rank, len(ordered) - 1)]'), 'percentile: one place too far')
add(S, P, P.replace('ordered = sorted(values)', 'ordered = values'), 'percentile: the values are not put in order')
add(S, P, P.replace('    ordered = sorted(values)\n', '    values.sort()\n    ordered = values\n'), 'percentile: the values are sorted in place')
add(S, P, P.replace('p * len(ordered) / 100', 'p * (len(ordered) - 1) / 100'), 'percentile: one value too few is counted')
add(S, P, P.replace('ordered = sorted(values)', 'ordered = sorted(values, reverse=True)'), 'percentile: from the largest downward')
W = '    if first <= timeout:\n        return first\n    return timeout + second\n'
add(S, W, W.replace('if first <= timeout:', 'if first < timeout:'), 'as shipped: an answer at the moment of the timeout is dropped')
add(S, W, W.replace('return timeout + second', 'return first + second'), 'as shipped: the second attempt starts when the first one ends')
add(S, W, W.replace('return timeout + second', 'return timeout'), 'as shipped: the second attempt answers at once')
add(S, W, W.replace('return timeout + second', 'return second'), 'as shipped: the time before the timeout is not counted')
add(S, W, W.replace('return timeout + second', 'return first'), 'as shipped: there is no timeout')
add(S, W, W.replace('if first <= timeout:', 'if first <= second:'), 'as shipped: the first attempt is compared with the second one')
R = '    return min(first, delay + second)\n\n\ndef replies('
add(S, R, R.replace('min(first, delay + second)', 'min(first, second)'), 'the rule: the second attempt is counted from the start of the call')
add(S, R, R.replace('min(first, delay + second)', 'max(first, delay + second)'), 'the rule: the later answer is taken')
add(S, R, R.replace('min(first, delay + second)', 'delay + second'), 'the rule: the second attempt is always waited for')
add(S, R, R.replace('min(first, delay + second)', 'first'), 'the rule: no second attempt is made')
add(S, R, R.replace('min(first, delay + second)', 'min(first, delay) + second'), 'the rule: the second attempt is added to every call')
add(S, R, R.replace('min(first, delay + second)', 'min(first, delay)'), 'the rule: the second attempt answers at once')
L = '    for first, second in calls:\n        seconds.append(wait(first, second, limit))\n        attempts += 1\n        if first > limit:\n            attempts += 1\n    return seconds, attempts\n'
add(S, L, L.replace('wait(first, second, limit)', 'waited(first, second, limit)'), 'replies: the function that was handed over is not used')
add(S, L, L.replace('wait(first, second, limit)', 'wait(second, first, limit)'), 'replies: the two attempts change places')
add(S, L, L.replace('if first > limit:', 'if first >= limit:'), 'replies: an answer at the moment of the limit counts as two attempts')
add(S, L, L.replace('if first > limit:', 'if second > limit:'), 'replies: the second attempt decides whether it was sent')
add(S, L, L.replace('        attempts += 1\n        if first > limit:\n            attempts += 1\n', '        attempts += 1\n        if first > limit:\n            attempts += 2\n'), 'replies: a second attempt counts twice')
add(S, L, L.replace('        attempts += 1\n        if first > limit:\n', '        if first > limit:\n'), 'replies: only the second attempts are counted')
add(S, L, L.replace('return seconds, attempts', 'return seconds, len(seconds)'), 'replies: the attempts are the calls')
add(S, L, L.replace('return seconds, attempts', 'return sorted(seconds), attempts'), 'replies: the replies lose the order of the calls')
add(S, '    seconds = []\n    attempts = 0\n', '    seconds = []\n    attempts = 1\n', 'replies: the count of attempts starts at one')
add(S, '        firsts.append(first)\n', '        firsts.append(second)\n', 'the delay is taken from the second attempts')
add(S, '    delay = percentile(firsts, SHARE)\n', '    delay = percentile(firsts, 95)\n', 'the delay is the 95th percentile')
add(S, '    old, old_attempts = replies(CALLS, waited_shipped, TIMEOUT)\n', '    old, old_attempts = replies(CALLS, waited_shipped, delay)\n', 'what shipped is run with the delay for a timeout')
add(S, '    new, new_attempts = replies(CALLS, waited, delay)\n', '    new, new_attempts = replies(CALLS, waited, TIMEOUT)\n', 'the rule is run with the timeout for a delay')
add(S, '{percentile(seconds, 95):>8.2f}', '{percentile(seconds, 90):>8.2f}', 'the output has the 90th percentile under p95')
add(S, '{percentile(seconds, 50):>8.2f}', '{percentile(seconds, 5):>8.2f}', 'the output has the fastest reply under median')
add(S, '{max(seconds):>9.2f}', '{min(seconds):>9.2f}', 'the output has the fastest reply under slowest')
add(S, '        if first > delay:\n            print(f"  call {place + 1}', '        if first > TIMEOUT:\n            print(f"  call {place + 1}', 'the output lists only the calls beyond the timeout')
add(S, 'print(f"  call {place + 1}: the first attempt takes', 'print(f"  call {place}: the first attempt takes', 'the calls are counted from zero')
add(S, 'as shipped, {new[place]:.2f} with the rule")', 'as shipped, {old[place]:.2f} with the rule")', 'the output repeats the reply as shipped')
add(S, 'TIMEOUT = 3.0 ', 'TIMEOUT = 2.0 ', 'another timeout')
add(S, 'SHARE = 90 ', 'SHARE = 95 ', 'another share')
add(S, '(2.40, 0.34)', '(2.40, 0.54)', 'the second replica of call 7 is slower')
add(S, '(0.44, 0.31)', '(0.47, 0.31)', 'the 90th percentile is another value')

A = 'practice_answer.py'
K = '    if first <= delay:\n        return first\n    reply = waited(first, second, delay)\n    return reply + (reply - delay)\n# --- answer ends ---'
add(A, K, K.replace('return reply + (reply - delay)', 'return reply + second'), 'answer: only the first attempt is stopped')
add(A, K, K.replace('return reply + (reply - delay)', 'return first + (reply - delay)'), 'answer: only the second attempt is stopped')
add(A, K, K.replace('return reply + (reply - delay)', 'return reply + reply'), 'answer: the second attempt is counted from the start of the call')
add(A, K, K.replace('return reply + (reply - delay)', 'return reply'), 'answer: the second attempt costs nothing')
add(A, K, K.replace('return reply + (reply - delay)', 'return reply + (reply + delay)'), 'answer: the delay is added, not taken away')
add(A, K, K.replace('reply = waited(first, second, delay)', 'reply = first'), 'answer: the first attempt is never stopped')
add(A, K, K.replace('reply = waited(first, second, delay)', 'reply = delay + second'), 'answer: the second attempt is never stopped')
add(A, K, K.replace('    if first <= delay:\n        return first\n', ''), 'answer: a second attempt is counted for every call')
add(A, K, K.replace('if first <= delay:', 'if first >= delay:'), 'answer: the test for one attempt is turned around')
T = '    total = 0.0\n    for first, second in calls:\n        total += work(first, second, delay)\n    return total\n'
add(A, T, T.replace('total = 0.0', 'total = 1.0'), 'answer: the total starts at one')
add(A, T, T.replace('work(first, second, delay)', 'work(first, second, DELAY)'), 'answer: the total takes the delay of the file, not the one it was given')
add(A, T, T.replace('total += work(first, second, delay)', 'total = work(first, second, delay)'), 'answer: the total is the last call')
add(A, 'DELAY = 0.44 ', 'DELAY = 0.40 ', 'answer: another delay')
add(A, '            full += second\n', '            full += first\n', 'answer: the output counts the first attempt twice')
add(A, '        single += first\n', '        single += second\n', 'answer: the output sums the second attempts')
add(A, '        if first > DELAY:\n            full += second\n', '        if first >= DELAY:\n            full += second\n', 'answer: the output lists a call that was answered at the moment of the delay')
add(A, '{work(first, second, DELAY):.2f}, not {first + second:.2f}', '{first + second:.2f}, not {work(first, second, DELAY):.2f}', 'answer: the two costs of a call change places')
add(A, '{waited(first, second, DELAY):>8.2f}', '{waited(first, second, 0.0):>8.2f}', 'answer: the output has the reply without a delay')
add(A, '{place + 1:>4}{first:>8.2f}', '{place:>4}{first:>8.2f}', 'answer: the calls are counted from zero')
add(A, '    return min(first, delay + second)\n', '    return min(first, second)\n', 'answer: its own copy of waited forgets the delay')

R2 = 'starter.py'
add(R2, '    if round(got, 2) != 1.12:\n', '    if round(got, 2) == 1.12:\n', 'starter: the first check is turned around')
add(R2, '    if round(got, 2) != 0.76:\n', '    if round(got, 2) == 0.76:\n', 'starter: the second check is turned around')
add(R2, '    if round(got, 2) != 0.31:\n', '    if round(got, 2) == 0.31:\n', 'starter: the third check is turned around')
add(R2, '    got = work(2.40, 0.34, DELAY)\n', '    got = work(2.40, 0.34, 3.0)\n', 'starter: the first check asks about a call that has one attempt')
add(R2, '    got = work(0.60, 0.50, DELAY)\n', '    got = work(0.60, 0.10, DELAY)\n', 'starter: in the second check the second attempt wins')
add(R2, '    got = work(0.31, 0.36, DELAY)\n', '    got = work(0.51, 0.36, DELAY)\n', 'starter: the third check asks about a call that has two attempts')
add(R2, 'so the call costs 1.12 replica seconds; got {got:.2f}")\n        sys.exit(1)\n', 'so the call costs 1.12 replica seconds; got {got:.2f}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'so the call costs 0.76; got {got:.2f}")\n        sys.exit(1)\n', 'so the call costs 0.76; got {got:.2f}")\n', 'starter: the second check reports and goes on')
add(R2, 'and costs its 0.31 seconds; got {got:.2f}")\n        sys.exit(1)\n', 'and costs its 0.31 seconds; got {got:.2f}")\n', 'starter: the third check reports and goes on')
add(R2, '    if first <= delay:\n        return first\n    return first + second\n', '    if first <= delay:\n        return first\n    return first\n', 'starter: as shipped the second attempt costs nothing')
# Not listed: "if first < delay" in the practice answer. A call that is answered at the very moment of the delay
# costs its first attempt either way: the reply is then the delay, and the second attempt has run for no time.
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-hedged-requests.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
