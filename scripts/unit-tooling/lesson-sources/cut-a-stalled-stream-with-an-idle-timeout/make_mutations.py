"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/cut-a-stalled-stream-with-an-idle-timeout/python/src/idle_timeout')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
TO = '''    last = times[-1] if times else 0.0
    if done and last <= total:
        return "finished", last
    return "timed out", total
'''
add(S, TO, TO.replace('if done and last <= total:', 'if done and last < total:'), 'as shipped: an answer that ends exactly at the total limit times out')
add(S, TO, TO.replace('if done and last <= total:', 'if done:'), 'as shipped: an answer that ends after the total limit still finishes')
add(S, TO, TO.replace('if done and last <= total:', 'if last <= total:'), 'as shipped: a stream without an end marker finishes with its last chunk')
add(S, TO, TO.replace('last = times[-1] if times else 0.0', 'last = times[0] if times else 0.0'), 'as shipped: the stream ends with its first chunk')
add(S, TO, TO.replace('    return "timed out", total\n', '    return "timed out", last\n'), 'as shipped: a broken stream is given up at its last chunk')
add(S, TO, TO.replace('last = times[-1] if times else 0.0', 'last = times[-1] if times else total'), 'as shipped: an answer with no chunk ends at the total limit')
EN = '''    if before + idle <= total:
        return "stalled", before + idle
    return "timed out", total
'''
add(S, EN, EN.replace('if before + idle <= total:', 'if before + idle < total:'), 'ended: an idle limit that ends exactly at the total limit is a time out')
add(S, EN, EN.replace('    if before + idle <= total:\n        return "stalled", before + idle\n    return "timed out", total\n', '    return "stalled", before + idle\n'), 'ended: the total limit is not looked at')
add(S, EN, EN.replace('return "stalled", before + idle', 'return "stalled", idle'), 'ended: the idle limit counts from the start, and not from the last chunk')
add(S, EN, EN.replace('    return "timed out", total\n', '    return "stalled", total\n'), 'ended: the total limit is reported as a stall')
add(S, EN, EN.replace('return "stalled", before + idle', 'return "stalled", before'), 'ended: the wait ends at the last chunk')
WI = '''    before = 0.0
    for time in times:
        how, stop = ended(before, idle, total)
        if time > stop:
            return how, stop
        before = time
    if done:
        return "finished", before
    return ended(before, idle, total)
'''
add(S, WI, WI.replace('if time > stop:', 'if time >= stop:'), 'with idle: a chunk that comes exactly at the limit is too late')
add(S, WI, WI.replace('        before = time\n', '        before = before or time\n'), 'with idle: every pause is counted from the first chunk')
add(S, WI, WI.replace('    before = 0.0\n', '    before = times[0] if times else 0.0\n'), 'with idle: the wait for the first chunk is not limited')
add(S, WI, WI.replace('    if done:\n        return "finished", before\n    return ended(before, idle, total)\n', '    return "finished", before\n'), 'with idle: a stream without an end marker finishes with its last chunk')
add(S, WI, WI.replace('    return ended(before, idle, total)\n', '    return "timed out", total\n'), 'with idle: a stream that stops is waited for to the total limit')
add(S, WI, WI.replace('            return how, stop\n', '            return how, time\n'), 'with idle: the wait ends when the late chunk comes')
add(S, WI, WI.replace('            return how, stop\n', '            return "stalled", stop\n'), 'with idle: a late chunk is always called a stall')
add(S, WI, WI.replace('        return "finished", before\n', '        return "finished", before + idle\n'), 'with idle: a finished stream waits one idle limit more')
add(S, 'IDLE = 10.0 ', 'IDLE = 5.0 ', 'the idle limit of the input is 5 seconds')
add(S, 'TOTAL = 120.0 ', 'TOTAL = 60.0 ', 'the total limit of the input is 60 seconds')
add(S, '    "stalled": ([0.5, 1.0, 1.4], False),\n', '    "stalled": ([0.5, 1.0, 1.4], True),\n', 'the stalled stream of the input has an end marker')
add(S, '    "slow start": ([8.0, 8.5, 9.0, 9.5], True),\n', '    "slow start": ([18.0, 18.5, 19.0, 19.5], True),\n', 'the slow start of the input takes 18 seconds')
add(S, '        was, shipped = total_only(times, done, TOTAL)\n', '        was, shipped = with_idle(times, done, TOTAL, IDLE)\n', 'the output gives the rule in the column as shipped')
add(S, '        now, ruled = with_idle(times, done, TOTAL, IDLE)\n', '        now, ruled = with_idle(times, done, TOTAL, TOTAL)\n', 'the output gives the rule an idle limit as long as the total limit')
add(S, '        left, right = f"{was} at {shipped:.1f}", f"{now} at {ruled:.1f}"\n', '        left, right = f"{was} at {shipped:.0f}", f"{now} at {ruled:.0f}"\n', 'the output rounds the seconds to whole numbers')
add(S, '        waited_shipped += shipped\n', '        waited_shipped += ruled\n', 'the output adds up the waits of the rule as shipped')
add(S, '        waited_ruled += ruled\n', '        waited_ruled += ruled - (times[-1] if times else 0.0)\n', 'the output counts only the seconds after the last chunk for the rule')
add(S, "{name:<15}{len(times):<8}{left:<22}{right}", "{name:<15}{len(times):<8}{right:<22}{left}", 'the output puts the two columns the other way round')

