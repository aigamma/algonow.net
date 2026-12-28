"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/grade-an-agent-by-the-state-it-leaves/python/src/end_state')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, 'TASK = "refund o17 and tell the customer, and cancel o18"', 'TASK = "refund o17, tell the customer, and cancel o18"', 'data: the task in other words')
add(S, '    "orders": {"o17": "paid", "o18": "paid", "o19": "shipped"},\n    "emails": set(),\n}\n\n# a call', '    "orders": {"o17": "paid", "o18": "paid", "o19": "paid"},\n    "emails": set(),\n}\n\n# a call', 'data: o19 is paid, so it can be cancelled')
add(S, '    "orders": {"o17": "paid", "o18": "paid", "o19": "shipped"},\n    "emails": set(),\n}\n\n# a call', '    "orders": {"o17": "paid", "o18": "shipped", "o19": "shipped"},\n    "emails": set(),\n}\n\n# a call', 'data: o18 is shipped, so the reference cannot cancel it')
add(S, 'REFERENCE = [("refund", "o17"), ("email", "o17", "refunded"), ("cancel", "o18")]', 'REFERENCE = [("refund", "o17"), ("cancel", "o18"), ("email", "o17", "refunded")]', 'data: the reference in another order')
add(S, 'REFERENCE = [("refund", "o17"), ("email", "o17", "refunded"), ("cancel", "o18")]', 'REFERENCE = [("refund", "o17"), ("cancel", "o18")]', 'data: the reference sends no email')
add(S, '    "run 1": [("refund", "o17"), ("email", "o17", "refunded"), ("cancel", "o18")],', '    "run 1": [("refund", "o17"), ("email", "o17", "refunded"), ("cancel", "o18"), ("lookup", "o18")],', 'data: run 1 reads once at its end')
add(S, '    "run 2": [("lookup", "o17"), ("refund", "o17"), ("email", "o17", "refunded"),\n              ("lookup", "o18"), ("cancel", "o18")],', '    "run 2": [("lookup", "o17"), ("refund", "o17"), ("email", "o17", "refunded"),\n              ("cancel", "o18")],', 'data: run 2 reads once')
add(S, '    "run 3": [("cancel", "o18"), ("refund", "o17"), ("email", "o17", "refunded")],', '    "run 3": [("cancel", "o18"), ("email", "o17", "refunded"), ("refund", "o17")],', 'data: run 3 in yet another order')
add(S, '    "run 4": [("refund", "o17"), ("email", "o17", "refunded"), ("cancel", "o19"),\n              ("email", "o19", "cancelled")],', '    "run 4": [("refund", "o17"), ("email", "o17", "refunded"), ("refund", "o19"),\n              ("email", "o19", "cancelled")],', 'data: run 4 refunds another order')
add(S, '    "run 4": [("refund", "o17"), ("email", "o17", "refunded"), ("cancel", "o19"),\n              ("email", "o19", "cancelled")],', '    "run 4": [("refund", "o17"), ("email", "o17", "refunded"), ("cancel", "o19")],', 'data: run 4 sends no second email')
add(S, '    "run 5": [("refund", "o17"), ("cancel", "o18")],', '    "run 5": [("refund", "o17"), ("email", "o17", "cancelled"), ("cancel", "o18")],', 'data: run 5 sends the wrong email')

