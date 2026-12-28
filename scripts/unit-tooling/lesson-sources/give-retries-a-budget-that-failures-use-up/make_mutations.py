"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/give-retries-a-budget-that-failures-use-up/python/src/retry_budget')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'ATTEMPTS = 3 ', 'ATTEMPTS = 2 ', 'data: two tries at the most')
add(S, 'MAX_TOKENS = 4 ', 'MAX_TOKENS = 6 ', 'data: a larger budget')
add(S, 'BACK = 0.5 ', 'BACK = 1.0 ', 'data: an answered call gives a whole token back')
add(S, 'DOWN = ["r07", "r08", "r09", "r10", "r11", "r12", "r13", "r14"]', 'DOWN = ["r07", "r08", "r09", "r10", "r11", "r12", "r13"]', 'data: a shorter outage')
add(S, 'ONCE = ["r03", "r18"]', 'ONCE = ["r03"]', 'data: no call fails by chance after the outage')
add(S, '"r11", "r12", "r13", "r14", "r15", "r16", "r17", "r18", "r19", "r20"]', '"r11", "r12", "r13", "r14", "r15", "r16", "r17", "r18", "r19"]', 'data: nineteen requests')

BK = '''    if request in DOWN:
        return False
    if request in ONCE and attempt == 1:
        return False
    return True
'''
add(S, BK, BK.replace('if request in ONCE and attempt == 1:', 'if request in ONCE:'), 'backend: a call that fails by chance fails every time')
add(S, BK, BK.replace('if request in ONCE and attempt == 1:', 'if request in ONCE and attempt == 2:'), 'backend: the second try is the one that fails')
add(S, BK, BK.replace('    if request in DOWN:\n        return False\n', ''), 'backend: there is no outage')
add(S, BK, BK.replace('    return True\n', '    return attempt == 1\n'), 'backend: only a first try is answered')

SE = '''    if answered:
        return min(MAX_TOKENS, tokens + BACK)
    return max(0, tokens - 1)
'''
add(S, SE, SE.replace('return min(MAX_TOKENS, tokens + BACK)', 'return tokens + BACK'), 'settle: the budget grows without end')
add(S, SE, SE.replace('return max(0, tokens - 1)', 'return tokens - 1'), 'settle: the budget falls under zero')
add(S, SE, SE.replace('return max(0, tokens - 1)', 'return max(0, tokens - BACK)'), 'settle: a failed call takes half a token')
add(S, SE, SE.replace('return min(MAX_TOKENS, tokens + BACK)', 'return min(MAX_TOKENS, tokens + 1)'), 'settle: an answered call gives a whole token back')
add(S, SE, SE.replace('    if answered:\n', '    if not answered:\n'), 'settle: answered and failed are changed over')
add(S, SE, SE.replace('return min(MAX_TOKENS, tokens + BACK)', 'return MAX_TOKENS'), 'settle: one answered call fills the budget')
add(S, SE, SE.replace('return max(0, tokens - 1)', 'return 0'), 'settle: one failed call empties the budget')

add(S, '    return tokens > MAX_TOKENS / 2\n', '    return tokens >= MAX_TOKENS / 2\n', 'may_retry: a retry at half of the budget')
add(S, '    return tokens > MAX_TOKENS / 2\n', '    return tokens > 0\n', 'may_retry: a retry while any token is left')
add(S, '    return tokens > MAX_TOKENS / 2\n', '    return tokens > MAX_TOKENS // 4\n', 'may_retry: a retry over a quarter of the budget')
add(S, '    return tokens > MAX_TOKENS / 2\n', '    return tokens < MAX_TOKENS / 2\n', 'may_retry: a retry only when the budget is low')

SH = '''    calls = []
    for request in requests:
        for attempt in range(1, ATTEMPTS + 1):
            answered = backend(request, attempt)
            calls.append((request, attempt, answered))
            if answered:
                break
    return calls
'''
add(S, SH, SH.replace('range(1, ATTEMPTS + 1)', 'range(1, ATTEMPTS)'), 'as shipped: one try fewer')
add(S, SH, SH.replace('            if answered:\n                break\n', ''), 'as shipped: an answered request is called again')
add(S, SH, SH.replace('range(1, ATTEMPTS + 1)', 'range(ATTEMPTS)'), 'as shipped: the tries are counted from nothing')
add(S, SH, SH.replace('            if answered:\n                break\n', '            if not answered:\n                break\n'), 'as shipped: a failed call ends the tries')

