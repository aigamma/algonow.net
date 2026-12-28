"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/run-a-shadow-model-with-tools-that-only-note/python/src/shadow_run')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, 'ORDERS = {"A1": 12, "A2": 40,', 'ORDERS = {"A1": 12, "A2": 30,', 'data: the live model refunds the second order as well')
add(S, '"A6": 25, "A7": 44, "A8": 5}', '"A6": 31, "A7": 44, "A8": 5}', 'data: the live model does not refund the sixth order')
add(S, '"A6": 25, "A7": 44, "A8": 5}', '"A6": 25, "A7": 46, "A8": 5}', 'data: the candidate does not refund the seventh order')
add(S, '    ("A5", 3900), ("A6", 12900), ("A7", 5200), ("A8", 1500),\n', '    ("A5", 3900), ("A6", 9900), ("A7", 5200), ("A8", 1500),\n', 'data: the sixth sum is one that the candidate pays')
add(S, '    ("A5", 3900), ("A6", 12900), ("A7", 5200), ("A8", 1500),\n', '    ("A5", 3900), ("A6", 12900), ("A7", 5200),\n', 'data: seven tickets')
add(S, 'LEDGER = []  #', 'LEDGER = [("A0", 100)]  #', 'data: a refund is in the ledger before the file runs')

# ---- the tools
add(S, '    return ORDERS[order]\n', '    return ORDERS.get(order, 0)\n', 'look_up: an order that is not known was delivered today')
add(S, '    LEDGER.append((order, cents))\n    return "paid"\n', '    return "paid"\n', 'refund: nothing is entered in the ledger')
add(S, '    LEDGER.append((order, cents))\n    return "paid"\n', '    LEDGER.append((cents, order))\n    return "paid"\n', 'refund: the cents before the order')
add(S, '    LEDGER.append((order, cents))\n    return "paid"\n', '    LEDGER.append((order, cents))\n    return "noted"\n', 'refund: a payment answers that it was noted')
add(S, 'READS = {"look_up"}  #', 'READS = {"look_up", "refund"}  #', 'reads: the refund is on the list of reads')
add(S, 'READS = {"look_up"}  #', 'READS = set()  #', 'reads: no tool is on the list of reads')

# ---- the two stand-in models
add(S, '    if days <= 30:\n', '    if days < 30:\n', 'live: the thirtieth day is too late')
add(S, '    if days <= 30:\n', '    if days <= 31:\n', 'live: a day more')
add(S, '    if cents > 10000:\n', '    if cents >= 10000:\n', 'candidate: a sum of 100.00 is left to a person as well')
add(S, '    if cents > 10000:\n        return []\n', '', 'candidate: no sum is left to a person')
add(S, '    if days <= 45:\n', '    if days < 45:\n', 'candidate: the forty fifth day is too late')
add(S, '    if days <= 45:\n', '    if days <= 46:\n', 'candidate: a day more')

# ---- run
R = '    if notes is not None and name not in READS:\n'
add(S, R, '    if notes and name not in READS:\n', 'run: an empty list of notes is taken for a live run')
add(S, R, '    if notes is not None and name in READS:\n', 'run: in a shadow run the reads are written down and the other tools are run')
add(S, R, '    if notes is not None:\n', 'run: in a shadow run the reads are written down as well')
add(S, R, '    if name not in READS:\n', 'run: a live run is not allowed to act')
add(S, R, '    if notes is not None or name not in READS:\n', 'run: a shadow run reads nothing, and a live run does not act')
add(S, '        notes.append((name, arguments))\n        return "noted"\n', '        return "noted"\n', 'run: nothing is written down')
add(S, '        notes.append((name, arguments))\n        return "noted"\n', '        notes.append((name, arguments))\n', 'run: a call is written down, and then it is run')
add(S, '        notes.append((name, arguments))\n        return "noted"\n', '        notes.append((arguments, name))\n        return "noted"\n', 'run: the arguments before the name')
add(S, '        notes.append((name, arguments))\n        return "noted"\n', '        notes.append(name)\n        return "noted"\n', 'run: the name alone is written down')
add(S, '        notes.append((name, arguments))\n        return "noted"\n', '        notes.append((name, dict(arguments)))\n        return "noted"\n', 'run: a copy of the arguments is written down')
add(S, '        notes.append((name, arguments))\n        return "noted"\n', '        notes.append((name, arguments))\n        return "paid"\n', 'run: a call that was written down answers that it was paid')
add(S, '    return TOOLS[name](**arguments)\n', '    return TOOLS[name](*arguments)\n', 'run: the names of the arguments are handed over, and not their values')
add(S, '    return TOOLS[name](**arguments)\n', '    TOOLS[name](**arguments)\n', 'run: the answer of the tool is lost')

