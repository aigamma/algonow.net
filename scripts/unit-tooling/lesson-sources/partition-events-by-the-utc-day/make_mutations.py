"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/partition-events-by-the-utc-day/python/src/utc_days')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '    return stamp[:10]\n', '    return stamp[:7]\n', 'as shipped: the month and not the day')
add(S, '    return stamp[:10]\n', '    return stamp[:11]\n', 'as shipped: one character too many')
add(S, '    return stamp[:10]\n', '    return stamp[-10:]\n', 'as shipped: the last ten characters')
MO = '''    try:
        parsed = datetime.fromisoformat(stamp)
    except ValueError:
        return None, "not a timestamp"
    if parsed.tzinfo is None:
        return None, "no offset"
    return parsed.astimezone(timezone.utc), None
'''
add(S, MO, MO.replace('    if parsed.tzinfo is None:\n        return None, "no offset"\n', ''), 'moment: a time without an offset is taken for a time on the clock of this machine')
add(S, MO, MO.replace('    if parsed.tzinfo is None:\n        return None, "no offset"\n', '    if parsed.tzinfo is None:\n        parsed = parsed.replace(tzinfo=timezone.utc)\n'), 'moment: a time without an offset is taken for UTC')
add(S, MO, MO.replace('return parsed.astimezone(timezone.utc), None', 'return parsed, None'), 'moment: the time is left on the clock of its server')
add(S, MO, MO.replace('return parsed.astimezone(timezone.utc), None', 'return parsed.replace(tzinfo=timezone.utc), None'), 'moment: the offset is thrown away and the same digits are called UTC')
add(S, MO, MO.replace('return None, "not a timestamp"', 'return None, "no offset"'), 'moment: every reason is that there is no offset')
add(S, MO, MO.replace('return None, "no offset"', 'return None, "not a timestamp"'), 'moment: every reason is that it is not a timestamp')
add(S, MO, MO.replace('    if parsed.tzinfo is None:', '    if parsed.tzinfo is not None:'), 'moment: the times with an offset are the ones set aside')
add(S, MO, MO.replace('return parsed.astimezone(timezone.utc), None', 'return parsed.astimezone(timezone.utc), "kept"'), 'moment: a moment has a reason as well')
PA = '''    found = {}
    aside = []
    for event_id, stamp in events:
        when, reason = moment(stamp)
        if when is None:
            aside.append((event_id, reason))
        else:
            found.setdefault(when.date().isoformat(), []).append((when, event_id))
    days = {}
    for day in sorted(found):
        days[day] = []
        for when, event_id in sorted(found[day]):
            days[day].append(event_id)
    return days, aside
'''
add(S, PA, PA.replace('found.setdefault(when.date().isoformat(), [])', 'found.setdefault(day_shipped(stamp), [])'), 'partition: the day is the one in the text')
add(S, PA, PA.replace('for when, event_id in sorted(found[day]):', 'for when, event_id in found[day]:'), 'partition: the events of a day stay in the order they came')
add(S, PA, PA.replace('    for day in sorted(found):\n', '    for day in found:\n'), 'partition: the days stay in the order they were first seen')
add(S, PA, PA.replace('.append((when, event_id))', '.append((event_id, when))').replace('for when, event_id in sorted(found[day]):', 'for event_id, when in sorted(found[day]):'), 'partition: the events of a day are sorted by their ids')
add(S, PA, PA.replace('aside.append((event_id, reason))', 'aside.append((reason, event_id))'), 'partition: the pairs set aside are the other way round')
add(S, PA, PA.replace('        if when is None:\n            aside.append((event_id, reason))\n        else:\n', '        if when is None:\n            aside.append((event_id, reason))\n            continue\n        if True:\n').replace('for when, event_id in sorted(found[day]):', 'for when, event_id in sorted(found[day], reverse=True):'), 'partition: the events of a day in the opposite order of time')
add(S, PA, PA.replace('found.setdefault(when.date().isoformat(), [])', 'found.setdefault(when.strftime("%Y-%m"), [])'), 'partition: one file for a month')
add(S, PA, PA.replace('            days[day].append(event_id)\n', '            days[day].append(event_id)\n        days[day] = days[day][:4]\n'), 'partition: a day holds four events at most')
add(S, '            if day != day_shipped(stamp):\n                moved += 1\n', '            if day == day_shipped(stamp):\n                moved += 1\n', 'the output counts the events that stayed in their day')
add(S, "{when.strftime('%m-%d %H:%M'):<18}", "{when.strftime('%d %H:%M'):<18}", 'the output leaves the month out of the moment')
add(S, '        shipped.setdefault(day_shipped(stamp), []).append(event_id)\n', '        shipped.setdefault(day_shipped(stamp)[:7], []).append(event_id)\n', 'the output groups what shipped by month')
add(S, '    ("e02", "2026-03-03T23:40:00-05:00"),', '    ("e02", "2026-03-03T23:40:00+05:00"),', 'one event of the input has its offset the other way')
add(S, '    ("e08", "2026-03-04T12:00:00"),  ', '    ("e08", "2026-03-04T12:00:00Z"), ', 'the event without an offset has one')

