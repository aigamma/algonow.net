import sys, time as clock
sys.path.insert(0, 'repo/scenarios/keep-the-sample-the-others-agree-with/python/src')
sys.path.insert(0, 'repo/scenarios/keep-the-sample-the-others-agree-with/python/tests')
from lesson_support import *
from agreed_sample.solution import SAMPLES, OFF, words, overlap, agreement, first, agreed
from agreed_sample import practice_answer as pa, starter
t = clock.time()
prompts = world()
kinds = {}
for samples in prompts:
    for text, kind in samples:
        kinds[kind] = kinds.get(kind, 0) + 1
print('prompts', len(prompts), 'samples', sum(kinds.values()), kinds)
print('example', prompts[0])
for count in (3, 5):
    print(count, 'first      ', kinds_kept(prompts, first, count))
    print(count, 'agreed     ', kinds_kept(prompts, agreed, count))
    print(count, 'numbers    ', kinds_kept(prompts, pa.agreed, count))
    print(count, 'most common', kinds_kept(prompts, most_common, count), 'prompts with two equal texts', sum(1 for s in prompts if len({text for text, kind in s[:count]}) < count))
# how the three samples are composed, and what is kept
by = {}
for samples in prompts:
    comp = tuple(sorted(kind for text, kind in samples[:3]))
    texts = [text for text, kind in samples[:3]]
    row = by.setdefault(comp, {'n': 0, 'agreed_right': 0, 'numbers_right': 0})
    row['n'] += 1
    row['agreed_right'] += samples[texts.index(agreed(texts))][1] == 'right'
    row['numbers_right'] += samples[texts.index(pa.agreed(texts))][1] == 'right'
for comp in sorted(by): print(comp, by[comp])
# exactness of the choice
not_earliest = 0; not_best = 0
for samples in prompts:
    for count in (3, 5):
        texts = [text for text, kind in samples[:count]]
        places = best_places(texts)
        got = texts.index(agreed(texts))
        not_best += got not in places
        not_earliest += got != places[0]
print('not among the best', not_best, 'not the earliest of the best', not_earliest)
same = same_mistake(9502)
print('same mistake: kinds', {k: sum(1 for s in same for text, kind in s if kind == k) for k in ('right', 'slip')}, 'first', kinds_kept(same, first, 3), 'agreed', kinds_kept(same, agreed, 3), 'numbers', kinds_kept(same, pa.agreed, 3))
print('mean overlap right-right', round(sum(overlap(a[0], b[0]) for s in prompts[:2000] for a in s[:3] for b in s[:3] if a is not b and a[1] == b[1] == 'right') / max(1, sum(1 for s in prompts[:2000] for a in s[:3] for b in s[:3] if a is not b and a[1] == b[1] == 'right')), 3))
print('seconds', round(clock.time() - t, 2))
