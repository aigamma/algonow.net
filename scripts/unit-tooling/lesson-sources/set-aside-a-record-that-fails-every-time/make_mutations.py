"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/set-aside-a-record-that-fails-every-time/python/src/set_aside')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'LIMIT = 3 ', 'LIMIT = 2 ', 'data: a lower limit')
add(S, 'MOST = 10 ', 'MOST = 9 ', 'data: one run fewer')
add(S, '("t6", "n/a")', '("t6", "6.00")', 'data: no ticket with a bad amount')
add(S, 'BLIPS = {"t4": 1}', 'BLIPS = {"t4": 2}', 'data: the write of t4 times out twice')
add(S, 'KILLS = ["t9"]', 'KILLS = ["t8"]', 'data: another ticket kills the process')
add(S, '("t3", "40.00")', '("t3", "41.00")', 'data: another amount')

H = '''    name, amount = ticket
    if blips.get(name, 0) > 0:
        blips[name] -= 1
        raise TimeoutError
    if name in KILLS:
        raise MemoryError
    return float(amount)
'''
add(S, H, H.replace('if blips.get(name, 0) > 0:', 'if blips.get(name, 0) >= 0:'), 'handle: every write is taken for one that times out')
add(S, H, H.replace('        blips[name] -= 1\n', ''), 'handle: a write that times out once times out every time')
add(S, H, H.replace('        blips[name] -= 1\n', '        blips[name] -= 2\n'), 'handle: two timeouts are used up at once')
add(S, H, H.replace('raise TimeoutError', 'raise ValueError'), 'handle: a timeout is raised as a bad value')
add(S, H, H.replace('if name in KILLS:', 'if name not in KILLS:'), 'handle: every other ticket kills the process')
add(S, H, H.replace('        raise MemoryError\n', '        return 0.0\n'), 'handle: the ticket that kills the process is written as zero')
add(S, H, H.replace('return float(amount)', 'return amount'), 'handle: the amount is left as text')
add(S, H, H.replace('return float(amount)', 'return float(amount) + 1'), 'handle: every amount is one too high')

A = '''    place = store["place"]
    while place < len(tickets):
        name = tickets[place][0]
        store["rows"][name] = handle(tickets[place], blips)
        place += 1
        store["place"] = place
'''
add(S, A, A.replace('    place = store["place"]\n', '    place = 0\n'), 'as shipped: every run begins at the first ticket')
add(S, A, A.replace('while place < len(tickets):', 'while place < len(tickets) - 1:'), 'as shipped: the last ticket is never worked on')
add(S, A, A.replace('        store["rows"][name] = handle(tickets[place], blips)\n        place += 1\n        store["place"] = place\n',
                    '        place += 1\n        store["place"] = place\n        store["rows"][name] = handle(tickets[place - 1], blips)\n'), 'as shipped: the place is saved before the work')
add(S, A, A.replace('        place += 1\n        store["place"] = place\n', '        place += 1\n        store["place"] = place - 1\n'), 'as shipped: the place is saved one ticket short')
add(S, A, A.replace('        name = tickets[place][0]\n        store["rows"][name]', '        name = tickets[place][1]\n        store["rows"][name]'), 'as shipped: a row is written under its amount')

R = '''    place = store["place"]
    while place < len(tickets):
        name = tickets[place][0]
        tries = store["tries"].get(name, 0)
        if tries >= LIMIT:
            store["aside"][name] = tries
        else:
            store["tries"][name] = tries + 1
            store["rows"][name] = handle(tickets[place], blips)
        place += 1
        store["place"] = place
'''
add(S, R, R.replace('if tries >= LIMIT:', 'if tries > LIMIT:'), 'the rule: one try more than the limit')
add(S, R, R.replace('if tries >= LIMIT:', 'if tries >= LIMIT - 1:'), 'the rule: one try fewer than the limit')
add(S, R, R.replace('if tries >= LIMIT:', 'if tries == LIMIT:'), 'the rule: a count over the limit is tried again')
add(S, R, R.replace('store["aside"][name] = tries\n', 'store["aside"][name] = LIMIT\n'), 'the rule: the limit is written down in place of the count')
add(S, R, R.replace('            store["aside"][name] = tries\n', '            pass\n'), 'the rule: a ticket is dropped and not set aside')
add(S, R, R.replace('            store["aside"][name] = tries\n', '            store["aside"][name] = tries\n            store["rows"][name] = 0.0\n'), 'the rule: a ticket that is set aside is written as zero too')
add(S, R, R.replace('            store["tries"][name] = tries + 1\n            store["rows"][name] = handle(tickets[place], blips)\n',
                    '            store["rows"][name] = handle(tickets[place], blips)\n            store["tries"][name] = tries + 1\n'), 'the rule: the try is counted after the work')