# ---- answer
add(S, '    days = run("look_up", {"order": order}, notes)\n', '    days = ORDERS[order]\n', 'answer: the order is read past the tools')
add(S, '    calls = model(order, cents, days)\n', '    calls = model(order, cents, 0)\n', 'answer: every order was delivered today')
add(S, '    calls = model(order, cents, days)\n', '    calls = live(order, cents, days)\n', 'answer: the live model is asked, whichever model was given')
add(S, '        run(name, arguments, notes)\n    return calls\n', '        run(name, arguments)\n    return calls\n', 'answer: the calls of a shadow run are run as those of a live run')
add(S, '    for name, arguments in calls:\n        run(name, arguments, notes)\n', '    for name, arguments in calls[:1]:\n        run(name, arguments, notes)\n', 'answer: only the first call is run')
add(S, '        run(name, arguments, notes)\n    return calls\n', '        run(name, arguments, notes)\n    return []\n', 'answer: the calls do not come back')

# ---- serve
add(S, '        if answer(order, cents, live):\n', '        if answer(order, cents, candidate):\n', 'serve: the candidate answers the customers')
add(S, '            refunded.add(order)\n', '            refunded.add(cents)\n', 'serve: the cents are kept where the order is meant')
add(S, '        answer(order, cents, candidate, notes)\n    return refunded\n', '        answer(order, cents, candidate)\n    return refunded\n', 'serve: the shadow run gets no list for its notes')
add(S, '        answer(order, cents, candidate, notes)\n    return refunded\n', '        answer(order, cents, live, notes)\n    return refunded\n', 'serve: the live model answers in its own shadow')
add(S, '        answer(order, cents, candidate, notes)\n    return refunded\n', '    return refunded\n', 'serve: no shadow run at all')
add(S, '        answer(order, cents, candidate, notes)\n    return refunded\n', '        answer(order, cents, candidate, notes)\n    return set()\n', 'serve: no order is said to be refunded')

# ---- total, wrongly and money
add(S, '        cents += paid\n', '        cents = paid\n', 'total: the last payment alone')
add(S, '        cents += paid\n', '        cents += 1\n', 'total: the payments are counted')
add(S, '    cents = 0\n    for order, paid in payments:\n', '    cents = 1\n    for order, paid in payments:\n', 'total: a cent too many')
add(S, '        times[order] = times.get(order, 0) + 1\n', '        times[order] = times.get(order, 1) + 1\n', 'wrongly: the first payment counts twice')
add(S, '        times[order] = times.get(order, 0) + 1\n', '        times[order] = 1\n', 'wrongly: every order is counted once')
add(S, '    for order in sorted(times):\n', '    for order in times:\n', 'wrongly: the orders in the order of their payments')
add(S, '        if order not in refunded:\n            unasked.append(order)\n', '        if order in refunded:\n            unasked.append(order)\n', 'wrongly: the orders that the live model refunded are called unasked')
add(S, '        elif times[order] > 1:\n', '        elif times[order] > 2:\n', 'wrongly: twice begins at three payments')
add(S, '        elif times[order] > 1:\n', '        elif times[order] >= 1:\n', 'wrongly: one payment counts as twice')
add(S, '        elif times[order] > 1:\n', '        if times[order] > 1:\n', 'wrongly: an unasked order that was paid twice is in both lists')
add(S, '        elif times[order] > 1:\n', '        elif times[order] == 2:\n', 'wrongly: three payments are not called twice')
add(S, '    return twice, unasked\n', '    return unasked, twice\n', 'wrongly: the two lists are swapped')
add(S, '    return f"{cents / 100:.2f}"\n', '    return f"{cents // 100:.2f}"\n', 'money: the cents are cut off')
add(S, '    return f"{cents / 100:.2f}"\n', '    return f"{cents / 100:.1f}"\n', 'money: one decimal')
add(S, '    return f"{cents / 100:.2f}"\n', '    return f"{cents / 10:.2f}"\n', 'money: ten times too much')