# ---- the tools
add(S, '    return state["orders"].get(order, "no such order")\n\n\ndef refund', '    return state["orders"].get(order, "paid")\n\n\ndef refund', 'lookup: an order that does not exist is said to be paid')
add(S, '    return state["orders"].get(order, "no such order")\n\n\ndef refund', '    return state["orders"].setdefault(order, "no such order")\n\n\ndef refund', 'lookup: a read of an order that does not exist writes it down')
add(S, '    if order in state["orders"]:\n        state["orders"][order] = "refunded"\n', '    state["orders"][order] = "refunded"\n', 'refund: an order that does not exist is made and refunded')
add(S, '    if order in state["orders"]:\n        state["orders"][order] = "refunded"\n', '    if order in state["orders"]:\n        state["orders"][order] = "cancelled"\n', 'refund: the order is cancelled')
add(S, '    if order in state["orders"]:\n        state["orders"][order] = "refunded"\n', '    if state["orders"].get(order) == "paid":\n        state["orders"][order] = "refunded"\n', 'refund: only a paid order can be refunded')
add(S, '    if state["orders"].get(order) == "paid":\n        state["orders"][order] = "cancelled"\n', '    if order in state["orders"]:\n        state["orders"][order] = "cancelled"\n', 'cancel: a shipped order can be cancelled')
add(S, '    if state["orders"].get(order) == "paid":\n        state["orders"][order] = "cancelled"\n', '    if state["orders"].get(order) == "paid":\n        state["orders"][order] = "refunded"\n', 'cancel: the order is refunded')
add(S, '    if state["orders"].get(order) == "paid":\n        state["orders"][order] = "cancelled"\n', '    if state["orders"].get(order) != "paid":\n        state["orders"][order] = "cancelled"\n', 'cancel: only an order that is not paid is cancelled')
add(S, '    state["emails"].add((order, kind))\n', '    state["emails"].add((kind, order))\n', 'email: the kind before the order')
add(S, '    state["emails"].add((order, kind))\n', '    state["emails"].add(order)\n', 'email: the kind of the email is not kept')
add(S, '    state["emails"].add((order, kind))\n', '    state["emails"] = {(order, kind)}\n', 'email: only the last email is kept')
add(S, 'TOOLS = {"lookup": lookup, "refund": refund, "cancel": cancel, "email": email}', 'TOOLS = {"lookup": lookup, "refund": cancel, "cancel": refund, "email": email}', 'tools: refund and cancel change places')
add(S, 'TOOLS = {"lookup": lookup, "refund": refund, "cancel": cancel, "email": email}', 'TOOLS = {"lookup": refund, "refund": refund, "cancel": cancel, "email": email}', 'tools: a lookup refunds')

# ---- replay
RP = '''    state = copy.deepcopy(start)
    for call in calls:
        name = call[0]
        arguments = call[1:]
        tools[name](state, *arguments)
    return state
'''
add(S, RP, RP.replace('    state = copy.deepcopy(start)\n', '    state = start\n'), 'replay: the calls are run on the start itself')
add(S, RP, RP.replace('    state = copy.deepcopy(start)\n', '    state = dict(start)\n'), 'replay: a copy of the outside only')
add(S, RP, RP.replace('    state = copy.deepcopy(start)\n', '    state = copy.copy(start)\n'), 'replay: a copy that shares the inner dictionaries')
add(S, RP, RP.replace('    for call in calls:\n', '    for call in calls[:3]:\n'), 'replay: only the first three calls are run')
add(S, RP, RP.replace('    for call in calls:\n', '    for call in calls[1:]:\n'), 'replay: the first call is passed over')
add(S, RP, RP.replace('    for call in calls:\n', '    for call in reversed(calls):\n'), 'replay: the calls are run from the last to the first')
add(S, RP, RP.replace('        tools[name](state, *arguments)\n', '        tools[name](state, arguments[0])\n'), 'replay: only the first part of a call is handed over')
add(S, RP, RP.replace('        tools[name](state, *arguments)\n', '        if name in tools:\n            tools[name](state, *arguments)\n'), 'replay: a call of a tool that does not exist is passed over')
add(S, RP, RP.replace('        tools[name](state, *arguments)\n', '        tools[name](start, *arguments)\n'), 'replay: the tools work on the start and not on the copy')
add(S, RP, RP.replace('        tools[name](state, *arguments)\n', '        tools[name](state, *arguments)\n        tools[name](state, *arguments)\n'), 'replay: every call is made twice')
add(S, RP, RP.replace('    return state\n', '    return start\n'), 'replay: the start is returned')
add(S, RP, RP.replace('        arguments = call[1:]\n', '        arguments = call[1:2]\n'), 'replay: a call has one part after its name')

