import sys, collections
sys.path.insert(0, 'repo/scenarios/partition-events-by-the-utc-day/python/src')
sys.path.insert(0, 'repo/scenarios/partition-events-by-the-utc-day/python/tests')
from lesson_support import month_of_events, day_by_seconds, seconds_in_2026, MONTH, OFFSETS
from utc_days.solution import EVENTS, day_shipped, moment, partition
from utc_days import practice_answer
print('lesson oracle', [(moment(s)[0].date().isoformat() if moment(s)[0] else None) == day_by_seconds(s) for i, s in EVENTS])
ev = month_of_events()
print('events', len(ev), 'with offset', sum(1 for e in ev if e[2] is not None))
days, aside = partition([(i, s) for i, s, m in ev])
print('utc days', len(days), 'first', list(days)[:2], 'last', list(days)[-2:], 'aside', dict(collections.Counter(r for i, r in aside)))
shipped = collections.Counter(day_shipped(s) for i, s, m in ev)
print('shipped files', len(shipped), 'of which not a date', sum(1 for d in shipped if not d.startswith('2026-')))
moved = collections.Counter(); total = collections.Counter(); disagree = 0
for i, s, m in ev:
    when, reason = moment(s)
    if when is None: continue
    d = when.date().isoformat()
    if d != day_by_seconds(s): disagree += 1
    total[m] += 1
    if d != day_shipped(s): moved[m] += 1
print('oracle disagreements', disagree)
print('in another day than as shipped:', sum(moved.values()), 'of', sum(total.values()), round(100 * sum(moved.values()) / sum(total.values()), 1), '%')
for minutes, written, share in OFFSETS:
    print(' ', written, total[minutes], moved[minutes], round(100 * moved[minutes] / total[minutes], 1), '% expected', round(100 * abs(minutes) / 1440, 1))
rule = {d: len(ids) for d, ids in days.items()}
diffs = sorted(((abs(shipped.get(d, 0) - rule[d]), d, shipped.get(d, 0), rule[d]) for d in rule), reverse=True)[:3]
print('largest differences in a daily count', diffs)
mid = [d for d in rule][5:25]; import statistics
print('mean absolute difference over middle days', round(statistics.mean(abs(shipped.get(d, 0) - rule[d]) for d in mid), 1), 'mean count', round(statistics.mean(rule[d] for d in mid), 1))
# order: in how many UTC days is the text order of the events not the order of time
bad_days = 0
for d, ids in days.items():
    pass
stamps = dict((i, s) for i, s, m in ev)
out_of_order = 0; pairs = 0
for d, ids in days.items():
    texts = [stamps[i] for i in ids]
    out_of_order += sum(1 for a, b in zip(texts, texts[1:]) if a > b); pairs += len(texts) - 1
print('neighbors in time whose texts are in the other order', out_of_order, 'of', pairs)
pa = practice_answer.partition_at([(i, s) for i, s, m in ev], 9)
print('practice days at +9', len(pa), sum(len(v) for v in pa.values()))
