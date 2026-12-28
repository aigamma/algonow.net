import collections, sys
sys.path.insert(0, 'repo/scenarios/take-the-teacher-answer-after-the-last-marker/python/src')
sys.path.insert(0, 'repo/scenarios/take-the-teacher-answer-after-the-last-marker/python/tests')
from lesson_support import teacher_outputs, read_from_the_end, RUN, KINDS
from answer_marker.solution import LABELS, MARKER, OUTPUTS, label_shipped, read, collect, clean
from answer_marker import practice_answer
outs = teacher_outputs(LABELS)
kinds = collections.Counter(kind for t, o, kind, m in outs)
print(dict(kinds))
shipped = [label_shipped(o) for t, o, k, m in outs]
print('shipped: distinct labels', len(set(shipped)), 'known', sum(1 for s in shipped if s in LABELS), 'equal to meant', sum(1 for s, (t, o, k, m) in zip(shipped, outs) if s == m), 'known but not meant', sum(1 for s, (t, o, k, m) in zip(shipped, outs) if s in LABELS and s != m))
by_kind_right = collections.Counter(k for s, (t, o, k, m) in zip(shipped, outs) if s == m)
print('shipped right by kind', dict(by_kind_right))
kept = wrong = lost = 0; reasons = collections.Counter(); lost_kind = collections.Counter(); disagree = 0
for t, o, k, m in outs:
    label, reason = read(o, LABELS)
    if (label, reason) != read_from_the_end(o, LABELS): disagree += 1
    if label is None:
        reasons[reason] += 1
        if m is not None: lost += 1; lost_kind[k] += 1
    else:
        kept += 1
        if label != m: wrong += 1
print('rule: kept', kept, 'wrong', wrong, 'rejected', dict(reasons), 'usable outputs set aside', lost, dict(lost_kind), 'oracle disagreements', disagree)
meant = sum(1 for t, o, k, m in outs if m is not None); print('outputs with a decision', meant)
k2 = w2 = 0; r2 = collections.Counter()
for t, o, k, m in outs:
    label, reason = practice_answer.read(o, LABELS)
    if label is None: r2[reason] += 1
    else:
        k2 += 1
        if label != m: w2 += 1
print('practice: kept', k2, 'wrong', w2, 'rejected', dict(r2))
print('lesson oracle', [read(o, LABELS) == read_from_the_end(o, LABELS) for t, o in OUTPUTS].count(True))
