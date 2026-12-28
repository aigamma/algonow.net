"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/label-an-example-only-after-its-window-has-closed/python/src/label_window')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '    ("t3", "2026-03-06", "2026-03-28"),\n', '    ("t3", "2026-03-06", "2026-03-18"),\n', 'data: the escalation of t3 lies inside its window')
add(S, '    ("t6", "2026-03-20", None),\n', '    ("t6", "2026-03-17", None),\n', 'data: the window of t6 has closed')
add(S, '    ("t7", "2026-03-24", "2026-03-26"),\n', '    ("t7", "2026-03-24", None),\n', 'data: t7 has no escalation')
add(S, 'TODAY = "2026-03-31" ', 'TODAY = "2026-03-30" ', 'data: the snapshot is a day earlier')
add(S, 'WINDOW = 14 ', 'WINDOW = 13 ', 'data: a window of 13 days')
add(S, 'LATER = {"t6": "2026-04-01"}\n', 'LATER = {"t6": "2026-04-05"}\n', 'data: the later escalation of t6 lies outside its window')
add(S, 'MONTH_LATER = "2026-04-30"\n', 'MONTH_LATER = "2026-04-10"\n', 'data: the later day comes before the last window has closed')
DB = '    return (date.fromisoformat(second) - date.fromisoformat(first)).days\n'
add(S, DB, '    return (date.fromisoformat(first) - date.fromisoformat(second)).days\n', 'days_between: the sign is turned')
add(S, DB, '    return (date.fromisoformat(second) - date.fromisoformat(first)).days + 1\n', 'days_between: both ends are counted')
add(S, DB, '    return abs((date.fromisoformat(second) - date.fromisoformat(first)).days)\n', 'days_between: an earlier day gives a number over 0')
AS = '    if escalated is not None:\n        return 1\n    return 0\n'
add(S, AS, '    if escalated is None:\n        return 1\n    return 0\n', 'as shipped: yes and no change places')
add(S, AS, '    if escalated is not None:\n        return 0\n    return 0\n', 'as shipped: always a no')
add(S, AS, '    if escalated is not None:\n        return 1\n    return None\n', 'as shipped: no label where no escalation is on file')
G = '    if escalated is not None and days_between(opened, escalated) < 0:\n'
add(S, G, '    if escalated is not None and days_between(opened, escalated) <= 0:\n', 'label: an escalation on the day of the opening is refused')
add(S, G, '    if escalated is not None and days_between(opened, escalated) < -1000:\n', 'label: an escalation before the opening is let through')
add(S, '        raise ValueError(f"escalated on {escalated}, before it was opened on {opened}")\n', '        raise ValueError(f"escalated on {opened}, before it was opened on {escalated}")\n', 'label: the two days change places in the message')
add(S, '        raise ValueError(f"escalated on {escalated}, before it was opened on {opened}")\n', '        return 1\n', 'label: an escalation before the opening is a yes')
O = '    if days_between(opened, today) < window:\n        return None\n'
add(S, O, '    if days_between(opened, today) <= window:\n        return None\n', 'label: the ticket waits one day too long')
add(S, O, '    if days_between(opened, today) < window - 1:\n        return None\n', 'label: the label is given one day early')
add(S, O, '    if days_between(opened, today) < window and escalated is None:\n        return None\n', 'label: an early yes is taken while the window is open')
add(S, O, '    if days_between(opened, today) < window:\n        return 0\n', 'label: an open window is a no, as it was shipped')
add(S, O, '    if days_between(today, opened) < window:\n        return None\n', 'label: the days on file are counted the wrong way around')
add(S, O, '    if days_between(opened, today) < WINDOW:\n        return None\n', 'label: the window of the file, and not the one handed over')
I = '    if escalated is not None and days_between(opened, escalated) < window:\n        return 1\n    return 0\n'
add(S, I, '    if escalated is not None and days_between(opened, escalated) <= window:\n        return 1\n    return 0\n', 'label: the day after the window still counts')
add(S, I, '    if escalated is not None and days_between(opened, escalated) < window - 1:\n        return 1\n    return 0\n', 'label: the last day of the window does not count')
add(S, I, '    if escalated is not None:\n        return 1\n    return 0\n', 'label: any escalation on file is a yes, also one after the window')
add(S, I, '    if escalated is not None and days_between(opened, escalated) < window:\n        return 1\n    return None\n', 'label: a closed window without an escalation has no label')
add(S, I, '    if escalated is not None and days_between(opened, escalated) < window:\n        return 0\n    return 1\n', 'label: yes and no change places')
T = '    if answer is None:\n        return "not yet"\n    if answer == 1:\n        return "yes"\n    return "no"\n'
add(S, T, '    if not answer:\n        return "not yet"\n    if answer == 1:\n        return "yes"\n    return "no"\n', 'text_of: a no reads as not yet, since 0 counts as false')
add(S, T, '    if answer is None:\n        return "not yet"\n    if answer == 0:\n        return "yes"\n    return "no"\n', 'text_of: yes and no change places')
add(S, T, '    if answer is None:\n        return "no"\n    if answer == 1:\n        return "yes"\n    return "no"\n', 'text_of: not yet reads as no')
Y = '        if answer is None:\n            waiting += 1\n        elif answer == 1:\n            yes += 1\n        else:\n            no += 1\n'
add(S, Y, Y.replace('if answer is None:', 'if not answer:'), 'tally: a no is counted as waiting, since 0 counts as false')
add(S, Y, Y.replace('            waiting += 1\n', '            no += 1\n'), 'tally: a not yet is counted as a no')
add(S, Y, Y.replace('elif answer == 1:', 'elif answer == 0:'), 'tally: yes and no change places')
add(S, '    return yes, no, waiting\n', '    return yes, waiting, no\n', 'tally: the numbers come back in another order')
C = '        if before[name] is not None and before[name] != after[name]:\n            names.append(name)\n'
add(S, C, '        if before[name] != after[name]:\n            names.append(name)\n', 'changed: a label that is given later counts as changed')
add(S, C, '        if before[name] is not None and before[name] == after[name]:\n            names.append(name)\n', 'changed: the names whose label stayed')
add(S, C, '        if before[name] is not None and before[name] != after[name]:\n            names.insert(0, name)\n', 'changed: the names come in the order turned around')
add(S, '    for name in before:\n        if before[name] is not None', '    for name in after:\n        if before[name] is not None', 'changed: the names come in the order of the second dictionary')
add(S, '        on_file_later = LATER.get(name, escalated)\n', '        on_file_later = LATER.get(name)\n', 'demonstration: a month later the old escalations are gone')
add(S, '        shipped_later[name] = as_shipped(on_file_later)\n', '        shipped_later[name] = as_shipped(escalated)\n', 'demonstration: as shipped the later snapshot is the first one')
add(S, '        ruled_later[name] = label(opened, on_file_later, MONTH_LATER, WINDOW)\n', '        ruled_later[name] = label(opened, on_file_later, TODAY, WINDOW)\n', 'demonstration: the later labels are made on the day of the snapshot')
add(S, '        ruled[name] = label(opened, escalated, TODAY, WINDOW)\n', '        ruled[name] = label(opened, escalated, MONTH_LATER, WINDOW)\n', 'demonstration: the first labels are made a month later')
add(S, '        days = days_between(opened, TODAY)\n', '        days = days_between(opened, MONTH_LATER)\n', 'demonstration: the days on file are counted to the later day')
add(S, '{days:>4}', '{days:<4}', 'demonstration: the days stand at the left of their column')
add(S, '        if ruled[name] is None:\n            waited[name] = ruled_later[name]\n', '        if ruled[name] is not None:\n            waited[name] = ruled_later[name]\n', 'demonstration: the tickets that did not wait are counted as the ones that waited')
add(S, '    held = changed(ruled, ruled_later)\n', '    held = changed(ruled_later, ruled)\n', 'demonstration: the labels of the rule are compared the wrong way around')
add(S, '    print(f"with the rule: {yes + no} labels,', '    print(f"with the rule: {yes + no + waiting} labels,', 'demonstration: the tickets that wait are counted as labels')

