"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/join-each-example-with-the-value-it-had-then/python/src/as_of')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '    "acme": [("2026-01-05", "standard"), ("2026-03-12", "priority")],\n', '    "acme": [("2026-01-05", "standard")],\n', 'data: acme is never raised')
add(S, '    "cedar": [("2026-01-20", "standard"), ("2026-02-18", "priority")],\n', '    "cedar": [("2026-01-20", "standard"), ("2026-02-12", "priority")],\n', 'data: cedar is raised before its ticket')
add(S, '    "delta": [("2026-02-02", "standard")],\n', '    "delta": [("2026-01-02", "standard")],\n', 'data: the record of delta begins before its first ticket')
add(S, '    "elm": [("2026-02-10", "standard"), ("2026-03-30", "priority")],\n', '    "elm": [("2026-02-10", "standard"), ("2026-03-29", "priority")],\n', 'data: elm is raised the day before its ticket')
add(S, '    "birch": [("2026-01-09", "standard")],\n', '    "birch": [("2026-01-09", "priority")],\n', 'data: birch is priority from the start')
add(S, '    ("t05", "acme", "2026-03-09", True),\n', '    ("t05", "acme", "2026-03-09", False),\n', 'data: a ticket of acme did not escalate')
add(S, '    ("t06", "cedar", "2026-03-15", False),\n', '    ("t06", "cedar", "2026-02-15", False),\n', 'data: a ticket of cedar is a month earlier')
add(S, '    ("t10", "birch", "2026-04-11", True),\n', '', 'data: ten tickets')
add(S, '    ("t02", "acme", "2026-02-03", False),\n', '    ("t02", "elm", "2026-02-03", False),\n', 'data: a ticket belongs to another customer')

add(S, '    return history[-1][1]\n', '    return history[0][1]\n', 'latest: the first change and not the last')
add(S, '    return history[-1][1]\n', '    return history[-1][0]\n', 'latest: the day of the last change and not its tier')
add(S, '    return history[-1][1]\n', '    return history[-2][1]\n', 'latest: the change before the last')

AS = '''    tier = None
    for changed, value in history:
        if changed >= day:
            break
        tier = value
    return tier
'''
add(S, AS, AS.replace('        if changed >= day:', '        if changed > day:'), 'as_of: a change counts on its own day')
add(S, AS, AS.replace('        if changed >= day:\n            break\n', ''), 'as_of: every change counts, whenever it was')
add(S, AS, AS.replace('        if changed >= day:', '        if changed < day:'), 'as_of: the search ends at the first change before the day')
add(S, AS, AS.replace('    tier = None\n', '    tier = "standard"\n'), 'as_of: before the first record the tier is taken to be standard')
add(S, AS, AS.replace('        tier = value\n', '        tier = changed\n'), 'as_of: the day of the change and not its tier')
add(S, AS, AS.replace('    return tier\n', '    return value\n'), 'as_of: the change at which the search ended, which is the next one')
add(S, AS, AS.replace('            break\n        tier = value\n', '            break\n        if tier is None:\n            tier = value\n'), 'as_of: the first change on or before the day and not the last')

add(S, '        rows.append((ticket, latest(HISTORY[customer]), escalated))\n', '        rows.append((ticket, as_of(HISTORY[customer], day), escalated))\n', 'as shipped: the tier of the day')
add(S, '        rows.append((ticket, latest(HISTORY[customer]), escalated))\n', '        rows.append((ticket, latest(HISTORY[customer]), not escalated))\n', 'as shipped: escalated and not escalated are changed over')
add(S, '        rows.append((ticket, latest(HISTORY[customer]), escalated))\n', '        rows.append((customer, latest(HISTORY[customer]), escalated))\n', 'as shipped: the customer in place of the ticket')
add(S, '        rows.append((ticket, as_of(HISTORY[customer], day), escalated))\n', '        rows.append((ticket, latest(HISTORY[customer]), escalated))\n', 'the rule: the tier of today')
add(S, '        rows.append((ticket, as_of(HISTORY[customer], day), escalated))\n', '        rows.append((ticket, as_of(HISTORY[customer], "2026-03-01"), escalated))\n', 'the rule: the tier of one fixed day for every ticket')
add(S, '        rows.append((ticket, as_of(HISTORY[customer], day), escalated))\n', '        rows.append((ticket, as_of(HISTORY[customer], day), True))\n', 'the rule: every ticket is taken to have escalated')