RU = '''    calls, tokens = [], MAX_TOKENS
    for request in requests:
        attempt = 1
        while True:
            answered = backend(request, attempt)
            tokens = settle(tokens, answered)
            calls.append((request, attempt, answered, tokens))
            if answered or attempt == ATTEMPTS or not may_retry(tokens):
                break
            attempt += 1
    return calls
'''
add(S, RU, RU.replace('calls, tokens = [], MAX_TOKENS', 'calls, tokens = [], 0'), 'the rule: the budget begins empty')
add(S, RU, RU.replace('            tokens = settle(tokens, answered)\n', ''), 'the rule: the budget is never settled')
add(S, RU, RU.replace('            tokens = settle(tokens, answered)\n', '            if attempt == 1:\n                tokens = settle(tokens, answered)\n'), 'the rule: only first tries settle the budget')
add(S, RU, RU.replace('if answered or attempt == ATTEMPTS or not may_retry(tokens):', 'if answered or attempt == ATTEMPTS:'), 'the rule: the budget is kept and not asked')
add(S, RU, RU.replace('if answered or attempt == ATTEMPTS or not may_retry(tokens):', 'if answered or not may_retry(tokens):'), 'the rule: no limit of tries for one request')
add(S, RU, RU.replace('if answered or attempt == ATTEMPTS or not may_retry(tokens):', 'if attempt == ATTEMPTS or not may_retry(tokens):'), 'the rule: an answered request is called again')
add(S, RU, RU.replace('calls.append((request, attempt, answered, tokens))', 'calls.append((request, attempt, answered, MAX_TOKENS))'), 'the rule: the budget is not written down with the call')
add(S, RU, RU.replace('            tokens = settle(tokens, answered)\n            calls.append((request, attempt, answered, tokens))\n', '            calls.append((request, attempt, answered, tokens))\n            tokens = settle(tokens, answered)\n'), 'the rule: the budget before the call is written down')
add(S, RU, RU.replace('    for request in requests:\n        attempt = 1\n', '    for request in requests:\n        attempt = 1\n        tokens = MAX_TOKENS\n'), 'the rule: every request has a budget of its own')

SU = '''    answered, outage = [], 0
    for call in calls:
        if call[2]:
            answered.append(call[0])
        if call[0] in DOWN:
            outage += 1
    return len(calls), answered, outage
'''
add(S, SU, SU.replace('        if call[2]:\n', '        if not call[2]:\n'), 'summed: the failed requests are listed as answered')
add(S, SU, SU.replace('        if call[0] in DOWN:\n', '        if call[0] not in DOWN:\n'), 'summed: the calls outside the outage are counted')
add(S, SU, SU.replace('return len(calls), answered, outage', 'return len(answered), answered, outage'), 'summed: the answered requests are counted as calls')
add(S, SU, SU.replace('            outage += 1\n', '            outage += call[1]\n'), 'summed: a retry counts twice in the outage')

add(S, "f\"{' and '.join(ONCE)} fail once\")", "f\"{', '.join(ONCE)} fail once\")", 'output: the two requests are joined another way')
add(S, '    print("as shipped, a call that fails is tried again, up to 3 times in all")', '    print("as shipped, a call that fails is tried again, up to three times in all")', 'output: other words in a heading')
add(S, '    report(ruled, count)\n', '    report(shipped, count)\n', 'output: the rule is reported with the calls as shipped')
add(S, "f\"{count - len(answered)} failed\")", "f\"{count - made} failed\")", 'output: the failed requests are worked out from the calls')
add(S, 'print(f"  during the outage: {outage} calls for {len(DOWN)} requests")', 'print(f"  during the outage: {made} calls for {len(DOWN)} requests")', 'output: all calls are given as the calls of the outage')
add(S, '        if request not in summed(ruled)[1]:\n', '        if request in summed(ruled)[1]:\n', 'output: the requests that were answered are listed as lost')
add(S, '    print("OK")\n', '    print("ok")\n', 'output: another last line')
add(S, 'assert lost == ["r18"], "the price: one retry that would have helped is not sent"', 'assert lost != ["r18"], "the price: one retry that would have helped is not sent"', 'a check is turned round')

