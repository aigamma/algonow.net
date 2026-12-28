"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/send-a-request-to-the-less-busy-of-two-replicas/python/src/two_choices')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, 'REPORT = {"r1": 2, "r2": 0, "r3": 3, "r4": 1}\nBURST = 8', 'REPORT = {"r1": 2, "r2": 1, "r3": 3, "r4": 0}\nBURST = 8', 'data: r4 is the least busy of the report')
add(S, 'REPORT = {"r1": 2, "r2": 0, "r3": 3, "r4": 1}\nBURST = 8', 'REPORT = {"r1": 2, "r2": 0, "r3": 2, "r4": 1}\nBURST = 8', 'data: two replicas with as many requests')
add(S, 'BURST = 8        # the requests', 'BURST = 9        # the requests', 'data: a burst of nine')
add(S, 'SEED = 7\n', 'SEED = 8\n', 'data: another seed')

# ---- the functions
add(S, '    return min(report, key=report.get)\n', '    return max(report, key=report.get)\n', 'least of all: the busiest replica')
add(S, '    return min(report, key=report.get)\n', '    return min(report)\n', 'least of all: the first name, whatever the report says')
add(S, '    return min(report, key=report.get)\n', '    return min(reversed(list(report)), key=report.get)\n', 'least of all: the last one wins a tie')

TW = '''    first = names[int(rng.random() * len(names))]
    others = []
    for name in names:
        if name != first:
            others.append(name)
    if not others:
        return first, first
    second = others[int(rng.random() * len(others))]
    return first, second
'''
add(S, TW, TW.replace('    if not others:\n        return first, first\n', ''), 'two at random: a replica that is alone stops the file')
add(S, TW, TW.replace('    if not others:\n        return first, first\n', '    if not others:\n        rng.random()\n        return first, first\n'), 'two at random: two numbers are drawn for a replica that is alone')
add(S, TW, TW.replace('    if not others:\n', '    if len(others) < 2:\n'), 'two at random: with two replicas the first is picked twice')
add(S, TW, TW.replace('    first = names[int(rng.random() * len(names))]\n', '    first = names[0]\n'), 'two at random: the first is always the first replica')
add(S, TW, TW.replace('    first = names[int(rng.random() * len(names))]\n', '    first = names[int(rng.random() * (len(names) - 1))]\n'), 'two at random: the last replica is never drawn first')
add(S, TW, TW.replace('        if name != first:\n            others.append(name)\n', '        others.append(name)\n'), 'two at random: the second may be the first again')
add(S, TW, TW.replace('    second = others[int(rng.random() * len(others))]\n', '    second = others[0]\n'), 'two at random: the second is always the first of the others')
add(S, TW, TW.replace('    second = others[int(rng.random() * len(others))]\n', '    second = others[len(others) - 1 - int(rng.random() * len(others))]\n'), 'two at random: the others are counted from the last')
add(S, TW, TW.replace('    second = others[int(rng.random() * len(others))]\n    return first, second\n', '    second = others[int(rng.random() * len(others))]\n    return second, first\n'), 'two at random: the two change places')
add(S, TW, TW.replace('    second = others[int(rng.random() * len(others))]\n', '    rng.random()\n    second = others[int(rng.random() * len(others))]\n'), 'two at random: three numbers are drawn for a pair')
add(S, TW, TW.replace('    for name in names:\n', '    for name in sorted(names, reverse=True):\n'), 'two at random: the others in the reverse order of their names')

LB = '''    if report[second] < report[first]:
        return second
    return first
'''
add(S, LB, LB.replace('    if report[second] < report[first]:\n', '    if report[second] <= report[first]:\n'), 'less busy: the second wins a tie')
add(S, LB, LB.replace('    if report[second] < report[first]:\n', '    if report[second] > report[first]:\n'), 'less busy: the busier of the two')
add(S, LB, LB.replace('        return second\n    return first\n', '        return second\n    return second\n'), 'less busy: always the second')
add(S, LB, LB.replace('        return second\n    return first\n', '        return first\n    return first\n'), 'less busy: always the first')
add(S, LB, LB.replace('    if report[second] < report[first]:\n', '    if second < first:\n'), 'less busy: the names are compared and not the report')

