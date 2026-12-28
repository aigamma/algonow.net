"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/give-the-slot-back-when-a-call-fails/python/src/slot_back')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'LIMIT = 3\n', 'LIMIT = 2\n', 'data: two slots')
add(S, 'LIMIT = 3\n', 'LIMIT = 4\n', 'data: four slots')
add(S, '"r05": "reset"', '"r05": "timeout"', 'data: the fifth call runs out of time as well')
add(S, 'FAILS = {"r02": "timeout", "r05": "reset", "r07": "timeout"}', 'FAILS = {"r02": "timeout", "r05": "reset"}', 'data: only two calls fail')
add(S, 'FAILS = {"r02": "timeout",', 'FAILS = {"r03": "timeout",', 'data: another call fails first')
add(S, '"r07", "r08", "r09", "r10"]', '"r07", "r08", "r09"]', 'data: nine requests')

MODEL = '''    kind = FAILS.get(request)
    if kind == "timeout":
        raise TimeoutError(f"{request}: no answer in time")
    if kind == "reset":
        raise ConnectionError(f"{request}: the connection was closed")
    return f"answer to {request}"
'''
add(S, MODEL, MODEL.replace('raise TimeoutError(', 'raise ConnectionError('), 'model: a call that runs out of time raises ConnectionError')
add(S, MODEL, MODEL.replace('raise ConnectionError(', 'raise TimeoutError('), 'model: a call that loses its connection raises TimeoutError')
add(S, MODEL, MODEL.replace('no answer in time', 'too late'), 'model: another message for a timeout')
add(S, MODEL, MODEL.replace('the connection was closed', 'closed'), 'model: another message for a lost connection')
add(S, MODEL, MODEL.replace('return f"answer to {request}"', 'return f"answer {request}"'), 'model: another answer')
add(S, MODEL, MODEL.replace('FAILS.get(request)', 'FAILS.get(request, "timeout")'), 'model: every call that is not named runs out of time')
add(S, MODEL, MODEL.replace('    if kind == "reset":\n        raise ConnectionError(f"{request}: the connection was closed")\n', ''), 'model: a call that should lose its connection answers')
add(S, MODEL, MODEL.replace('if kind == "timeout":', 'if kind == "reset":').replace('    if kind == "reset":\n        raise ConnectionError', '    if kind == "timeout":\n        raise ConnectionError'), 'model: the two kinds of failure are changed over')

SHIPPED = '''    if store["taken"] >= store["limit"]:
        return None
    store["taken"] += 1
    answer = call(request)
    store["taken"] -= 1
    return answer
'''
add(S, SHIPPED, SHIPPED.replace('>=', '>'), 'as shipped: one call more than the limit')
add(S, SHIPPED, SHIPPED.replace('    answer = call(request)\n    store["taken"] -= 1\n', '    answer = call(request)\n'), 'as shipped: no slot is ever given back')
add(S, SHIPPED, SHIPPED.replace('    answer = call(request)\n    store["taken"] -= 1\n    return answer\n', '    try:\n        return call(request)\n    finally:\n        store["taken"] -= 1\n'), 'as shipped: what shipped is the rule')
add(S, SHIPPED, SHIPPED.replace('store["taken"] += 1', 'store["taken"] += 2'), 'as shipped: a request takes two slots')
add(S, SHIPPED, SHIPPED.replace('return None', 'return "no slot"'), 'as shipped: a refusal comes back as a text')
add(S, SHIPPED, SHIPPED.replace('    if store["taken"] >= store["limit"]:\n        return None\n', ''), 'as shipped: no limit')
add(S, SHIPPED, SHIPPED.replace('    return answer\n', '    return None\n'), 'as shipped: the answer is lost')

