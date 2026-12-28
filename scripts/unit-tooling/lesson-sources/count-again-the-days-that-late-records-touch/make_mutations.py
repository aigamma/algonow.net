"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/count-again-the-days-that-late-records-touch/python/src/late_records')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '("t3", 1, 2, "mobile"), ("t4", 1, 4, "mobile"),', '("t3", 1, 2, "mobile"), ("t4", 1, 1, "mobile"),', 'data: a ticket that is on time')
add(S, '("t10", 3, 5, "mobile"),', '("t10", 3, 5, "web"),', 'data: a late ticket from the web')
add(S, '    ("t5", 2, 2, "web"), ("t6", 2, 2, "web"), ("t7", 2, 3, "mobile"),', '    ("t5", 2, 2, "web"), ("t6", 3, 3, "web"), ("t7", 2, 3, "mobile"),', 'data: a ticket of another day')
add(S, 'NIGHTS = [1, 2, 3, 4, 5]', 'NIGHTS = [1, 2, 3, 4]', 'data: one night fewer')
AR = '''    store = []
    for ticket in tickets:
        if ticket[2] <= night:
            store.append(ticket)
    return store
'''
add(S, AR, AR.replace('if ticket[2] <= night:', 'if ticket[2] < night:'), 'the store: the arrivals of the night itself are missing')
add(S, AR, AR.replace('if ticket[2] <= night:', 'if ticket[1] <= night:'), 'the store: a ticket is there from the day it was written')
add(S, AR, AR.replace('    return store\n', '    return tickets\n'), 'the store: every ticket is there from the start')
CO = '''    total = 0
    for name, written, arrived, source in store:
        if written == day:
            total += 1
    return total
'''
add(S, CO, CO.replace('if written == day:', 'if arrived == day:'), 'count: by the day of arrival')
add(S, CO, CO.replace('if written == day:', 'if written <= day:'), 'count: every earlier day is counted in')
add(S, CO, CO.replace('            total += 1\n', '            total = 1\n'), 'count: never more than one')
SH = '''    totals[night] = count(store, night)
    return [night]


def night_by_adding'''
add(S, SH, SH.replace('totals[night] = count(store, night)', 'totals[night] = count(store, night - 1)'), 'as shipped: the day before is counted under the name of this one')
add(S, SH, SH.replace('    return [night]\n', '    return []\n'), 'as shipped: the night says that it counted nothing')
add(S, SH, SH.replace('totals[night] = count(store, night)', 'totals[night] = totals.get(night, 0) + count(store, night)'), 'as shipped: a second run adds')
AD = '''    days = set()
    for name, written, arrived, source in store:
        if last < arrived <= night:
            totals[written] = totals.get(written, 0) + 1
            days.add(written)
    return sorted(days)
'''
add(S, AD, AD.replace('if last < arrived <= night:', 'if last <= arrived <= night:'), 'adding: the arrivals of the last run are added again')
add(S, AD, AD.replace('if last < arrived <= night:', 'if arrived == night:'), 'adding: a night that was skipped is never made up for')
add(S, AD, AD.replace('if last < arrived <= night:', 'if last < arrived:'), 'adding: arrivals after the night of the run are added too')
add(S, AD, AD.replace('totals.get(written, 0) + 1', 'totals.get(written, 1) + 1'), 'adding: a new day begins at two')
add(S, AD, AD.replace('totals[written] = totals.get(written, 0) + 1', 'totals[arrived] = totals.get(arrived, 0) + 1'), 'adding: a ticket is added to the day it arrived')
add(S, AD, AD.replace('            days.add(written)\n', '            days.add(arrived)\n'), 'adding: the night names the day of arrival')
add(S, AD, AD.replace('    return sorted(days)\n', '    return list(days)[::-1]\n'), 'adding: the days come in another order')
RU = '''    touched = set()
    for name, written, arrived, source in store:
        if last < arrived <= night:
            touched.add(written)
    for day in sorted(touched):
        totals[day] = count(store, day)
    return sorted(touched)
'''
add(S, RU, RU.replace('if last < arrived <= night:', 'if last <= arrived <= night:'), 'the rule: the days of the last run are counted again as well')
add(S, RU, RU.replace('if last < arrived <= night:', 'if arrived == night:'), 'the rule: a night that was skipped is never made up for')
add(S, RU, RU.replace('if last < arrived <= night:', 'if last < arrived:'), 'the rule: arrivals after the night of the run touch their days too')
add(S, RU, RU.replace('if last < arrived <= night:', 'if last < arrived < night:'), 'the rule: the arrivals of the night itself are left out')
add(S, RU, RU.replace('            touched.add(written)\n', '            touched.add(arrived)\n'), 'the rule: the day of arrival is counted again')
add(S, RU, RU.replace('totals[day] = count(store, day)', 'totals[day] = totals.get(day, 0) + count(store, day)'), 'the rule: the new count is added to the old total')
add(S, RU, RU.replace('totals[day] = count(store, day)', 'totals[day] = totals.get(day, 0) + 1'), 'the rule: one is added for a day that is touched')
add(S, RU, RU.replace('    for day in sorted(touched):\n        totals[day] = count(store, day)\n    return sorted(touched)\n', '    for day in sorted(touched):\n        totals[day] = count(store, day)\n    return sorted(touched)[:1]\n'), 'the rule: the night names only the first day it counted')
add(S, RU, RU.replace('    return sorted(touched)\n', '    return list(touched)[::-1]\n'), 'the rule: the days come in another order')
RN = '''    totals = {}
    work = []
    last = 0
    for night in nights:
        work.append(job(totals, arrived_by(tickets, night), last, night))
        last = night
    return totals, work
'''
add(S, RN, RN.replace('        last = night\n', ''), 'run: the job never learns that it ran')
add(S, RN, RN.replace('    last = 0\n', '    last = 1\n'), 'run: the first run asks what arrived since night 1')
add(S, RN, RN.replace('arrived_by(tickets, night), last, night', 'tickets, last, night'), 'run: every night sees the tickets of the future')
add(S, RN, RN.replace('arrived_by(tickets, night), last, night', 'arrived_by(tickets, last), last, night'), 'run: every night sees the store of the run before')
add(S, RN, RN.replace('        last = night\n', '        last = night - 1\n'), 'run: the job remembers the night before the one it ran')
NA = '''    if len(words) == 1:
        return "day " + words[0]
    return "days " + ", ".join(words)
'''
add(S, NA, NA.replace('if len(words) == 1:', 'if len(words) <= 2:'), 'named: two days are called a day')
add(S, NA, NA.replace('", ".join(words)', '" ".join(words)'), 'named: no commas')
add(S, '    days = [1, 2, 3, 4]\n', '    days = [1, 2, 3]\n', 'output: a day is missing from the table')
add(S, '        if arrived > written:\n            late_sources.add(source)\n', '        if arrived >= written:\n            late_sources.add(source)\n', 'output: every ticket is taken for a late one')
add(S, '    night_by_adding(again_added, TICKETS, 3, 4)', '    night_by_adding(again_added, TICKETS, 4, 4)', 'output: the second run asks for nothing')
add(S, '    night_by_the_rule(again_ruled, TICKETS, 3, 4)\n', '    night_by_adding(again_ruled, TICKETS, 3, 4)\n', 'output: the second run of the rule adds')
add(S, '    skipped_ruled = run(TICKETS, [1, 2, 3, 5], night_by_the_rule)[0]\n', '    skipped_ruled = run(TICKETS, [1, 2, 3], night_by_the_rule)[0]\n', 'output: night 5 does not run either')
add(S, '        counts_ruled += len(touched)\n', '        counts_ruled += 1\n', 'output: the nights are counted, and not the counts of a day')