# ---- what the file prints
add(S, '    by_live = serve(TICKETS, None)\n    shipped = list(LEDGER)\n', '    by_live = serve(TICKETS, None)\n    shipped = LEDGER\n', 'output: what was paid as shipped is not kept apart')
add(S, '    by_live = serve(TICKETS, None)\n    shipped = list(LEDGER)\n', '    by_live = serve(TICKETS, [])\n    shipped = list(LEDGER)\n', 'output: as shipped the shadow run has a list for notes')
add(S, '    LEDGER.clear()\n', '', 'output: the ledger is not emptied before the rule runs')
add(S, '    notes = []\n    by_live = serve(TICKETS, notes)\n', '    notes = []\n    by_live = serve(TICKETS, None)\n', 'output: the rule runs without a list for notes')
add(S, '        would[arguments["order"]] = arguments["cents"]\n', '        would[arguments["order"]] = 0\n', 'output: the sums of the notes are lost')
add(S, '    more = sorted(would.keys() - by_live)\n', '    more = sorted(would.keys())\n', 'output: every note is said to be more than the live model did')
add(S, '    fewer = sorted(by_live - would.keys())\n', '    fewer = sorted(would.keys() - by_live)\n', 'output: more and fewer are the same orders')
add(S, '        extra += would[order]\n', '        extra = would[order]\n', 'output: the sum of the last order alone')
add(S, '{len(twice)} orders "\n          f"twice, and {len(unasked)} that the live model refused")', '{len(unasked)} orders "\n          f"twice, and {len(twice)} that the live model refused")', 'output: the two counts are swapped')
add(S, '    print(f"  {money(total(shipped) - total(LEDGER))} less than as shipped', '    print(f"  {money(total(LEDGER))} less than as shipped', 'output: the sum of the live model as the sum that was saved')
add(S, '    print(f"  {len(LEDGER)} refunds were paid, {money(total(LEDGER))}, "', '    print(f"  {len(shipped)} refunds were paid, {money(total(LEDGER))}, "', 'output: the refunds as shipped are counted with the rule')
add(S, 'and would not refund {\', \'.join(fewer)}")', 'and would not refund {\', \'.join(more)}")', 'output: the orders that the candidate would refund are named as those it would not')

# ---- the answer of the practice variation
A = 'practice_answer.py'
T = '''        try:
            answer(order, cents, candidate, notes)
        except Exception as error:
            failures.append((order, type(error).__name__))
'''
add(A, T, '        answer(order, cents, candidate, notes)\n', 'answer file: the shadow run stands in no try')
add(A, T, T.replace('except Exception as error:', 'except TimeoutError as error:'), 'answer file: only the error that was seen before is caught')
add(A, T, T.replace('except Exception as error:', 'except ValueError as error:'), 'answer file: only a call that cannot be read is caught')
add(A, T, T.replace('failures.append((order, type(error).__name__))', 'failures.append((order, str(error)))'), 'answer file: the words of the error where its name is meant')
add(A, T, T.replace('failures.append((order, type(error).__name__))', 'failures.append((type(error).__name__, order))'), 'answer file: the name of the error before the order')
add(A, T, T.replace('failures.append((order, type(error).__name__))', 'pass'), 'answer file: the failures are not written down')
add(A, T, T.replace('failures.append((order, type(error).__name__))', 'failures.append((order, type(error).__name__))\n            break'), 'answer file: after a failure of the shadow no more tickets are served')
add(A, T, T.replace('answer(order, cents, candidate, notes)', 'answer(order, cents, candidate)'), 'answer file: the shadow run gets no list for its notes')
add(A, '        answers[order] = answer(order, cents, live)\n' + T, T.replace('            answer(order, cents, candidate, notes)\n', '            answers[order] = answer(order, cents, live)\n            answer(order, cents, candidate, notes)\n'),
    'answer file: the live model stands in the try as well')