RULE = '''    if store["taken"] >= store["limit"]:
        return None
    store["taken"] += 1
    try:
        return call(request)
    finally:
        store["taken"] -= 1
'''
add(S, RULE, RULE.replace('>=', '>'), 'the rule: one call more than the limit')
add(S, RULE, '''    try:
        if store["taken"] >= store["limit"]:
            return None
        store["taken"] += 1
        return call(request)
    finally:
        store["taken"] -= 1
''', 'the rule: the slot is taken inside try, so a refused request gives one back')
add(S, RULE, '''    if store["taken"] >= store["limit"]:
        return None
    store["taken"] += 1
    try:
        answer = call(request)
    except Exception:
        store["taken"] -= 1
        raise
    store["taken"] -= 1
    return answer
''', 'the rule: except Exception in place of finally')
add(S, RULE, RULE.replace('    finally:\n        store["taken"] -= 1\n', '    finally:\n        store["taken"] -= 2\n'), 'the rule: two slots are given back')
add(S, RULE, RULE.replace('    finally:\n        store["taken"] -= 1\n', '    finally:\n        store["taken"] = 0\n'), 'the rule: every slot is given back at once')
add(S, RULE, RULE.replace('        return call(request)\n', '        call(request)\n        return call(request)\n'), 'the rule: the call is made twice')
add(S, RULE, RULE.replace('    if store["taken"] >= store["limit"]:\n        return None\n', ''), 'the rule: no limit')
add(S, RULE, RULE.replace('    finally:\n', '    except TimeoutError:\n        return None\n    finally:\n'), 'the rule: a timeout is kept from the caller')
add(S, RULE, RULE.replace('    store["taken"] += 1\n', ''), 'the rule: no slot is taken, and one is given back')
add(S, RULE, RULE.replace('        return call(request)\n', '        return call(request) and None\n'), 'the rule: the answer is lost')
add(S, RULE, RULE.replace('    try:\n        return call(request)\n    finally:\n        store["taken"] -= 1\n', '    answer = call(request)\n    store["taken"] -= 1\n    return answer\n'), 'the rule is what shipped')

SERVE = '''    store = {"limit": limit, "taken": 0}
    log, taken = [], []
    for request in requests:
        outcome = "answered"
        try:
            if handle(store, request, call) is None:
                outcome = "refused"
        except (TimeoutError, ConnectionError):
            outcome = "failed"
        log.append((request, outcome))
        taken.append(store["taken"])
    return log, taken
'''
add(S, SERVE, SERVE.replace('"taken": 0}', '"taken": 1}'), 'serve: one slot is taken from the start')
add(S, SERVE, SERVE.replace('is None:', 'is not None:'), 'serve: an answer is reported as a refusal')
add(S, SERVE, SERVE.replace('except (TimeoutError, ConnectionError):', 'except TimeoutError:'), 'serve: a lost connection is not caught')
add(S, SERVE, SERVE.replace('outcome = "failed"', 'outcome = "refused"'), 'serve: a call that fails is reported as refused')
add(S, SERVE, SERVE.replace('taken.append(store["taken"])', 'taken.append(store["limit"])'), 'serve: the limit is reported as the slots taken')
add(S, SERVE, SERVE.replace('log.append((request, outcome))', 'log.append((outcome, request))'), 'serve: the outcome and the name are changed over')
add(S, SERVE, SERVE.replace('        taken.append(store["taken"])\n', '        taken.append(store["taken"])\n        store["taken"] = 0\n'), 'serve: the count is set back after every request')
add(S, SERVE, SERVE.replace('for request in requests:', 'for request in requests[1:]:'), 'serve: the first request is left out')
add(S, SERVE, SERVE.replace('"limit": limit,', '"limit": limit + 1,'), 'serve: one slot more than was asked for')

add(S, '        if outcome == wanted:\n            names.append(request)\n', '        if outcome != wanted:\n            names.append(request)\n', 'those: the requests with another outcome')
add(S, '    if not names:\n        return "0"\n', '    if not names:\n        return "none"\n', 'listed: none in place of 0')
add(S, '''    return f"{len(names)} ({' '.join(names)})"''', '''    return f"{len(names)} ({', '.join(names)})"''', 'listed: commas between the names')
add(S, '''    return f"{len(names)} ({' '.join(names)})"''', '''    return f"({' '.join(names)})"''', 'listed: no count')
add(S, '''f"the calls of {', '.join(FAILS)} fail")''', '''f"the calls of {' '.join(FAILS)} fail")''', 'output: no commas in the first line')
add(S, '            line += f" {number}"\n', '            line += f"{number}"\n', 'output: the counts run together')
add(S, '''print(f"  slots taken at the end, with no call running: {taken[-1]}")''', '''print(f"  slots taken at the end, with no call running: {taken[0]}")''', 'output: the count after the first request')
add(S, '''answered {len(those(log, 'answered'))}, failed''', '''answered {len(those(log, 'failed'))}, failed''', 'output: the failed calls counted as answered')
add(S, '(("as shipped", as_shipped), ("with the rule", by_the_rule))', '(("as shipped", by_the_rule), ("with the rule", as_shipped))', 'output: the two versions are changed over')
add(S, '    print("OK")\n', '    print("ok")\n', 'output: another last line')
add(S, 'assert rule_taken == [0] * len(REQUESTS), "with the rule no slot stays taken"', 'assert rule_taken != [0] * len(REQUESTS), "with the rule no slot stays taken"', 'the check of the rule is turned round')

