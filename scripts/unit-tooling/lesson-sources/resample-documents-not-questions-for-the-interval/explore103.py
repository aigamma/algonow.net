import sys, random, time
sys.path.insert(0, 'repo/scenarios/resample-documents-not-questions-for-the-interval/python/src')
sys.path.insert(0, 'repo/scenarios/resample-documents-not-questions-for-the-interval/python/tests')
from lesson_support import *
from cluster_bootstrap import solution as sol, practice_answer as pa, starter
print('true accuracy', TRUE_ACCURACY)
t0 = time.time()
def study(label, documents, questions, together, count=RUN['benchmarks'], rounds=RUN['rounds']):
    bs = benchmarks(documents, questions, together, count=count)
    hold = [0, 0]; width = [0.0, 0.0]
    for number, b in enumerate(bs):
        for way, fn in enumerate((sol.by_question, sol.by_document)):
            low, high = sol.interval(fn(b, rounds, random.Random(1000 + number)))
            hold[way] += low <= TRUE_ACCURACY <= high
            width[way] += high - low
    print(label, 'benchmarks', len(bs), 'hold the true accuracy: by question', hold[0], 'by document', hold[1], 'mean width', round(width[0] / len(bs) * 100, 1), round(width[1] / len(bs) * 100, 1), 'seconds', round(time.time() - t0, 1))
study('8 docs x 5, together', 8, 5, True)
study('8 docs x 5, each on its own', 8, 5, False)
study('40 docs x 5, together', 40, 5, True)
study('4 docs x 10, together', 4, 10, True)
study('40 docs x 1', 40, 1, True)
study('20 docs x 2, together', 20, 2, True)
# oracle check
b = benchmarks()[0]
print('oracle', sol.by_question(b, 50, random.Random(3)) == by_question_another_way(b, 50, random.Random(3)), sol.by_document(b, 50, random.Random(3)) == by_document_another_way(b, 50, random.Random(3)))
# lesson documents: how often does a resample of documents miss both bad documents
scores = sol.by_document(sol.DOCUMENTS, 2000, random.Random(7))
print('lesson: resamples with a score of 0.975 or more', sum(1 for s in scores if s >= 0.975), 'of 2000; lowest', min(scores), 'highest', max(scores), 'distinct', len(set(scores)))
qs = sol.by_question(sol.DOCUMENTS, 2000, random.Random(7))
print('lesson by question: lowest', min(qs), 'highest', max(qs), 'distinct', len(set(qs)))
