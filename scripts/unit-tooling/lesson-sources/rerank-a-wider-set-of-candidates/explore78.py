import sys, time
sys.path.insert(0, 'repo/scenarios/rerank-a-wider-set-of-candidates/python/src')
sys.path.insert(0, 'repo/scenarios/rerank-a-wider-set-of-candidates/python/tests')
from lesson_support import scores, rerank_another_way, best_another_way, WIDTHS, RUN
from wide_rerank.solution import rerank, best, cheap, slow, retrieve_shipped, CHUNKS, QUERIES, KEEP
from wide_rerank import practice_answer
ids = [c for c, t in CHUNKS]
for q, a in QUERIES:
    for wide in (5, 10, 16):
        assert rerank(q, ids, wide, 5, cheap, slow) == rerank_another_way(q, ids, wide, 5, cheap, slow)
    assert retrieve_shipped(q, ids, 5) == best_another_way(q, ids, cheap, 5)
t = time.time()
answers, fast, slowS = scores()
all_ids = list(range(RUN["chunks"]))
F = lambda q, c: fast[q][c]; S = lambda q, c: slowS[q][c]
dis = 0
print('width  first stage passes on  rerank keeps  answer first  reads a query')
for wide in WIDTHS:
    passed = kept = firstp = 0
    for q, a in enumerate(answers):
        got, reads = rerank(q, all_ids, wide, KEEP, F, S)
        if q < 40 and (got, reads) != rerank_another_way(q, all_ids, wide, KEEP, F, S): dis += 1
        passed += a in best(q, all_ids, F, wide)
        kept += a in got
        firstp += got[0] == a
    print(f"{wide:<6} {passed:<22} {kept:<13} {firstp:<13} {wide}")
shipped = sum(1 for q, a in enumerate(answers) if a in best(q, all_ids, F, KEEP)); first_shipped = sum(1 for q, a in enumerate(answers) if best(q, all_ids, F, KEEP)[0] == a)
print('as shipped (fast best five):', shipped, 'answer first', first_shipped, 'oracle disagreements', dis, 'seconds', round(time.time() - t, 1))
import statistics
places = sorted(best(q, all_ids, F, 1000).index(a) + 1 for q, a in enumerate(answers))
print('place of the answer with the fast scorer: median', statistics.median(places), 'worst', places[-1], 'within 5', sum(1 for p in places if p <= 5))