AS = '''    sends = []
    for count in range(burst):
        sends.append(least_of_all(report))
    return sends
'''
add(S, AS, AS.replace('    for count in range(burst):\n', '    for count in range(burst - 1):\n'), 'as shipped: one request of the burst is lost')
add(S, AS, AS.replace('        sends.append(least_of_all(report))\n', '        sends.append(least_of_all(loads(report, sends)))\n'), 'as shipped: the balancer counts its own sends')
add(S, AS, AS.replace('        sends.append(least_of_all(report))\n', '        sends.append(sorted(report)[count % len(report)])\n'), 'as shipped: the replicas in turn')

BR = '''    names = sorted(report)
    drawn = []
    sends = []
    for count in range(burst):
        first, second = two_at_random(names, rng)
        drawn.append((first, second))
        sends.append(less_busy(report, first, second))
    return drawn, sends
'''
add(S, BR, BR.replace('    names = sorted(report)\n', '    names = sorted(report, reverse=True)\n'), 'by the rule: the names from the last to the first')
add(S, BR, BR.replace('    names = sorted(report)\n', '    names = sorted(report)[:3]\n'), 'by the rule: the last replica is never drawn')
add(S, BR, BR.replace('    for count in range(burst):\n', '    for count in range(burst + 1):\n'), 'by the rule: one request more than the burst')
add(S, BR, BR.replace('        drawn.append((first, second))\n', '        drawn.append((second, first))\n'), 'by the rule: the pair is told the other way round')
add(S, BR, BR.replace('        sends.append(less_busy(report, first, second))\n', '        sends.append(first)\n'), 'by the rule: a request goes to the first of its pair')
add(S, BR, BR.replace('        sends.append(less_busy(report, first, second))\n', '        sends.append(less_busy(report, second, first))\n'), 'by the rule: the second of a pair wins a tie')
add(S, BR, BR.replace('        sends.append(less_busy(report, first, second))\n', '        sends.append(least_of_all(report))\n'), 'by the rule: the least busy of all after all')
add(S, BR, BR.replace('        sends.append(less_busy(report, first, second))\n', '        sends.append(less_busy(loads(report, sends), first, second))\n'), 'by the rule: the sends are counted on top of the report')
add(S, BR, BR.replace('    return drawn, sends\n', '    return sends, drawn\n'), 'by the rule: the sends before the pairs')
add(S, BR, BR.replace('        first, second = two_at_random(names, rng)\n', '        first, second = names[0], names[1]\n'), 'by the rule: always the first two replicas')

LO = '''    held = dict(report)
    for name in sends:
        held[name] += 1
    return held
'''
add(S, LO, LO.replace('    held = dict(report)\n', '    held = report\n'), 'loads: the report itself is changed')
add(S, LO, LO.replace('        held[name] += 1\n', '        held[name] = 1\n'), 'loads: a replica that got a request holds one')
add(S, LO, LO.replace('        held[name] += 1\n', '        held[name] += 2\n'), 'loads: a request counts twice')
add(S, LO, LO.replace('    for name in sends:\n', '    for name in sends[1:]:\n'), 'loads: the first send is not counted')
add(S, LO, LO.replace('    held = dict(report)\n', '    held = {}\n    for name in report:\n        held[name] = 0\n'), 'loads: the report is not counted')

TD = '''    parts = []
    for name in sorted(held):
        parts.append(f"{name} {held[name]}")
    return ", ".join(parts)
'''
add(S, TD, TD.replace('    for name in sorted(held):\n', '    for name in held:\n'), 'told: the replicas in the order of the dictionary')
add(S, TD, TD.replace('        parts.append(f"{name} {held[name]}")\n', '        parts.append(f"{name}: {held[name]}")\n'), 'told: a colon after a name')
add(S, TD, TD.replace('    return ", ".join(parts)\n', '    return "; ".join(parts)\n'), 'told: a semicolon between two replicas')