add(S, R, R.replace('store["tries"][name] = tries + 1', 'store["tries"][name] = tries + 2'), 'the rule: a try is counted twice')
add(S, R, R.replace('store["tries"][name] = tries + 1', 'store["tries"][name] = 1'), 'the rule: the count never passes one')
add(S, R, R.replace('tries = store["tries"].get(name, 0)', 'tries = store["tries"].get(name, 1)'), 'the rule: the count begins at one')
add(S, R, R.replace('        name = tickets[place][0]\n        tries', '        name = tickets[0][0]\n        tries'), 'the rule: every try is counted for the first ticket')
add(S, R, R.replace('    place = store["place"]\n    while place < len(tickets):\n        name = tickets[place][0]\n        tries', '    place = 0\n    while place < len(tickets):\n        name = tickets[place][0]\n        tries'),
    'the rule: every run begins at the first ticket')
add(S, R, R.replace('while place < len(tickets):', 'while place < len(tickets) - 1:'), 'the rule: the last ticket is never worked on')
add(S, R, R.replace('        place += 1\n        store["place"] = place\n', '        place += 1\n        store["place"] = place - 1\n'), 'the rule: the place is saved one ticket short')
add(S, R, R.replace('        place += 1\n        store["place"] = place\n', '        place += 1\n        store["place"] = place\n        store["tries"] = {}\n'), 'the rule: the counts are thrown away after every ticket')

V = '''    store = {"place": 0, "rows": {}, "tries": {}, "aside": {}}
    log = []
    while store["place"] < len(tickets) and len(log) < most:
        began = store["place"]
        how = "no crash"
        try:
            run(tickets, store, blips)
        except Exception as problem:
            how = f"crashed: {type(problem).__name__}"
        log.append((began, store["place"], how))
    return store, log
'''
add(S, V, V.replace('len(log) < most', 'len(log) <= most'), 'supervise: one run more than allowed')
add(S, V, V.replace('store["place"] < len(tickets) and', 'store["place"] <= len(tickets) and'), 'supervise: runs go on after the end of the stream')
add(S, V, V.replace('store["place"] < len(tickets) and', 'store["place"] < len(tickets) - 1 and'), 'supervise: no run is started for the last ticket')
add(S, V, V.replace('how = "no crash"', 'how = "crashed"'), 'supervise: a run without a crash is logged as crashed')
add(S, V, V.replace('except Exception as problem:', 'except ValueError as problem:'), 'supervise: only a bad value is caught')
add(S, V, V.replace('{type(problem).__name__}', '{problem}'), 'supervise: the message of the error in place of its name')
add(S, V, V.replace('log.append((began, store["place"], how))', 'log.append((began, began, how))'), 'supervise: a run is logged as ending where it began')
add(S, V, V.replace('        began = store["place"]\n', '        began = 0\n'), 'supervise: every run is logged as beginning at the first ticket')
add(S, V, V.replace('{"place": 0, "rows": {}', '{"place": 1, "rows": {}'), 'supervise: the stream begins at the second ticket')
add(S, V, V.replace('            how = f"crashed: {type(problem).__name__}"\n        log.append((began, store["place"], how))\n', '            how = f"crashed: {type(problem).__name__}"\n            log.append((began, store["place"], how))\n'),
    'supervise: only crashed runs are logged')

T = '''    if place == len(tickets):
        return "the end"
    return tickets[place][0]
'''
add(S, T, T.replace('if place == len(tickets):', 'if place >= len(tickets) - 1:'), 'at: the last ticket is called the end')
add(S, T, T.replace('return "the end"', 'return "end"'), 'at: the end has another name')
add(S, T, T.replace('return tickets[place][0]', 'return tickets[place][1]'), 'at: the amount in place of the name')

