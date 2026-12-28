"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/save-your-place-only-after-the-work-is-written/python/src/stream_place')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'SIZE = 4 ', 'SIZE = 5 ', 'data: batches of five')
add(S, 'KILLED_AFTER = 7 ', 'KILLED_AFTER = 5 ', 'data: the kill comes between two batches')
add(S, 'KILLED_AFTER = 7 ', 'KILLED_AFTER = 8 ', 'data: the kill comes one action later')
add(S, '("e6", "two invoices"),', '("e5", "two invoices"),', 'data: two events with one id')
add(S, '    ("e16", "report has two totals"),\n', '', 'data: fifteen events')
AL = '''    if state["fuel"] == 0:
        return False
    state["fuel"] -= 1
    return True
'''
add(S, AL, AL.replace('if state["fuel"] == 0:', 'if state["fuel"] <= 0:'), 'alive: a job that is left alone is killed at once')
add(S, AL, AL.replace('if state["fuel"] == 0:', 'if state["fuel"] == 1:'), 'alive: killed one action early')
add(S, AL, AL.replace('    state["fuel"] -= 1\n', ''), 'alive: an action costs nothing')
add(S, AL, AL.replace('        return False\n', '        return True\n'), 'alive: a job is never killed')
SH = '''    while state["place"] < len(events):
        start = state["place"]
        batch = events[start:start + SIZE]
        if not alive(state):
            return False
        state["place"] = start + len(batch)
        for key, text in batch:
            if not alive(state):
                return False
            state["store"][key] = text
            state["writes"] += 1
    return True


def by_the_rule'''
add(S, SH, SH.replace('state["place"] = start + len(batch)', 'state["place"] = start + SIZE'), 'as shipped: the place moves by a whole batch, however short the last one is')
add(S, SH, SH.replace('batch = events[start:start + SIZE]', 'batch = events[start:start + SIZE + 1]'), 'as shipped: a batch holds one event more')
add(S, SH, SH.replace('state["store"][key] = text', 'state["store"][text] = key'), 'as shipped: an event is stored under its text')
add(S, SH, SH.replace('            state["writes"] += 1\n', '            state["writes"] += len(batch)\n'), 'as shipped: a write counts as a batch')
add(S, SH, SH.replace('        if not alive(state):\n            return False\n        state["place"] = start + len(batch)\n        for key, text in batch:\n            if not alive(state):\n                return False\n            state["store"][key] = text\n            state["writes"] += 1\n',
                      '        for key, text in batch:\n            if not alive(state):\n                return False\n            state["store"][key] = text\n            state["writes"] += 1\n        if not alive(state):\n            return False\n        state["place"] = start + len(batch)\n'), 'as shipped: the order of the rule')
add(S, SH, SH.replace('        if not alive(state):\n            return False\n        state["place"] = start + len(batch)\n', '        state["place"] = start + len(batch)\n'), 'as shipped: the save of the place is no action')
add(S, SH, SH.replace('    return True\n\n\ndef by_the_rule', '    return False\n\n\ndef by_the_rule'), 'as shipped: a run that is done says that it was killed')
add(S, SH, SH.replace('            if not alive(state):\n                return False\n            state["store"][key] = text', '            state["store"][key] = text'), 'as shipped: a write is no action')
BR = '''    while state["place"] < len(events):
        start = state["place"]
        batch = events[start:start + SIZE]
        for key, text in batch:
            if not alive(state):
                return False
            state["store"][key] = text
            state["writes"] += 1
        if not alive(state):
            return False
        state["place"] = start + len(batch)
    return True


def until_done'''
add(S, BR, BR.replace('state["place"] = start + len(batch)', 'state["place"] = start + SIZE'), 'the rule: the place moves by a whole batch, however short the last one is')
add(S, BR, BR.replace('batch = events[start:start + SIZE]', 'batch = events[start:start + SIZE + 1]'), 'the rule: a batch holds one event more')
add(S, BR, BR.replace('        for key, text in batch:\n            if not alive(state):\n                return False\n            state["store"][key] = text\n            state["writes"] += 1\n        if not alive(state):\n            return False\n        state["place"] = start + len(batch)\n',
                      '        if not alive(state):\n            return False\n        state["place"] = start + len(batch)\n        for key, text in batch:\n            if not alive(state):\n                return False\n            state["store"][key] = text\n            state["writes"] += 1\n'), 'the rule: the place is saved first, as it shipped')