A = 'practice_answer.py'
V = '    clock = timezone(timedelta(hours=hours))\n    return when.astimezone(clock).date().isoformat()\n# --- answer ends ---'
add(A, V, V.replace('timedelta(hours=hours)', 'timedelta(hours=abs(hours))'), 'answer: the clock is always ahead')
add(A, V, V.replace('timedelta(hours=hours)', 'timedelta(hours=-hours)'), 'answer: the clock is on the other side of UTC')
add(A, V, V.replace('timedelta(hours=hours)', 'timedelta(hours=hours or 9)'), 'answer: no hours are taken for nine')
add(A, V, V.replace('timedelta(hours=hours)', 'timedelta(hours=int(hours))'), 'answer: the half hour is dropped')
add(A, V, V.replace('timedelta(hours=hours)', 'timedelta(minutes=hours)'), 'answer: the hours are taken for minutes')
add(A, V, V.replace('when.astimezone(clock).date().isoformat()', 'when.date().isoformat()'), 'answer: the clock is made and not used')
add(A, V, V.replace('when.astimezone(clock).date().isoformat()', 'when.replace(tzinfo=clock).date().isoformat()'), 'answer: the digits are kept and the clock is only renamed')
add(A, '            found.setdefault(day_at(when, hours), []).append((when, event_id))\n', '            found.setdefault(day_at(when, 0), []).append((when, event_id))\n', 'answer: partition_at does not hand the hours on')
add(A, '        for when, event_id in sorted(found[day]):\n', '        for when, event_id in found[day]:\n', 'answer: the events of a day stay in the order they came')
add(A, 'OFFICE = 9 ', 'OFFICE = 8 ', 'answer: the office is eight hours ahead')

R2 = 'starter.py'
add(R2, '    got = day_at(late, 9)\n    if got != "2026-03-04":\n', '    got = day_at(late, 9)\n    if got == "2026-03-04":\n', 'starter: the first check is turned around')
add(R2, '    if got != "2026-03-03":\n        print(f"NOT OK: 02:00', '    if got == "2026-03-03":\n        print(f"NOT OK: 02:00', 'starter: the second check is turned around')
add(R2, '    got = day_at(late, 0)\n    if got != "2026-03-03":\n', '    got = day_at(late, 0)\n    if got == "2026-03-03":\n', 'starter: the third check is turned around')
add(R2, '    if got != "2026-03-04":\n        print(f"NOT OK: 18:45', '    if got == "2026-03-04":\n        print(f"NOT OK: 18:45', 'starter: the last check is turned around')
add(R2, '    got = day_at(datetime(2026, 3, 4, 2, 0, tzinfo=timezone.utc), -5)\n', '    got = day_at(datetime(2026, 3, 3, 2, 0, tzinfo=timezone.utc), 5)\n', 'starter: the second check asks about a clock that is ahead')
add(R2, '    got = day_at(datetime(2026, 3, 3, 18, 45, tzinfo=timezone.utc), 5.5)\n', '    got = day_at(datetime(2026, 3, 3, 19, 45, tzinfo=timezone.utc), 5.5)\n', 'starter: the last check asks about a time that a whole hour settles')
add(R2, 'nine hours ahead; got {got}")\n        sys.exit(1)\n', 'nine hours ahead; got {got}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'five hours behind; got {got}")\n        sys.exit(1)\n', 'five hours behind; got {got}")\n', 'starter: the second check reports and goes on')
add(R2, 'the day is the one in UTC; got {got}")\n        sys.exit(1)\n', 'the day is the one in UTC; got {got}")\n', 'starter: the third check reports and goes on')
add(R2, 'five and a half hours ahead; got {got}")\n        sys.exit(1)\n', 'five and a half hours ahead; got {got}")\n', 'starter: the last check reports and goes on')
add(R2, '    whatever the hours are."""\n    return when.date().isoformat()\n', '    whatever the hours are."""\n    return when.isoformat()\n', 'starter: as shipped the whole moment is given back')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-utc-days.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
