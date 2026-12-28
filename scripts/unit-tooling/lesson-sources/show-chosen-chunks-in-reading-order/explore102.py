import sys
sys.path.insert(0, 'repo/scenarios/show-chosen-chunks-in-reading-order/python/src')
sys.path.insert(0, 'repo/scenarios/show-chosen-chunks-in-reading-order/python/tests')
from lesson_support import *
from reading_order import solution as sol, practice_answer as pa, starter
qs = questions()
print('questions', len(qs), 'chunks each', len(qs[0]), 'ties in score', sum(1 for q in qs if len({c[2] for c in q}) < len(q)))
for k in (2, 3, 4, 6, 8):
    shipped = [sol.by_score(q, k) for q in qs]
    ruled = [sol.in_reading_order(s) for s in shipped]
    wrong = sum(1 for s in shipped if out_of_order(s))
    pairs = sum(out_of_order(s) for s in shipped)
    print('k', k, 'out of order as shipped', wrong, 'pairs', pairs, 'by rule', sum(1 for r in ruled if out_of_order(r)), 'same chunks', sum(1 for s, r in zip(shipped, ruled) if sorted(s) == sorted(r)),
          'oracle', sum(1 for s, r in zip(shipped, ruled) if r == reading_order_another_way(s)), 'best chunk first by rule', sum(1 for s, r in zip(shipped, ruled) if r[0] == s[0]), 'doc of best first', sum(1 for s, r in zip(shipped, ruled) if r[0][0] == s[0][0]),
          'last step first as shipped', sum(1 for s in shipped if s[0][1] == max(c[1] for c in s if c[0] == s[0][0]) and len([c for c in s if c[0] == s[0][0]]) > 1))
k = 4
shipped = [sol.by_score(q, k) for q in qs]
ruled = [sol.in_reading_order(s) for s in shipped]
place_of_best = [r.index(s[0]) for s, r in zip(shipped, ruled)]
print('place of the best chunk by the rule', [place_of_best.count(i) for i in range(k)])
gaps = [pa.with_gaps([(c[0], c[1], c[3]) for c in r]).count(pa.GAP) for r in ruled]
print('questions with a gap', sum(1 for g in gaps if g), 'gaps in all', sum(gaps), 'starter gaps', sum(starter.with_gaps([(c[0], c[1], c[3]) for c in r]).count(starter.GAP) for r in ruled))
docs_shown = [len({c[0] for c in s}) for s in shipped]
print('documents shown', [docs_shown.count(i) for i in range(1, 5)])
# rival: the whole stretch of the best document, from its first chosen place to its last
stretch = []
for r in ruled:
    doc = r[0][0]; ps = [c[1] for c in r if c[0] == doc]
    stretch.append(max(ps) - min(ps) + 1 - len(ps))
print('filling the stretch of the first document adds chunks: total', sum(stretch), 'questions', sum(1 for s in stretch if s))
# mixed listing: how many times as shipped a chunk of another document stands between two chunks of one document
between = sum(1 for s in shipped for i in range(1, len(s) - 1) if s[i][0] != s[i-1][0] and any(c[0] == s[i-1][0] for c in s[i+1:]))
print('as shipped another document stands between chunks of one document (places)', between, 'questions', sum(1 for s in shipped if any(s[i][0] != s[i-1][0] and any(c[0] == s[i-1][0] for c in s[i+1:]) for i in range(1, len(s) - 1))))