for F in ('starter.py', 'practice_answer.py'):
    add(F, 'BACK = 2 ', 'BACK = 3 ', f'{F}: three days back')
    RP = '''    totals = {}
    counts = 0
    last = 0
    for night in nights:
        counts += len(night_job(totals, arrived_by(tickets, night), last, night))
        last = night
    return totals, counts
'''
    add(F, RP, RP.replace('arrived_by(tickets, night), last, night', 'tickets, last, night'), f'{F}: every night sees the tickets of the future')
    add(F, RP, RP.replace('counts += len(', 'counts = len('), f'{F}: only the counts of the last night')
    add(F, '            store.append(ticket)\n    return store\n', '            store.append(ticket)\n    return store[:-1]\n', f'{F}: the store loses its newest ticket')
    add(F, '        if written == day:\n            total += 1\n', '        if written == day:\n            total += 2\n', f'{F}: every ticket counts twice')

A = 'practice_answer.py'
AN = '''    counted = []
    for day in range(max(1, night - BACK), night + 1):
        totals[day] = count(store, day)
        counted.append(day)
    return counted
# --- answer ends ---
'''
add(A, AN, AN.replace('range(max(1, night - BACK), night + 1)', 'range(night - BACK, night + 1)'), 'answer: days before the first are counted')
add(A, AN, AN.replace('range(max(1, night - BACK), night + 1)', 'range(max(1, night - BACK + 1), night + 1)'), 'answer: one day fewer')
add(A, AN, AN.replace('range(max(1, night - BACK), night + 1)', 'range(max(1, night - BACK), night)'), 'answer: the day that has just ended is left out')
add(A, AN, AN.replace('range(max(1, night - BACK), night + 1)', 'range(max(0, night - BACK), night + 1)'), 'answer: a day 0 is counted')
add(A, AN, AN.replace('totals[day] = count(store, day)', 'totals[day] = totals.get(day, 0) + count(store, day)'), 'answer: the new count is added to the old total')
add(A, AN, AN.replace('        counted.append(day)\n', '        counted.insert(0, day)\n'), 'answer: the days come in another order')
add(A, AN, AN.replace('    counted = []\n', '    totals.clear()\n    counted = []\n'), 'answer: the days further back are forgotten')
add(A, AN, AN.replace('totals[day] = count(store, day)', 'totals[day] = count(store, night)'), 'answer: every day gets the total of the last one')

ST = 'starter.py'
add(ST, '    totals[night] = count(store, night)\n    return [night]\n\n\ndef run', '    totals[night] = count(store, night)\n    return [night - 1, night]\n\n\ndef run', 'starter: the stub fails with another answer')
add(ST, 'print(f"NOT OK: night 5 counts the days 3, 4, and 5; got {got}")\n        sys.exit(1)', 'print(f"NOT OK: night 5 counts the days 3, 4, and 5; got {got}")\n        sys.exit(0)', 'starter: a failed check exits with 0')
add(ST, '    if got != [3, 4, 5]:', '    if got == [3, 4, 5]:', 'starter: the first check is turned around')
add(ST, '    if got != [1, 2]:', '    if got == [1, 2]:', 'starter: the second check is turned around')
add(ST, '    if totals.get(3) != 3 or totals.get(4) != 2:', '    if totals.get(3) == 3 and totals.get(4) == 2:', 'starter: the third check is turned around')
add(ST, '    if totals.get(1) != 2:', '    if totals.get(1) == 2:', 'starter: the fourth check is turned around')
add(ST, '        if arrived - written > BACK:\n', '        if arrived - written >= BACK:\n', 'starter: a ticket that is two days late is called missing')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