# ---- what the file prints
add(S, '    print(f"then {BURST} requests come in before the next report")\n    print()\n', '    print(f"then {BURST} requests come in before the next report")\n', 'output: no empty line')
add(S, '    print(f"  all {len(shipped)} go to {shipped[0]}")\n', '    print(f"  all {BURST - 1} go to {shipped[0]}")\n', 'output: seven are said to go')
add(S, '    held = loads(REPORT, shipped)\n', '    held = loads(REPORT, shipped[:4])\n', 'output: half of the burst is counted as shipped')
add(S, '    print(f"  after the burst: {told(held)}; the busiest holds {max(held.values())}")\n', '    print(f"  after the burst: {told(held)}; the busiest holds {min(held.values())}")\n', 'output: the least busy is told as the busiest as shipped')
add(S, '    print(f"  after the burst: {told(held)}; the busiest holds {max(held.values())}")\n', '    print(f"  after the burst: {told(REPORT)}; the busiest holds {max(held.values())}")\n', 'output: the report is printed as the loads after the burst')
add(S, '    drawn, sends = by_the_rule(REPORT, BURST, random.Random(SEED))\n    print("with the rule', '    drawn, sends = by_the_rule(REPORT, BURST, random.Random(SEED + 1))\n    print("with the rule', 'output: the rule is run with another seed')
add(S, '        print(f"  request {place + 1}: {first} or {second}, to {sends[place]}")\n', '        print(f"  request {place}: {first} or {second}, to {sends[place]}")\n', 'output: the requests are counted from nothing')
add(S, '        print(f"  request {place + 1}: {first} or {second}, to {sends[place]}")\n', '        print(f"  request {place + 1}: {second} or {first}, to {sends[place]}")\n', 'output: the pair is printed the other way round')
add(S, '        print(f"  request {place + 1}: {first} or {second}, to {sends[place]}")\n', '        print(f"  request {place + 1}: {first} or {second}, to {first}")\n', 'output: the first of the pair is printed as the target')
add(S, '    spread = loads(REPORT, sends)\n', '    spread = loads(REPORT, shipped)\n', 'output: the loads as shipped are printed for the rule')
add(S, '    print(f"  after the burst: {told(spread)}; the busiest holds {max(spread.values())}")\n', '    print(f"  after the burst: {told(spread)}; the busiest holds {max(held.values())}")\n', 'output: the busiest as shipped is told for the rule')
add(S, '    for place in range(BURST):\n        first, second = drawn[place]\n        print(f"  request', '    for place in range(BURST - 1):\n        first, second = drawn[place]\n        print(f"  request', 'output: the last request is not printed')