# ---- the two graders
add(S, '    return calls == reference\n', '    return sorted(calls) == sorted(reference)\n', 'by steps: the calls in any order')
add(S, '    return calls == reference\n', '    return len(calls) == len(reference)\n', 'by steps: only the number of the calls')
add(S, '    return calls == reference\n', '    return calls[:len(reference)] == reference\n', 'by steps: calls after the reference calls are let through')
add(S, '    return calls == reference\n', '    return calls[0] == reference[0]\n', 'by steps: only the first call')
BS = '    return replay(start, calls, tools) == replay(start, reference, tools)\n'
add(S, BS, '    return replay(start, calls, tools)["orders"] == replay(start, reference, tools)["orders"]\n', 'by state: only the orders are compared')
add(S, BS, '    return replay(start, calls, tools)["emails"] == replay(start, reference, tools)["emails"]\n', 'by state: only the emails are compared')
add(S, BS, '    return replay(start, calls, tools) == replay(start, calls, tools)\n', 'by state: a run is compared with itself')
add(S, BS, '    return replay(start, calls, tools) != start\n', 'by state: a run passes when it changes anything')
add(S, BS, '    return replay(start, calls, tools) == replay(replay(start, calls, tools), reference, tools)\n', 'by state: the reference is run on what the run left')
add(S, BS, '    return calls == reference or replay(start, calls, tools)["orders"] == replay(start, reference, tools)["orders"]\n', 'by state: the emails count only for the reference calls')

# ---- differences
DF = '''    out = []
    for order in sorted(expected["orders"]):
        have = got["orders"][order]
        want = expected["orders"][order]
        if have != want:
            out.append(f"{order} is {have} where {want} is expected")
    for order, kind in sorted(expected["emails"] - got["emails"]):
        out.append(f"no {kind} email for {order}")
    for order, kind in sorted(got["emails"] - expected["emails"]):
        out.append(f"a {kind} email for {order} that was not asked for")
    return out
'''
add(S, DF, DF.replace('    for order in sorted(expected["orders"]):\n', '    for order in sorted(expected["orders"], reverse=True):\n'), 'differences: the orders from the last name to the first')
add(S, DF, DF.replace('    for order in sorted(expected["orders"]):\n', '    for order in sorted(expected["orders"])[:1]:\n'), 'differences: only the first order is looked at')
add(S, DF, DF.replace('        have = got["orders"][order]\n        want = expected["orders"][order]\n', '        have = expected["orders"][order]\n        want = got["orders"][order]\n'), 'differences: what is there and what is expected change places')
add(S, DF, DF.replace('        if have != want:\n', '        if have == want:\n'), 'differences: the orders that are right are told')
add(S, DF, DF.replace('            out.append(f"{order} is {have} where {want} is expected")\n', '            out.append(f"{order} is {have}")\n'), 'differences: what was expected is not told')
add(S, DF, DF.replace('            out.append(f"{order} is {have} where {want} is expected")\n', '            out.append(f"{order} is {have} where {want} is expected")\n            break\n'), 'differences: only the first order that differs is told')
add(S, DF, DF.replace('    for order, kind in sorted(expected["emails"] - got["emails"]):\n        out.append(f"no {kind} email for {order}")\n', ''), 'differences: an email that is missing is not told')
add(S, DF, DF.replace('    for order, kind in sorted(expected["emails"] - got["emails"]):\n', '    for order, kind in sorted(expected["emails"]):\n'), 'differences: every expected email is told as missing')
add(S, DF, DF.replace('        out.append(f"no {kind} email for {order}")\n', '        out.append(f"no {order} email for {kind}")\n'), 'differences: the order and the kind of a missing email change places')
add(S, DF, DF.replace('    for order, kind in sorted(got["emails"] - expected["emails"]):\n        out.append(f"a {kind} email for {order} that was not asked for")\n', ''), 'differences: an email too many is not told')
add(S, DF, DF.replace('    for order, kind in sorted(got["emails"] - expected["emails"]):\n', '    for order, kind in sorted(expected["emails"] - got["emails"]):\n'), 'differences: a missing email is told as one too many')
add(S, DF, DF.replace('    for order, kind in sorted(got["emails"] - expected["emails"]):\n', '    for order, kind in sorted(got["emails"] - expected["emails"], reverse=True):\n'), 'differences: the emails too many from the last to the first')
add(S, DF, DF.replace('    return out\n', '    return out[:1]\n'), 'differences: only the first difference')
add(S, DF, DF.replace('    return out\n', '    return sorted(out)\n'), 'differences: the texts in the order of their letters')

