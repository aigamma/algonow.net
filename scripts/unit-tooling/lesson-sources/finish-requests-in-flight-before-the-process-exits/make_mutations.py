"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/finish-requests-in-flight-before-the-process-exits/python/src/drain_first')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
AO = '    arrives, takes = request\n    if arrives >= stop:\n        return "sent elsewhere"\n    if arrives + takes <= stop:\n        return "finished"\n    return f"cut off at {stop}"\n'
add(S, AO, AO.replace('if arrives >= stop:', 'if arrives > stop:'), 'at once: a request that arrives at the second of the signal is taken')
add(S, AO, AO.replace('arrives + takes <= stop', 'arrives + takes < stop'), 'at once: a request that ends at the second of the signal is cut off')
add(S, AO, AO.replace('arrives + takes <= stop', 'takes <= stop'), 'at once: the second of the arrival is left out')
add(S, AO, AO.replace('f"cut off at {stop}"', 'f"cut off at {arrives + takes}"'), 'at once: the end of the request is given as the second of the cut')
add(S, AO, AO.replace('        return "sent elsewhere"\n    if arrives + takes', '        return "finished"\n    if arrives + takes'), 'at once: a request after the signal counts as finished')
add(S, AO, AO.replace('        return "finished"\n    return f"cut off at {stop}"', '        return f"cut off at {stop}"\n    return "finished"'), 'at once: the requests that had ended are the ones that are cut off')
DR = '    arrives, takes = request\n    if arrives >= stop:\n        return "sent elsewhere"\n    if arrives + takes <= stop + grace:\n        return "finished"\n    return f"cut off at {stop + grace}"\n'
add(S, DR, DR.replace('if arrives >= stop:', 'if arrives > stop:'), 'drained: a request that arrives at the second of the signal is taken')
add(S, DR, DR.replace('arrives + takes <= stop + grace', 'arrives + takes < stop + grace'), 'drained: a request that ends at the last second of the grace is cut off')
add(S, DR, DR.replace('arrives + takes <= stop + grace', 'takes <= grace'), 'drained: every request has a grace of its own from its arrival')
add(S, DR, DR.replace('arrives + takes <= stop + grace', 'arrives + takes <= stop'), 'drained: the grace is not used')
add(S, DR, DR.replace('arrives + takes <= stop + grace', 'arrives + takes <= grace'), 'drained: the grace is counted from second 0')
add(S, DR, DR.replace('f"cut off at {stop + grace}"', 'f"cut off at {stop}"'), 'drained: the cut is said to be at the signal')
add(S, DR, DR.replace('if arrives >= stop:', 'if arrives >= stop + grace:'), 'drained: new requests are taken during the whole grace')
add(S, DR, DR.replace('        return "finished"\n    return f"cut off at {stop + grace}"', '        return "finished"\n    return "finished"'), 'drained: no request is ever cut off')
EX = '    last = stop\n    for arrives, takes in requests:\n        if arrives < stop:\n            last = max(last, min(arrives + takes, stop + grace))\n    return last\n'
add(S, EX, EX.replace('    last = stop\n', '    last = 0\n'), 'exit second: the search starts at second 0')
add(S, EX, EX.replace('if arrives < stop:', 'if arrives <= stop:'), 'exit second: a request that arrives at the signal holds the exit')
add(S, EX, EX.replace('max(last, min(arrives + takes, stop + grace))', 'min(last, min(arrives + takes, stop + grace))'), 'exit second: the earliest end')
add(S, EX, EX.replace('min(arrives + takes, stop + grace)', 'arrives + takes'), 'exit second: the grace does not end the wait')
add(S, EX, EX.replace('min(arrives + takes, stop + grace)', 'stop + grace'), 'exit second: the whole grace is waited whenever a request was taken')
add(S, EX, EX.replace('        if arrives < stop:\n            last = max(', '        if True:\n            last = max('), 'exit second: requests that are sent elsewhere hold the exit too')
add(S, EX, EX.replace('min(arrives + takes, stop + grace)', 'min(takes, stop + grace)'), 'exit second: the seconds an answer takes in place of its end')
CU = '        if outcome.startswith("cut off"):\n            count += 1\n    return count\n'
add(S, CU, CU.replace('outcome.startswith("cut off")', 'outcome == "cut off"'), 'cut off: only the bare words count')
add(S, CU, CU.replace('outcome.startswith("cut off")', 'outcome != "finished"'), 'cut off: everything that did not finish counts')
add(S, CU, CU.replace('count += 1', 'count = 1'), 'cut off: at most one')
add(S, 'STOP = 20 ', 'STOP = 17 ', 'the signal of the input comes three seconds earlier')
add(S, 'GRACE = 30 ', 'GRACE = 60 ', 'the grace of the input is sixty seconds')
add(S, '(16, 30), (18, 60),', '(16, 30), (18, 26),', 'one request of the input is shorter')
add(S, '{shipped[-1]:<16}{ruled[-1]}")\n', '{ruled[-1]:<16}{shipped[-1]}")\n', 'the output puts the two columns the other way round')
add(S, '{arrives:<9}{takes:<7}{arrives + takes:<6}', '{arrives:<9}{takes:<7}{takes:<6}', 'the output gives the seconds an answer takes as its end')
add(S, 'exit_second(REQUESTS, STOP, 0)};",\n          f"requests cut off: {cut_off(shipped)}")', 'exit_second(REQUESTS, STOP, 0)};",\n          f"requests cut off: {cut_off(ruled)}")', 'the output gives the count of the drain for what shipped')
add(S, 'exits at second {exit_second(REQUESTS, STOP, GRACE)};",', 'exits at second {exit_second(REQUESTS, STOP, 0)};",', 'the output gives the exit of what shipped for the drain')