add(S, BR, BR.replace('        if not alive(state):\n            return False\n        state["place"] = start + len(batch)\n', '        state["place"] = start + len(batch)\n'), 'the rule: the save of the place is no action')
add(S, BR, BR.replace('            state["store"][key] = text\n', '            state["store"][text] = key\n'), 'the rule: an event is stored under its text')
add(S, BR, BR.replace('            state["writes"] += 1\n', ''), 'the rule: the writes are not counted')
add(S, BR, BR.replace('        state["place"] = start + len(batch)\n    return True', '        state["place"] = start + len(batch)\n        return True\n    return True'), 'the rule: a run stops after its first batch and says that it is done')
# A break in place of the return in the middle of a batch changes nothing: the job is asked again whether it is alive
# before it saves its place, and a job without fuel stays without fuel.
UD = '''    state = {"place": 0, "store": {}, "writes": 0, "fuel": 0}
    for fuel in kills + [-1]:
        state["fuel"] = fuel
        if job(events, state):
            break
    return state
'''
add(S, UD, UD.replace('for fuel in kills + [-1]:', 'for fuel in kills:'), 'until done: no run is left alone')
add(S, UD, UD.replace('for fuel in kills + [-1]:', 'for fuel in kills + [0]:'), 'until done: the last run is killed at once')
add(S, UD, UD.replace('"place": 0,', '"place": 4,'), 'until done: a job begins after the first batch')
add(S, UD, UD.replace('        state["fuel"] = fuel\n', '        state["fuel"] = fuel\n        state["place"] = 0\n'), 'until done: every run begins at the start of the stream')
add(S, UD, UD.replace('        state["fuel"] = fuel\n', '        state["fuel"] = fuel\n        state["store"] = {}\n'), 'until done: every run begins with an empty store')
# Without the break, a job that is done is started again and finds nothing to do; and "+=" for "=" on the fuel is the
# same thing, since a run that was killed left no fuel. Neither changes what the runs leave behind.
LO = '''    missing = []
    for key, text in events:
        if key not in state["store"]:
            missing.append(key)
    return missing
'''
add(S, LO, LO.replace('if key not in state["store"]:', 'if key in state["store"]:'), 'lost: the events that are in the store')
add(S, LO, LO.replace('missing.append(key)', 'missing.append(text)'), 'lost: the texts, and not the ids')
add(S, '    shipped = until_done(as_shipped, EVENTS, [KILLED_AFTER])\n', '    shipped = until_done(as_shipped, EVENTS, [])\n', 'output: what shipped is never killed')
add(S, '    ruled = until_done(by_the_rule, EVENTS, [KILLED_AFTER])\n', '    ruled = until_done(as_shipped, EVENTS, [KILLED_AFTER])\n', 'output: the rule is what shipped')
add(S, '''f"{ruled['writes']} writes, so {ruled['writes'] - len(EVENTS)} events were written "''', '''f"{ruled['writes']} writes, so {ruled['writes']} events were written "''', 'output: every write is called a second one')
add(S, '''    print(f"  the place says {shipped['place']}: nothing is left to do, and nothing failed")''', '''    print(f"  the place says {shipped['writes']}: nothing is left to do, and nothing failed")''', 'output: the writes are printed for the place')
add(S, '        if lost(EVENTS, until_done(as_shipped, EVENTS, [moment])):\n', '        if lost(EVENTS, until_done(as_shipped, EVENTS, [KILLED_AFTER])):\n', 'output: every moment is the same moment')
add(S, '        if lost(EVENTS, until_done(as_shipped, EVENTS, [moment])):\n', '        if lost(EVENTS, until_done(by_the_rule, EVENTS, [moment])):\n', 'output: the moments of the rule are counted for what shipped')
add(S, '    assert ruled["writes"] == 18, "two events were written twice"\n', '    assert ruled["writes"] == 16, "two events were written twice"\n', 'assert: another number of writes')
add(S, '    assert losing == 16, "as shipped only a kill between two batches loses nothing"\n', '    assert losing == 19, "as shipped only a kill between two batches loses nothing"\n', 'assert: another number of moments')