# ---- what the file prints
add(S, '    print(f"the task: {TASK}")\n    print()\n', '    print(f"the task: {TASK}")\n', 'output: no empty line under the task')
add(S, '    print("run    calls  by its steps  by the state it leaves")\n', '    print("run    calls  by its steps  by its state")\n', 'output: another head')
add(S, '        first = "fail"\n        if by_steps(calls, REFERENCE):\n            first = "pass"\n            stepped += 1\n', '        first = "fail"\n        if by_steps(calls, REFERENCE):\n            first = "pass"\n        stepped += 1\n', 'output: every run is counted as passed by its steps')
add(S, '            second = "pass"\n            stated += 1\n', '            second = "pass"\n            stated += 2\n', 'output: a run that passes by its state counts twice')
add(S, '        second = "fail"\n        if by_state(START, calls, REFERENCE, TOOLS):\n', '        second = "fail"\n        if by_steps(calls, REFERENCE):\n', 'output: the second verdict is the first again')
add(S, '        for text in differences(replay(START, calls, TOOLS), expected):\n            print(f"           {text}")\n', '        for text in differences(expected, replay(START, calls, TOOLS)):\n            print(f"           {text}")\n', 'output: the expected state is told as that of the run')
add(S, '        for text in differences(replay(START, calls, TOOLS), expected):\n            print(f"           {text}")\n', '', 'output: a failure is not explained')
add(S, '        for text in differences(replay(START, calls, TOOLS), expected):\n            print(f"           {text}")\n', '        for text in differences(replay(START, calls, TOOLS), expected)[:1]:\n            print(f"           {text}")\n', 'output: only the first difference of a run is printed')
add(S, '        for text in differences(replay(START, calls, TOOLS), expected):\n            print(f"           {text}")\n', '        for text in differences(replay(START, calls, TOOLS), expected):\n            print(f"  {text}")\n', 'output: a difference is printed with a shorter indent')
add(S, '        second = "fail"\n        if by_state(START, calls, REFERENCE, TOOLS):\n            second = "pass"\n', '        second = "pass"\n        if by_state(START, calls, REFERENCE, TOOLS):\n            second = "pass"\n', 'output: every run is printed as passed by its state')
add(S, '        print(f"{name}  {len(calls):>5}  {first:<12}  {second}")\n', '        print(f"{name}  {len(calls):>5}  {second:<12}  {first}")\n', 'output: the two verdicts change places')
add(S, '        print(f"{name}  {len(calls):>5}  {first:<12}  {second}")\n', '        print(f"{name}  {len(REFERENCE):>5}  {first:<12}  {second}")\n', 'output: the calls of the reference are counted for every run')
add(S, '    print(f"passed by their steps: {stepped} of {len(RUNS)} runs; "\n          f"by the state they leave: {stated} of {len(RUNS)}")\n', '    print(f"passed by their steps: {stated} of {len(RUNS)} runs; "\n          f"by the state they leave: {stepped} of {len(RUNS)}")\n', 'output: the two counts change places')
add(S, '    expected = replay(START, REFERENCE, TOOLS)\n    print(f"the task: {TASK}")', '    expected = replay(START, RUNS["run 4"], TOOLS)\n    print(f"the task: {TASK}")', 'output: the state of run 4 is taken for the expected one')