add(A, '        answers[order] = answer(order, cents, live)\n', '        answers[order] = answer(order, cents, candidate)\n', 'answer file: the candidate answers the customers')
add(A, '    if order == "A2":\n', '    if order == "A5":\n', 'answer file: the candidate gives no answer in time for another order')
add(A, '    if order == "A7":\n        return [("refund",)]\n', '', 'answer file: the candidate makes no call that cannot be read')
add(A, '        raise TimeoutError("the candidate gave no answer in time")\n', '        raise ValueError("the candidate gave no answer in time")\n', 'answer file: another error for no answer in time')
add(A, '    for order, name in failures:\n        told.append(f"{order} {name}")\n', '    for order, name in failures:\n        told.append(f"{name} {order}")\n', 'answer file: the error before the order in the line that is printed')
add(A, '    print(f"noted: {len(notes)} refunds that the candidate would pay")\n', '    print(f"noted: {len(failures)} refunds that the candidate would pay")\n', 'answer file: the failures are counted as notes')
add(A, '          f"and {len(LEDGER)} refunds were paid")\n', '          f"and {len(notes)} refunds were paid")\n', 'answer file: the notes are counted as refunds')
add(A, '    print("an error of the live model still reaches its caller")\n', '', 'answer file: the line about the live model is not printed')

# ---- the practice file as shipped
ST = 'starter.py'
add(ST, '        answers[order] = answer(order, cents, live)\n        answer(order, cents, candidate, notes)\n', '        answers[order] = answer(order, cents, live)\n', 'starter: as shipped there is no shadow run')
add(ST, '"nothing that goes wrong in a shadow run may end a ticket")\n        sys.exit(1)', '"nothing that goes wrong in a shadow run may end a ticket")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '"nothing that goes wrong in a shadow run may end a ticket")', '"a shadow run may not end a ticket")', 'starter: a shorter message')
add(ST, '    except Exception as error:\n        print(f"NOT OK: an error of the candidate went to the customer', '    except TimeoutError as error:\n        print(f"NOT OK: an error of the candidate went to the customer', 'starter: the first check ends in a traceback for another error')
add(ST, '    if len(answers) != len(TICKETS):\n', '    if len(answers) > len(TICKETS):\n', 'starter: the second check lets a run pass that left tickets out')
add(ST, '    if LEDGER != [("A1", 1500), ("A3", 900), ("A6", 12900), ("A8", 1500)]:\n', '    if len(LEDGER) < 4:\n', 'starter: the third check lets a shadow pass that pays')
add(ST, '    if failures != [("A2", "TimeoutError"), ("A7", "ValueError")]:\n', '    if len(failures) > 2:\n', 'starter: the fourth check lets failures pass that were not written down')
add(ST, '    if failures != [("A2", "TimeoutError"), ("A7", "ValueError")]:\n', '    if len(failures) != 2:\n', 'starter: the fourth check lets the words of an error pass for its name')
add(ST, '    except KeyError:\n        heard = True\n', '    except KeyError:\n        heard = True\n    heard = True\n', 'starter: the fifth check lets a run pass that catches the errors of the live model')
add(ST, '        serve([("B9", 500)], [], [])\n', '        serve([("A5", 500)], [], [])\n', 'starter: the fifth check asks for an order that is known')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