for F in ('starter.py', 'practice_answer.py'):
    add(F, 'SIZE = 4 ', 'SIZE = 5 ', f'{F}: batches of five')
    add(F, 'for number in range(1, 17):', 'for number in range(1, 16):', f'{F}: fifteen events')
    add(F, '    if len(sink) != 4:\n', '    if len(sink) != 8:\n', f'{F}: the first check wants the second copies')
    add(F, '    if len(sink) != 2:\n', '    if len(sink) != 1:\n', f'{F}: the second check wants one event')
    add(F, '    if sink != [("e1", "first text")]:\n', '    if sink != [("e1", "third text")]:\n', f'{F}: the third check wants the last text')
    add(F, '    if sink != EVENTS[0:6]:\n', '    if sink != EVENTS[0:4]:\n', f'{F}: the last check wants the new half thrown away')
    add(F, '    write(sink, EVENTS[SIZE:SIZE + 2])     # two events of the next batch, and the job is killed\n    handed += 2\n', '', f'{F}: the output has no kill')
    add(F, '        handed += len(batch)\n        place += SIZE\n', '        handed += len(batch)\n        place += SIZE + 1\n', f'{F}: the second run skips an event after every batch')

A = 'practice_answer.py'
AN = '''    known = set()
    for key, text in sink:
        known.add(key)
    for key, text in batch:
        if key not in known:
            sink.append((key, text))
            known.add(key)
# --- answer ends ---
'''
add(A, AN, AN.replace('    for key, text in sink:\n        known.add(key)\n', '    for key, text in sink:\n        known.add(text)\n'), 'answer: what is in the sink is known by its text')
add(A, AN, AN.replace('        if key not in known:\n            sink.append((key, text))\n            known.add(key)\n', '        if text not in known:\n            sink.append((key, text))\n            known.add(text)\n'), 'answer: a new event is known by its text')
add(A, AN, AN.replace('            sink.append((key, text))\n            known.add(key)\n', '            sink.append((key, text))\n'), 'answer: an id that comes twice in a batch is appended twice')
add(A, AN, AN.replace('    for key, text in sink:\n        known.add(key)\n', ''), 'answer: what is already in the sink is not looked at')
add(A, AN, AN.replace('sink.append((key, text))', 'sink.insert(0, (key, text))'), 'answer: a new event is put at the front')
add(A, AN, AN.replace('        if key not in known:\n', '        if key in known:\n            return\n        if key not in known:\n'), 'answer: a batch ends at its first known event')
add(A, AN, AN.replace('sink.append((key, text))', 'sink.append((text, key))'), 'answer: an event is appended back to front')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '        sink.append((key, text))\n\n\nif __name__', '        sink.append((text, key))\n\n\nif __name__', 'starter: as shipped an event is appended back to front')
add(ST, 'f"got {len(sink)} events")\n        sys.exit(1)\n    sink = []\n    write(sink, [("e1", "login fails")', 'f"got {len(sink)} events")\n        sys.exit(0)\n    sink = []\n    write(sink, [("e1", "login fails")', 'starter: a failed check exits with 0')
add(ST, '    write(sink, EVENTS[0:4])\n    write(sink, EVENTS[0:4])\n    if len(sink) != 4:\n', '    write(sink, EVENTS[0:4])\n    if len(sink) != 4:\n', 'starter: the first check writes its batch once')
add(ST, '    write(sink, [("e1", "login fails"), ("e2", "login fails")])\n', '    write(sink, [("e1", "login fails"), ("e2", "other text")])\n', 'starter: the second check has two different texts')
add(ST, '    write(sink, [("e1", "first text"), ("e1", "second text")])\n    write(sink, [("e1", "third text")])\n', '    write(sink, [("e1", "first text")])\n    write(sink, [("e1", "first text")])\n', 'starter: the third check repeats the same text')
add(ST, '    write(sink, [("e1", "first text"), ("e1", "second text")])\n', '    write(sink, [("e1", "first text")])\n', 'starter: the third check has no id twice in one batch')
add(ST, '    write(sink, EVENTS[2:6])\n', '    write(sink, EVENTS[4:6])\n', 'starter: the last check has a batch that is all new')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
