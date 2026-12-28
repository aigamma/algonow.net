import sys, pathlib
root = pathlib.Path('repo/scenarios/cap-retrieved-chunks-per-document/python').resolve()
sys.path.insert(0, str(root / 'src')); sys.path.insert(0, str(root / 'tests'))
from document_cap.solution import top_shipped, top_capped, answering, count
import lesson_support as L
qs = L.simulated_queries()
kinds = {}
for scored, answers, kind in qs:
    kinds[kind] = kinds.get(kind, 0) + 1
print('queries', len(qs), kinds, 'chunks per query', len(qs[0][0]))
def measure(pick, name):
    total = {'spread': [0, 0], 'one document': [0, 0]}
    long_share = 0; full = {'spread': 0, 'one document': 0}; places = 0
    for scored, answers, kind in qs:
        chosen = pick(scored)
        found = answering(chosen, answers)
        total[kind][0] += found; total[kind][1] += len(answers)
        long_share += count(chosen, 'long'); places += len(chosen)
        full[kind] += found == len(answers)
    allf = total['spread'][0] + total['one document'][0]; alln = total['spread'][1] + total['one document'][1]
    print(f"{name:<14} spread {total['spread']} whole {full['spread']} | one doc {total['one document']} whole {full['one document']} | all {allf} of {alln} | long-doc chunks {long_share} of {places}")
measure(lambda s: top_shipped(s, 5), 'shipped')
for cap in (1, 2, 3, 4):
    measure(lambda s, cap=cap: top_capped(s, 5, cap), f'cap {cap}')