CO = '''    counts = {}
    for ticket, tier, escalated in rows:
        if tier not in counts:
            counts[tier] = [0, 0]
        if escalated:
            counts[tier][0] += 1
        counts[tier][1] += 1
    return counts
'''
add(S, CO, CO.replace('            counts[tier] = [0, 0]\n', '            counts[tier] = [0, 1]\n'), 'counted: a tier begins with one ticket')
add(S, CO, CO.replace('        if escalated:\n', '        if not escalated:\n'), 'counted: the tickets that did not escalate are counted as escalated')
add(S, CO, CO.replace('            counts[tier][0] += 1\n        counts[tier][1] += 1\n', '            counts[tier][0] += 1\n            counts[tier][1] += 1\n'), 'counted: only the tickets that escalated are counted at all')
add(S, CO, CO.replace('            counts[tier][0] += 1\n', '            counts[tier][0] += 2\n'), 'counted: an escalation counts twice')
add(S, CO, CO.replace('        if tier not in counts:\n            counts[tier] = [0, 0]\n', '        counts[tier] = [0, 0]\n'), 'counted: the count of a tier begins again with every ticket')
add(S, CO, CO.replace('        counts[tier][1] += 1\n    return counts\n', '        counts[tier][1] += 1\n    return {}\n'), 'counted: nothing is returned')

add(S, '    for tier in ["standard", "priority"]:\n', '    for tier in ["priority", "standard"]:\n', 'report: priority is printed first')
add(S, '        escalated, total = counts.get(tier, [0, 0])\n', '        escalated, total = counts.get(tier, [0, 1])\n', 'report: a tier with no ticket is printed as one ticket')
add(S, '        print(f"  {tier}: {escalated} of {total} tickets escalated")\n', '        print(f"  {tier}: {total} of {escalated} tickets escalated")\n', 'report: the two numbers are changed over')

add(S, '    shipped = as_shipped(TICKETS)\n', '    shipped = by_the_rule(TICKETS)\n', 'output: what shipped is given the rule')
add(S, '    ruled = by_the_rule(TICKETS)\n', '    ruled = as_shipped(TICKETS)\n', 'output: the rule is given what shipped')
add(S, '        if two[1] is None:\n            unknown.append(two[0])\n', '        if two[1] is not None:\n            unknown.append(two[0])\n', 'output: the tickets with a tier are listed as not known')
add(S, '        if one[1] != two[1]:\n            other.append(one[0])\n', '        if one[1] == two[1]:\n            other.append(one[0])\n', 'output: the tickets with the same tier are listed as other')
add(S, '    for one, two in zip(shipped, ruled):\n', '    for one, two in zip(shipped, ruled[1:]):\n', 'output: every ticket is compared with the next one')
add(S, 'print(f"  {len(other)} of {len(TICKETS)} tickets had another tier then: {\', \'.join(other)}")', 'print(f"  {len(other)} of {len(HISTORY)} tickets had another tier then: {\', \'.join(other)}")', 'output: the customers are counted as tickets')
add(S, 'print(f"{len(TICKETS)} tickets, and the tier of {len(HISTORY)} customers over time")', 'print(f"{len(HISTORY)} tickets, and the tier of {len(TICKETS)} customers over time")', 'output: the first line has its numbers changed over')
add(S, '    print("as shipped, every ticket gets the tier that its customer has today")', '    print("as shipped, every ticket gets the tier that its customer has now")', 'output: another heading')
add(S, '    print("OK")\n', '    print("ok")\n', 'output: another last line')
add(S, 'assert as_of(HISTORY["delta"], "2026-01-28") is None, "before the first record, not known"', 'assert as_of(HISTORY["delta"], "2026-01-28") is not None, "before the first record, not known"', 'a check is turned round')