A = 'practice_answer.py'
R = '    day = date.fromisoformat(opened) + timedelta(days=window)\n    return day.isoformat()\n'
add(A, R, '    day = date.fromisoformat(opened) + timedelta(days=window - 1)\n    return day.isoformat()\n', 'practice answer: the last day of the window, and not the first day after it')
add(A, R, '    day = date.fromisoformat(opened) + timedelta(days=WINDOW)\n    return day.isoformat()\n', 'practice answer: the window of the file, and not the one handed over')
add(A, R, '    day = date.fromisoformat(opened) + timedelta(days=window)\n    return day\n', 'practice answer: a date comes back, and not its text')
add(A, R, '    day = date.fromisoformat(TODAY) + timedelta(days=window)\n    return day.isoformat()\n', 'practice answer: the days are counted from the snapshot')
add(A, R, '    day = date.fromisoformat(opened) + timedelta(weeks=window)\n    return day.isoformat()\n', 'practice answer: weeks, and not days')
add(A, '        if label(opened, escalated, TODAY, WINDOW) is None:\n', '        if label(opened, escalated, TODAY, WINDOW) is not None:\n', 'practice answer: the tickets that have a label are listed')
add(A, 'it can be labeled from {ready_on(opened, WINDOW)}")', 'it can be labeled from {ready_on(TODAY, WINDOW)}")', 'practice answer: every ticket gets the day of the snapshot plus the window')
add(A, '    if days_between(opened, today) < window:\n        return None\n', '    if days_between(opened, today) < window:\n        return 0\n', 'practice answer: its copy of label gives a no to an open window')

P = 'starter.py'
add(P, '    return opened\n', '    return None\n', 'starter: as shipped nothing comes back')
add(P, '    if got != "2026-03-16":\n', '    if got != "2026-03-02":\n', 'starter: the first check accepts the day of the opening')
add(P, '    if got != "2026-04-03":\n', '    if got == "never":\n', 'starter: the check over the end of a month is switched off')
add(P, '    if got != "2028-03-05":\n', '    if got == "never":\n', 'starter: the check of the leap day is switched off')
add(P, '    if got != "2026-04-01":\n', '    if got == "never":\n', 'starter: the check with another window is switched off')
add(P, '    if days_between(opened, today) < window:\n        return None\n', '    if days_between(opened, today) <= window:\n        return None\n', 'starter: its copy of label waits a day too long')
add(P, 'TODAY = "2026-03-31" ', 'TODAY = "2026-03-25" ', 'starter: another day of the snapshot')
add(P, '    got = ready_on("2028-02-20", 14)\n', '    got = ready_on("2027-02-20", 14)\n', 'starter: the check of the leap day asks about a year without one')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