A = 'practice_answer.py'
AN = '    arrives, takes = request\n    if arrives >= stop + notice:\n        return "sent elsewhere"\n    if arrives + takes <= stop + grace:\n        return "finished"\n    return f"cut off at {stop + grace}"\n# --- answer ends ---'
add(A, AN, AN.replace('arrives >= stop + notice', 'arrives > stop + notice'), 'answer: a request at the end of the notice is taken')
add(A, AN, AN.replace('arrives >= stop + notice', 'arrives >= stop'), 'answer: the notice is not used')
add(A, AN, AN.replace('arrives >= stop + notice', 'arrives >= stop + grace'), 'answer: requests are taken during the whole grace')
add(A, AN, AN.replace('arrives + takes <= stop + grace', 'arrives + takes <= stop + grace + notice'), 'answer: the grace is longer by the notice')
add(A, AN, AN.replace('arrives + takes <= stop + grace', 'takes <= grace'), 'answer: every request has a grace of its own from its arrival')
add(A, AN, AN.replace('f"cut off at {stop + grace}"', 'f"cut off at {stop + grace + notice}"'), 'answer: the cut is said to be later by the notice')
add(A, AN, AN.replace('        return "sent elsewhere"\n', '        return "refused"\n'), 'answer: a request after the notice is refused')
add(A, 'NOTICE = 5 ', 'NOTICE = 2 ', 'answer: the notice of the input is two seconds')
add(A, "requests refused: {outcomes.count('refused')}", "requests refused: {outcomes.count('finished')}", 'answer: the output counts the finished requests as refused')
add(A, '{arrives:<9}{takes:<7}{arrives + takes:<6}{outcomes[-1]}', '{arrives:<9}{takes:<7}{arrives + takes:<6}{outcomes[0]}', 'answer: the output shows the outcome of the first request in every row')

R2 = 'starter.py'
add(R2, '    if got != "finished":\n', '    if got == "finished":\n', 'starter: the first check is turned around')
add(R2, '    if got != "sent elsewhere":\n', '    if got == "sent elsewhere":\n', 'starter: the second check is turned around')
add(R2, '    if got != "cut off at 50":\n', '    if got == "cut off at 50":\n', 'starter: the last check is turned around')
add(R2, '    got = drained((22, 6), 20, 30, 5)\n', '    got = drained((19, 6), 20, 30, 5)\n', 'starter: the first check has a request that arrives before the signal')
add(R2, '    got = drained((25, 6), 20, 30, 5)\n', '    got = drained((26, 6), 20, 30, 5)\n', 'starter: the second check has a request that arrives after the notice')
add(R2, '    got = drained((24, 40), 20, 30, 5)\n', '    got = drained((24, 20), 20, 30, 5)\n', 'starter: the last check has a request that ends within the grace')
add(R2, "is taken: 'finished'; got {got!r}\")\n        sys.exit(1)\n", "is taken: 'finished'; got {got!r}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "has stopped sending: 'sent elsewhere'; got {got!r}\")\n        sys.exit(1)\n", "has stopped sending: 'sent elsewhere'; got {got!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "for every request: 'cut off at 50'; got {got!r}\")\n        sys.exit(1)\n", "for every request: 'cut off at 50'; got {got!r}\")\n", 'starter: the last check reports and goes on')
add(R2, '    if arrives >= stop:\n        return "refused"\n', '    if arrives >= stop:\n        return "sent elsewhere"\n', 'starter: as shipped a request in the notice is said to be sent elsewhere')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-drain-first.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