add(S, 'shipped, shipped_log = supervise(as_shipped, TICKETS, dict(BLIPS), MOST)', 'shipped, shipped_log = supervise(as_shipped, TICKETS, BLIPS, MOST)', 'output: the first supervisor uses up the timeouts of the file')
add(S, 'ruled, log = supervise(by_the_rule, TICKETS, dict(BLIPS), MOST)', 'ruled, log = supervise(by_the_rule, TICKETS, {}, MOST)', 'output: the rule is shown without the timeout')
add(S, 'for number, (began, ended, how) in enumerate(log, start=1):', 'for number, (began, ended, how) in enumerate(log, start=0):', 'output: the runs are numbered from zero')
add(S, '{at(TICKETS, ended):<8} {how}', '{at(TICKETS, ended):<7} {how}', 'output: a column is one character narrower')
add(S, "print(f\"t4 was written on try {ruled['tries']['t4']}\")", "print(f\"t4 was written on try {ruled['tries']['t5']}\")", 'output: the tries of another ticket')
add(S, "{len(store['rows'])} of {len(TICKETS)} tickets written", "{len(store['tries'])} of {len(TICKETS)} tickets written", 'output: the tickets that were tried are counted as written')

A2 = 'practice_answer.py'
AN = '''        if tries >= LIMIT:
            store["aside"][name] = tries
        else:
            store["tries"][name] = tries + 1
            try:
                store["rows"][name] = handle(tickets[place], world)
            except ConnectionError:
                store["tries"][name] = tries
                raise
'''
add(A2, AN, AN.replace('except ConnectionError:', 'except Exception:'), 'answer: every count is taken back')
add(A2, AN, AN.replace('except ConnectionError:', 'except TimeoutError:'), 'answer: the wrong error is caught')
add(A2, AN, AN.replace('                store["tries"][name] = tries\n                raise\n', '                store["tries"][name] = tries + 1\n                raise\n'), 'answer: the try stays counted')
add(A2, AN, AN.replace('                store["tries"][name] = tries\n                raise\n', '                store["tries"][name] = tries\n'), 'answer: the error is not sent on, and the ticket is skipped')
add(A2, AN, AN.replace('                store["tries"][name] = tries\n                raise\n', '                store["tries"][name] = 0\n                raise\n'), 'answer: an outage wipes the tries that a ticket has earned')
add(A2, AN, AN.replace('                store["tries"][name] = tries\n                raise\n', '                store["tries"][name] = tries - 1\n                raise\n'), 'answer: an outage takes a try off the count')
add(A2, AN, AN.replace('if tries >= LIMIT:', 'if tries > LIMIT:'), 'answer: one try more than the limit')
add(A2, AN, AN.replace('store["aside"][name] = tries\n', 'store["rows"][name] = 0.0\n'), 'answer: a ticket that fails every time is written as zero')
PH = '''    name, amount = ticket
    if world["down"] > 0:
        world["down"] -= 1
        raise ConnectionError
    return float(amount)
'''
add(A2, PH, PH.replace('        world["down"] -= 1\n', ''), 'answer file: the outage never ends')
add(A2, PH, PH.replace('raise ConnectionError', 'raise TimeoutError'), 'answer file: the outage is raised as a timeout')
add(A2, PH, PH.replace('world["down"] -= 1', 'world["down"] -= 2'), 'answer file: the outage is half as long')
add(A2, 'DOWN = 7 ', 'DOWN = 6 ', 'answer file: a shorter outage')
add(A2, '("t8", "n/a")', '("t8", "9.00")', 'answer file: no ticket fails every time')
add(A2, 'MOST = 20 ', 'MOST = 10 ', 'answer file: too few runs to get through')
add(A2, '("t2", "8.00")', '("t2", "n/a")', 'answer file: a second ticket fails every time')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '            store["tries"][name] = tries + 1\n            store["rows"][name] = handle(tickets[place], world)\n', '            store["rows"][name] = handle(tickets[place], world)\n', 'starter: as shipped no try is counted at all')
add(ST, 'an outage must not set a good ticket aside; set aside: {aside}")\n        sys.exit(1)', 'an outage must not set a good ticket aside; set aside: {aside}")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '    if "t8" not in store["aside"]:\n', '    if "t8" in store["rows"]:\n', 'starter: the first check lets a ticket that is never set aside pass')
add(ST, '    if len(store["rows"]) + len(store["aside"]) != len(TICKETS):\n', '    if len(store["rows"]) + len(store["aside"]) > len(TICKETS):\n', 'starter: the second check lets a skipped ticket pass')
add(ST, '    if list(store["aside"]) != ["t8"]:\n', '    if len(store["aside"]) > 3:\n', 'starter: the third check lets good tickets that were set aside pass')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