A2 = 'practice_answer.py'
AN = '''    calls, tokens = [], MAX_TOKENS
    for request in requests:
        attempt = 1
        while True:
            said = backend(request, attempt)
            if said != "refused":
                tokens = settle(tokens, said == "answered")
            calls.append((request, attempt, said, tokens))
            if said != "failed" or attempt == ATTEMPTS or not may_retry(tokens):
                break
            attempt += 1
    return calls
'''
add(A2, AN, AN.replace('            if said != "refused":\n                tokens = settle(tokens, said == "answered")\n', '            tokens = settle(tokens, said == "answered")\n'), 'answer: a refusal still takes a token')
add(A2, AN, AN.replace('            if said != "refused":\n                tokens = settle(tokens, said == "answered")\n', '            tokens = settle(tokens, said != "failed")\n'), 'answer: a refusal gives a token back')
add(A2, AN, AN.replace('if said != "failed" or attempt == ATTEMPTS', 'if said == "answered" or attempt == ATTEMPTS'), 'answer: a refused request is tried again')
add(A2, AN, AN.replace('if said != "failed" or attempt == ATTEMPTS', 'if True or attempt == ATTEMPTS'), 'answer: nothing is tried again')
add(A2, AN, AN.replace('or not may_retry(tokens):', 'or may_retry(tokens):'), 'answer: a retry only when the budget is low')
add(A2, AN, AN.replace('calls.append((request, attempt, said, tokens))', 'calls.append((request, attempt, said, MAX_TOKENS))'), 'answer: the budget is not written down with the call')
add(A2, AN, AN.replace('            if said != "refused":\n', '            if said == "refused":\n'), 'answer: only a refusal settles the budget')
add(A2, 'REFUSED = ["r02", "r04", "r05", "r06"]', 'REFUSED = ["r02", "r04", "r05"]', 'answer file: three refused requests')
add(A2, 'ONCE = ["r03", "r08"]', 'ONCE = ["r08"]', 'answer file: one call that fails by chance')
add(A2, 'f"{len(calls)} calls")', 'f"{len(answered)} calls")', 'answer file: the answers are counted as calls')
add(A2, 'f"fell under {low}")', 'f"fell under {before}")', 'answer file: the last budget is given as the lowest')
add(A2, '    if request in REFUSED:\n        return "refused"\n', '    if request in REFUSED:\n        return "failed"\n', 'answer file: the backend never refuses')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '            tokens = settle(tokens, said == "answered")\n            calls.append((request, attempt, said, tokens))\n            if said == "answered" or attempt == ATTEMPTS', '            tokens = settle(tokens, said != "failed")\n            calls.append((request, attempt, said, tokens))\n            if said == "answered" or attempt == ATTEMPTS', 'starter: as shipped a refusal gives a token back')
add(ST, '        if request in REFUSED and attempt > 1:\n', '        if request in REFUSED and attempt > 3:\n', 'starter: the check for a second try of a refused request never fires')
add(ST, '        if said == "refused" and tokens != before:\n', '        if said == "refused" and tokens < before - 1:\n', 'starter: the check of the budget lets a token go')
add(ST, '    if len(answered) != good:\n', '    if len(answered) < good - 2:\n', 'starter: the last check lets two requests fail')
add(ST, 'f"went from {before} to {tokens}")\n            sys.exit(1)', 'f"went from {before} to {tokens}")\n            sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, 'NOT OK: a refused request leaves the budget as it is;', 'NOT OK: a refused request keeps the budget as it is;', 'starter: another message')
add(ST, '        before = tokens\n', '        before = MAX_TOKENS\n', 'starter: every call is compared with a full budget')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