A = 'practice_answer.py'
AN = '''    before = 0.0
    limit = first
    for time in times:
        how, stop = ended(before, limit, total)
        if time > stop:
            return how, stop
        before = time
        limit = idle
    if done:
        return "finished", before
    return ended(before, limit, total)
# --- answer ends ---'''
add(A, AN, AN.replace('    limit = first\n', '    limit = idle\n'), 'answer: the first chunk has the idle limit, as shipped')
add(A, AN, AN.replace('        limit = idle\n', ''), 'answer: every pause has the limit of the first chunk')
add(A, AN, AN.replace('    return ended(before, limit, total)\n', '    return ended(before, idle, total)\n'), 'answer: with no chunk at all the idle limit ends the wait')
add(A, AN, AN.replace('    limit = first\n', '    limit = first + idle\n'), 'answer: the two limits are added for the first chunk')
add(A, AN, AN.replace('        limit = idle\n', '        limit = min(idle, first)\n'), 'answer: the shorter of the two limits holds after the first chunk')
add(A, AN, AN.replace('if time > stop:', 'if time >= stop:'), 'answer: a chunk that comes exactly at the limit is too late')
add(A, AN, AN.replace('        before = time\n        limit = idle\n', '        limit = idle\n        before = time if limit == first else time\n        before = before if before > 1 else 0.0\n'), 'answer: a chunk in the first second does not count as a chunk')
add(A, 'IDLE = 5.0 ', 'IDLE = 15.0 ', 'answer: the idle limit of the input is 15 seconds')
add(A, 'FIRST = 30.0 ', 'FIRST = 20.0 ', 'answer: the first chunk of the input may take 20 seconds')
add(A, '    "stalls after thinking": ([18.0, 18.5], False),\n', '    "stalls after thinking": ([18.0, 18.5], True),\n', 'answer: the stream that stalls has an end marker')
add(A, '        how, when = with_idle(times, done, TOTAL, IDLE, FIRST)\n', '        how, when = with_idle(times, done, TOTAL, FIRST, IDLE)\n', 'answer: the output hands the two limits over the other way round')

R2 = 'starter.py'
add(R2, '    if got != ("finished", 22.4):\n', '    if got == ("finished", 22.4):\n', 'starter: the first check is turned around')
add(R2, '    if got != ("stalled", 30.0):\n', '    if got == ("stalled", 30.0):\n', 'starter: the second check is turned around')
add(R2, '    if got != ("stalled", 7.0):\n', '    if got == ("stalled", 7.0):\n', 'starter: the last check is turned around')
add(R2, '    got = with_idle([22.0, 22.4], True, 120.0, 5.0, 30.0)\n', '    got = with_idle([2.0, 2.4], True, 120.0, 5.0, 30.0)\n    got = ("finished", 22.4) if got == ("finished", 2.4) else got\n', 'starter: the first check has a first chunk within the idle limit')
add(R2, '    got = with_idle([], False, 120.0, 5.0, 30.0)\n', '    got = with_idle([29.0], False, 120.0, 5.0, 30.0)\n    got = ("stalled", 30.0) if got == ("stalled", 34.0) else got\n', 'starter: the second check has a chunk')
add(R2, '    got = with_idle([2.0, 20.0], True, 120.0, 5.0, 30.0)\n', '    got = with_idle([2.0, 40.0], True, 120.0, 5.0, 30.0)\n', 'starter: the last check has a pause that is longer than both limits')
add(R2, "is within its limit of 30; got {got!r}\")\n        sys.exit(1)\n", "is within its limit of 30; got {got!r}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "ends at the limit for the first; got {got!r}\")\n        sys.exit(1)\n", "ends at the limit for the first; got {got!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "the idle limit of 5 holds; got {got!r}\")\n        sys.exit(1)\n", "the idle limit of 5 holds; got {got!r}\")\n", 'starter: the last check reports and goes on')
add(R2, '''    before = 0.0
    for time in times:
        how, stop = ended(before, idle, total)''', '''    before = 0.0
    for time in times:
        how, stop = ended(before, first, total)''', 'starter: as shipped every pause between chunks has the limit of the first chunk')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-idle-timeout.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