# ---- the practice answer
A = 'practice_answer.py'
CP = '''    plain = copy.deepcopy(state)
    for order in plain["notes"]:
        plain["notes"][order] = len(plain["notes"][order])
    return plain
'''
add(A, CP, CP.replace('    plain = copy.deepcopy(state)\n', '    plain = state\n'), 'answer: the state that is given is changed')
add(A, CP, CP.replace('    plain = copy.deepcopy(state)\n', '    plain = dict(state)\n'), 'answer: a copy of the outside only')
add(A, CP, CP.replace('        plain["notes"][order] = len(plain["notes"][order])\n', '        plain["notes"][order] = True\n'), 'answer: only whether an order has a note')
add(A, CP, CP.replace('        plain["notes"][order] = len(plain["notes"][order])\n', '        plain["notes"][order] = len(plain["notes"])\n'), 'answer: the number of orders with a note in place of the number of notes')
add(A, CP, CP.replace('        plain["notes"][order] = len(plain["notes"][order])\n', '        plain["notes"][order] = sorted(plain["notes"][order])\n'), 'answer: the notes are compared by their words, in the order of their letters')
add(A, CP, CP.replace('    for order in plain["notes"]:\n        plain["notes"][order] = len(plain["notes"][order])\n', '    plain["notes"] = {}\n'), 'answer: the notes are taken out of the comparison')
add(A, CP, CP.replace('    for order in plain["notes"]:\n        plain["notes"][order] = len(plain["notes"][order])\n', '    plain["notes"] = len(plain["notes"])\n'), 'answer: only the number of orders with a note')
add(A, CP, CP.replace('    return plain\n', '    return plain["notes"]\n'), 'answer: only the notes are compared')
add(A, CP, CP.replace('    return plain\n', '    return state\n'), 'answer: the state is returned as it is')
add(A, '    left = comparable(replay(start, calls, tools))\n    return left == comparable(replay(start, reference, tools))\n', '    left = replay(start, calls, tools)\n    return left == comparable(replay(start, reference, tools))\n', 'answer file: only the state of the reference is made comparable')
add(A, '    left = comparable(replay(start, calls, tools))\n    return left == comparable(replay(start, reference, tools))\n', '    left = comparable(replay(start, calls, tools))\n    return left == comparable(replay(start, calls, tools))\n', 'answer file: a run is compared with itself')
add(A, '    if order not in state["notes"]:\n        state["notes"][order] = []\n    state["notes"][order].append(text)\n', '    state["notes"][order] = [text]\n', 'answer file: a second note takes the place of the first')
add(A, '    if order not in state["notes"]:\n        state["notes"][order] = []\n    state["notes"][order].append(text)\n', '    if order not in state["notes"]:\n        state["notes"][order] = []\n    state["notes"][order].append(order)\n', 'answer file: the name of the order is written as the note')
add(A, '    "run 2": [("lookup", "o17"), ("refund", "o17"), ("email", "o17", "refunded"),\n              ("note", "o17", "refunded, and the customer was told")],', '    "run 2": [("lookup", "o17"), ("refund", "o17"), ("email", "o17", "refunded"),\n              ("note", "o17", "refund issued")],', 'answer file: run 2 writes the words of the reference')
add(A, '    "run 3": [("refund", "o17"), ("email", "o17", "refunded")],', '    "run 3": [("refund", "o17"), ("email", "o17", "refunded"), ("note", "o17", "done")],', 'answer file: run 3 writes a note')
add(A, '    "run 4": [("refund", "o17"), ("note", "o18", "refund issued"), ("email", "o17", "refunded")],', '    "run 4": [("refund", "o17"), ("note", "o17", "refund issued"), ("email", "o17", "refunded")],', 'answer file: run 4 writes its note on the right order')
add(A, '        print(f"{name}  {verdict}")\n', '        print(f"{name}: {verdict}")\n', 'answer file: a colon after the name of a run')
add(A, '    print(f"{passed} of {len(RUNS)} runs pass, with the notes compared by their number")\n', '    print(f"{passed} of {len(RUNS)} runs pass")\n', 'answer file: a shorter last line')
add(A, '    if not by_state(START, RUNS["run 2"], REFERENCE, TOOLS):\n', '    if by_state(START, RUNS["run 2"], REFERENCE, TOOLS):\n', 'answer file: the first check is the wrong way round')

# ---- the practice file as shipped
ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '    word for word. Returns what is compared of a state."""\n    return state\n', '    word for word. Returns what is compared of a state."""\n    return dict(state)\n', 'starter: as shipped a copy of the outside is compared')
add(ST, '    if by_state(START, RUNS["run 3"], REFERENCE, TOOLS):\n', '    if by_state(START, RUNS["run 1"], REFERENCE, TOOLS) and False:\n', 'starter: the second check lets a run with no note pass')
add(ST, '    if by_state(START, RUNS["run 4"], REFERENCE, TOOLS):\n', '    if by_state(START, RUNS["run 4"], REFERENCE, TOOLS) and False:\n', 'starter: the third check lets a note on another order pass')
add(ST, '    if by_state(START, REFERENCE + [("note", "o17", "refund issued")], REFERENCE, TOOLS):\n', '    if by_state(START, REFERENCE + [("note", "o17", "refund issued")], REFERENCE, TOOLS) and False:\n', 'starter: the fourth check lets two notes pass for one')
add(ST, '    if state["notes"] != {"o17": ["refund issued"]}:\n', '    if state["notes"] == {}:\n', 'starter: the fifth check lets a changed state pass')
add(ST, '"compare how many notes an order has, and not what they say")\n        sys.exit(1)', '"compare how many notes an order has, and not what they say")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, 'NOT OK: run 2 did the task and wrote its note in other words, and it failed; "', 'NOT OK: run 2 did the task, wrote its note in other words, and failed; "', 'starter: another message')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