A2 = 'practice_answer.py'
AN = '''    if store["taken"] >= store["limit"]:
        return None
    store["taken"] += 1
    try:
        return call(request)
    except TimeoutError:
        store["timeouts"] += 1
        raise
    finally:
        store["taken"] -= 1
'''
add(A2, AN, AN.replace('except TimeoutError:', 'except Exception:'), 'answer: every call that fails is counted')
add(A2, AN, AN.replace('        store["timeouts"] += 1\n        raise\n', '        store["timeouts"] += 1\n'), 'answer: the error is kept from the caller')
add(A2, AN, AN.replace('store["timeouts"] += 1', 'store["timeouts"] += 2'), 'answer: a timeout counts twice')
add(A2, AN, AN.replace('    except TimeoutError:\n        store["timeouts"] += 1\n        raise\n    finally:\n        store["taken"] -= 1\n', '    except TimeoutError:\n        store["timeouts"] += 1\n        store["taken"] -= 1\n        raise\n'), 'answer: the slot is given back only after a timeout')
add(A2, AN, AN.replace('    except TimeoutError:\n        store["timeouts"] += 1\n        raise\n    finally:\n', '    finally:\n        store["timeouts"] += 1\n'), 'answer: every call is counted as a timeout')
add(A2, AN, AN.replace('>=', '>'), 'answer: one call more than the limit')
add(A2, AN, AN.replace('        return call(request)\n', '        call(request)\n'), 'answer: the answer is lost')
add(A2, AN, AN.replace('except TimeoutError:', 'except ConnectionError:'), 'answer: the lost connections are counted')
add(A2, AN, AN.replace('    finally:\n        store["taken"] -= 1\n', '    finally:\n        store["taken"] = 0\n'), 'answer: every slot is given back at once')
add(A2, 'store = {"limit": limit, "taken": 0, "timeouts": 0}', 'store = {"limit": limit, "taken": 0, "timeouts": 1}', 'answer file: one timeout is counted from the start')
add(A2, '        counts[outcome] += 1\n', '        counts["answered"] += 1\n', 'answer file: every request is counted as answered')
add(A2, '"r07": "timeout"}', '"r07": "reset"}', 'answer file: another input')
add(A2, '''print(f"slots taken at the end: {store['taken']}")''', '''print(f"slots taken at the end: {store['limit']}")''', 'answer file: the limit is printed as the slots taken')
add(A2, 'of the failed calls ran out of time")', 'of the failed calls were late")', 'answer file: other words in the output')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '    try:\n        return call(request)\n    finally:\n        store["taken"] -= 1\n', '    try:\n        return call(request)\n    finally:\n        pass\n', 'starter: as shipped no slot is given back')
add(ST, '    if store["timeouts"] != 2:\n', '    if store["timeouts"] > 3:\n', 'starter: the first check lets a file that counts nothing pass')
add(ST, '    if store["timeouts"] != 2:\n', '    if store["timeouts"] < 2:\n', 'starter: the first check lets a count of every failure pass')
add(ST, '    if counts["failed"] != 3:\n', '    if counts["failed"] > 3:\n', 'starter: the second check lets an error that is kept back pass')
add(ST, '    if store["taken"] != 0:\n', '    if store["taken"] > 1:\n', 'starter: the third check lets a lost slot pass')
add(ST, '''{store['timeouts']} were counted")\n        sys.exit(1)''', '''{store['timeouts']} were counted")\n        sys.exit(0)''', 'starter: the failed check as shipped exits with 0')
add(ST, 'store = {"limit": limit, "taken": 0, "timeouts": 0}', 'store = {"limit": limit, "taken": 0, "timeouts": 2}', 'starter: two timeouts are counted from the start')
add(ST, 'LIMIT = 3\n', 'LIMIT = 2\n', 'starter: another limit')
add(ST, 'NOT OK: two calls ran out of time;', 'NOT OK: two calls were late;', 'starter: another message')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
