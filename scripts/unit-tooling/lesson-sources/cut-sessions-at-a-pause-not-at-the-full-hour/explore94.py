import sys, time as clock
sys.path.insert(0, 'repo/scenarios/cut-sessions-at-a-pause-not-at-the-full-hour/python/src')
sys.path.insert(0, 'repo/scenarios/cut-sessions-at-a-pause-not-at-the-full-hour/python/tests')
from lesson_support import *
from pause_sessions.solution import MESSAGES, PAUSE, gap, ordered, by_hour, by_pause, names, whole
from pause_sessions import practice_answer as pa, starter
t = clock.time()
messages = log()
together = conversations(messages)
print('messages', len(messages), 'distinct', len(set(messages)), 'users', len({m[0] for m in messages}), 'conversations', len(together), 'first', min(m[1] for m in messages), 'last', max(m[1] for m in messages))
assert by_hour(messages) == by_hour_another_way(messages)
for pause in (5, 30, 120):
    assert by_pause(messages, pause) == by_pause_another_way(messages, pause)
print('by hour', report(by_hour(messages), messages), whole(by_hour(messages), messages))
print('by day ', report(by_day(messages), messages))
for pause in (5, 10, 15, 20, 30, 45, 60, 120, 240):
    print('pause', pause, report(by_pause(messages, pause), messages))
cross = {key: conv for key, conv in together.items() if len({m[1][:10] for m in conv}) > 1}
hour_cross = {key: conv for key, conv in together.items() if len({m[1][:13] for m in conv}) > 1}
made_hour = {frozenset(s) for s in by_hour(messages)}; made_pause = {frozenset(s) for s in by_pause(messages, PAUSE)}
print('cross midnight', len(cross), 'whole by hour', sum(1 for c in cross.values() if frozenset(c) in made_hour), 'whole by pause', sum(1 for c in cross.values() if frozenset(c) in made_pause))
print('cross a full hour', len(hour_cross), 'whole by hour', sum(1 for c in hour_cross.values() if frozenset(c) in made_hour), 'whole by pause', sum(1 for c in hour_cross.values() if frozenset(c) in made_pause))
print('inside one hour', len(together) - len(hour_cross), 'whole by hour', sum(1 for k, c in together.items() if k not in hour_cross and frozenset(c) in made_hour))
with_button = log(button=True)
assert [m[:3] for m in with_button] == messages
print('button: messages with new', sum(1 for m in with_button if m[3] == 'new'), 'users who press', len({m[0] for m in with_button if m[3] == 'new'}))
print('button answer', report(pa.by_pause(with_button, PAUSE), with_button), 'shipped', report(starter.by_pause(with_button, PAUSE), with_button))
assert pa.by_pause(with_button, PAUSE) == by_pause_another_way(with_button, PAUSE, button=True)
# choose the pause on a labeled sample of 40 users
users = sorted({m[0] for m in messages})
sample = [m for m in messages if m[0] in set(users[:40])]; rest = [m for m in messages if m[0] not in set(users[:40])]
tried = (5, 10, 15, 20, 30, 45, 60, 120)
on_sample = {p: report(by_pause(sample, p), sample)['whole'] for p in tried}
on_rest = {p: report(by_pause(rest, p), rest)['whole'] for p in tried}
print('sample', len(conversations(sample)), on_sample, 'rest', len(conversations(rest)), on_rest)
import random
shuffled = list(messages); random.Random(1).shuffle(shuffled)
print('order independent', by_pause(shuffled, PAUSE) == by_pause(messages, PAUSE), by_hour(shuffled) == by_hour(messages), 'every message once', len(names(by_pause(messages, PAUSE))) == len(messages), len(names(by_hour(messages))) == len(messages))
print('seconds', round(clock.time() - t, 2))