A2 = 'practice_answer.py'
AN = '''    tier = None
    for began, value, written in history:
        if began >= day:
            break
        if written >= day:
            continue
        tier = value
    return tier
'''
add(A2, AN, AN.replace('        if began >= day:\n            break\n        if written', '        if began > day:\n            break\n        if written'), 'answer: a change counts on the day it comes into force')
add(A2, AN, AN.replace('        if began >= day:\n            break\n        if written', '        if written'), 'answer: only the day a change was written down counts')
add(A2, AN, AN.replace('        if written >= day:\n            continue\n', ''), 'answer: the day a change was written down does not count')
add(A2, AN, AN.replace('            continue\n', '            break\n'), 'answer: the search ends at a change that was written down later')
add(A2, AN, AN.replace('        if written >= day:\n', '        if written > day:\n'), 'answer: a change counts on the day it was written down')
add(A2, AN, AN.replace('        tier = value\n    return tier\n', '        tier = written\n    return tier\n'), 'answer: the day a change was written down and not its tier')
add(A2, AN, AN.replace('    tier = None\n    for began, value, written in history:\n        if began >= day:\n            break\n        if written', '    tier = "standard"\n    for began, value, written in history:\n        if began >= day:\n            break\n        if written'), 'answer: with nothing on record the tier is taken to be standard')
IF = '''    tier = None
    for began, value, written in history:
        if began >= day:
            break
        tier = value
    return tier
'''
add(A2, IF, IF.replace('        if began >= day:', '        if began > day:'), 'answer file: in force on the day of the change')
add(A2, IF, IF.replace('        tier = value\n', '        tier = began\n'), 'answer file: in force gives a day')
add(A2, '             ("2026-03-12", "priority", "2026-03-20")],\n', '             ("2026-03-12", "priority", "2026-03-12")],\n', 'answer file: the raise of acme is written down on its day')
add(A2, '              ("2026-02-18", "priority", "2026-02-10")],\n', '              ("2026-02-18", "priority", "2026-02-25")],\n', 'answer file: the raise of cedar is written down late')
add(A2, '            ("2026-03-01", "trial", "2026-04-10"),\n', '            ("2026-03-01", "trial", "2026-03-01"),\n', 'answer file: the trial of elm is written down on its day')
add(A2, '    ("t08", "elm", "2026-03-28"),\n', '    ("t08", "elm", "2026-02-28"),\n', 'answer file: a ticket of elm is a month earlier')
add(A2, '        if on_record(HISTORY[customer], day) != in_force(HISTORY[customer], day):\n', '        if on_record(HISTORY[customer], day) == in_force(HISTORY[customer], day):\n', 'answer file: the tickets with the same tier are listed')
add(A2, 'print(f"{len(other)} of {len(TICKETS)} tickets get another tier', 'print(f"{len(other)} of {len(HISTORY)} tickets get another tier', 'answer file: the customers are counted as tickets')
add(A2, '''{on_record(HISTORY['acme'], '2026-03-15')} on "''', '''{in_force(HISTORY['acme'], '2026-03-15')} on "''', 'answer file: what was in force is printed as what was on record')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '    return in_force(history, day)\n', '    return None\n', 'starter: as shipped nothing is on record')
add(ST, '    said = on_record(HISTORY["cedar"], "2026-02-14")\n    if said != "standard":\n', '    said = on_record(HISTORY["cedar"], "2026-02-14")\n    if said == "trial":\n', 'starter: the second check lets a change that is planned ahead pass')
add(ST, '    said = on_record(HISTORY["elm"], "2026-04-05")\n    if said != "priority":\n', '    said = on_record(HISTORY["elm"], "2026-04-05")\n    if said == "trial":\n', 'starter: the third check lets a search that ends too early pass')
add(ST, '    said = on_record(HISTORY["elm"], "2026-04-12")\n    if said != "priority":\n', '    said = on_record(HISTORY["elm"], "2026-04-12")\n    if said == "standard":\n', 'starter: the fourth check lets the change that was written down last pass')
add(ST, '    said = on_record(HISTORY["acme"], "2026-03-20")\n    if said != "standard":\n', '    said = on_record(HISTORY["acme"], "2026-03-20")\n    if said == "trial":\n', 'starter: the fifth check lets a change that is written down on the day itself pass')
add(ST, '    said = on_record(HISTORY["acme"], "2026-03-20")\n', '    said = on_record(HISTORY["acme"], "2026-03-19")\n', 'starter: the fifth check asks for the day before the change was written down')
add(ST, '"the change was written down on 2026-03-20")\n        sys.exit(1)', '"the change was written down on 2026-03-20")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, 'NOT OK: on 2026-03-15 the record of acme still said standard', 'NOT OK: on 2026-03-15 the record of acme said standard', 'starter: another message')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