# ---- the practice answer
A = 'practice_answer.py'
PA = '''    if report[second] + sent[second] < report[first] + sent[first]:
        return second
    return first
'''
add(A, PA, PA.replace('    if report[second] + sent[second] < report[first] + sent[first]:\n', '    if report[second] < report[first]:\n'), 'answer: what was sent is not counted')
add(A, PA, PA.replace('    if report[second] + sent[second] < report[first] + sent[first]:\n', '    if sent[second] < sent[first]:\n'), 'answer: the report is not counted')
add(A, PA, PA.replace('    if report[second] + sent[second] < report[first] + sent[first]:\n', '    if report[second] + sent[second] <= report[first] + sent[first]:\n'), 'answer: the second wins a tie')
add(A, PA, PA.replace('    if report[second] + sent[second] < report[first] + sent[first]:\n', '    if report[second] + sent[first] < report[first] + sent[second]:\n'), 'answer: what was sent to one is counted for the other')
add(A, PA, PA.replace('    if report[second] + sent[second] < report[first] + sent[first]:\n', '    if report[second] + sent[second] < report[first]:\n'), 'answer: what was sent to the first is not counted')
add(A, PA, PA.replace('    if report[second] + sent[second] < report[first] + sent[first]:\n', '    if report[second] + 2 * sent[second] < report[first] + 2 * sent[first]:\n'), 'answer: a send counts twice')
add(A, PA, PA.replace('        return second\n    return first\n', '        sent[second] += 1\n        return second\n    sent[first] += 1\n    return first\n'), 'answer: the comparison counts the send itself')
BP = '''        target = less_busy(report, sent, first, second)
        sent[target] += 1
'''
add(A, BP, BP.replace('        sent[target] += 1\n', ''), 'answer file: the balancer does not count its sends')
add(A, BP, BP.replace('        sent[target] += 1\n', '        sent[first] += 1\n'), 'answer file: the first of the pair is counted as sent to')
add(A, BP, BP.replace('        sent[target] += 1\n', '        sent[target] += 1\n        report[target] += 1\n'), 'answer file: the report is changed with every send')
add(A, BP, BP.replace('        target = less_busy(report, sent, first, second)\n', '        target = less_busy(report, sent, second, first)\n'), 'answer file: the second of a pair wins a tie')
add(A, '    sent = {}\n    for name in names:\n        sent[name] = 0\n', '    sent = dict(report)\n', 'answer file: the count of the sends starts at the report')
add(A, '        print(f"request {place + 1}: {first} or {second}, to {sends[place]}")\n', '        print(f"request {place + 1}: {first} or {second} -> {sends[place]}")\n', 'answer file: an arrow in a line')
add(A, '    print(f"after the burst: {told(held)}; the busiest holds {max(held.values())}")\n', '    print(f"after the burst: {told(held)}")\n', 'answer file: the busiest is not told')
add(A, '    drawn, sends = by_the_rule(REPORT, BURST, random.Random(SEED))\n    for place', '    drawn, sends = by_the_rule(REPORT, BURST, random.Random(SEED + 1))\n    for place', 'answer file: another seed')
add(A, '    if less_busy({"r1": 1, "r2": 0}, {"r1": 0, "r2": 2}, "r1", "r2") != "r1":\n', '    if less_busy({"r1": 1, "r2": 0}, {"r1": 0, "r2": 2}, "r1", "r2") == "r1":\n', 'answer file: the first check is the wrong way round')

# ---- the practice file as shipped
ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '    if report[second] < report[first]:\n        return second\n    return first\n', '    if report[second] <= report[first]:\n        return second\n    return first\n', 'starter: as shipped the second wins a tie')
add(ST, '    if report != {"r1": 1, "r2": 0} or sent != {"r1": 0, "r2": 2}:\n', '    if report != {"r1": 1, "r2": 0} and sent != {"r1": 0, "r2": 2}:\n', 'starter: the second check lets one of the two be changed')
add(ST, '    if less_busy({"r1": 3, "r2": 0}, {"r1": 0, "r2": 1}, "r1", "r2") != "r2":\n', '    if less_busy({"r1": 3, "r2": 0}, {"r1": 0, "r2": 1}, "r1", "r2") is None:\n', 'starter: the third check lets the report be left out')
add(ST, '    if less_busy({"r1": 1, "r2": 0}, {"r1": 0, "r2": 1}, "r2", "r1") != "r2":\n', '    if less_busy({"r1": 1, "r2": 0}, {"r1": 0, "r2": 1}, "r2", "r1") is None:\n', 'starter: the fourth check lets the second win a tie')
add(ST, '"with them r2 holds 2, more than the 1 of r1")\n        sys.exit(1)', '"with them r2 holds 2, more than the 1 of r1")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, 'NOT OK: the report gives r2 no request, and this balancer has sent it 2 since; "', 'NOT OK: the report gives r2 nothing, and this balancer has sent it 2 since; "', 'starter: another message')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
