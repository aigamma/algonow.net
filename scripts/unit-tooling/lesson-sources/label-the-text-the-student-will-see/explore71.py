import sys, collections
sys.path.insert(0, 'repo/scenarios/label-the-text-the-student-will-see/python/src')
sys.path.insert(0, 'repo/scenarios/label-the-text-the-student-will-see/python/tests')
from lesson_support import tickets, label_by_places, everything, first_words, both_ends, RUN
from seen_text.solution import TICKETS, SIGNS, LIMIT, teacher, cut, labels_shipped, labels_seen, changed
from seen_text import practice_answer
print('lesson oracle', all(teacher(t) == label_by_places(t, SIGNS, everything) and teacher(cut(t, LIMIT)) == label_by_places(t, SIGNS, first_words(LIMIT)) for i, t in TICKETS))
print('practice oracle', all(practice_answer.teacher(practice_answer.cut(t, LIMIT)) == label_by_places(t, SIGNS, both_ends(LIMIT)) for i, t in TICKETS))
import sys as _s
for where in ('story', 'anywhere'):
  ts = tickets(where=where); pairs = [(i, t) for i, t, p in ts]
  print('==', where, 'tickets', len(ts), 'with a request', sum(1 for i, t, p in ts if p is not None))
  for limit in (8, 12, 20, 32):
    c = changed(pairs, limit); pc = practice_answer.changed(pairs, limit)
    print('  limit', limit, 'start', len(c), round(100 * len(c) / len(ts), 1), '| start and end', len(pc), round(100 * len(pc) / len(ts), 1))
ts = tickets(); pairs = [(i, t) for i, t, p in ts]
print('tickets', len(ts), 'with a request', sum(1 for i, t, p in ts if p is not None), 'longer than 12 words', sum(1 for i, t, p in ts if len(t.split()) > 12))
dis = 0
for limit in (4, 8, 12, 20, 32, 40):
    c = changed(pairs, limit)
    pc = practice_answer.changed(pairs, limit)
    for i, t in pairs[:1500]:
        if teacher(cut(t, limit)) != label_by_places(t, SIGNS, first_words(limit)) or practice_answer.teacher(practice_answer.cut(t, limit)) != label_by_places(t, SIGNS, both_ends(limit)): dis += 1
    print('limit', limit, 'changed by a cut at the start', len(c), round(100 * len(c) / len(ts), 1), '% | start and end', len(pc), round(100 * len(pc) / len(ts), 1), '%')
print('oracle disagreements', dis)
whole = labels_shipped(pairs); print(dict(collections.Counter(whole.values())))
seen = labels_seen(pairs, 12); print(dict(collections.Counter(seen.values())))
