"""How much the earlier question should count: the weight as a dial, on the seeded conversations."""
import sys
root = 'repo/scenarios/search-a-follow-up-with-the-question-before-it/python'
sys.path.insert(0, root + '/src'); sys.path.insert(0, root + '/tests')
from follow_up.solution import words, shared, best
from lesson_support import KINDS, found_by

def weighted(w):
    def search(conversation, pages, k):
        asked = words(conversation[-1])
        before = words(" ".join(conversation[-2:-1]))
        return best([(shared(asked, on_page) + w * shared(before, on_page), name) for name, on_page in pages], k)
    return search

def decaying(w):
    def search(conversation, pages, k):
        asked, weight = [], 1
        for question in reversed(conversation):
            asked.append((words(question), weight)); weight = weight * w
        return best([(sum(weight * shared(some, on_page) for some, weight in asked), name) for name, on_page in pages], k)
    return search

for seed in (13801, 13802, 13803):
    print('seed', seed)
    for w in (0.0, 0.25, 0.5, 0.75, 0.9, 1.0):
        got = found_by(weighted(w), seed, 3, words)
        print(f'  one before at {w:4}: all {sum(v[0] for v in got.values()):4d} |', '; '.join(f'{got[kind][0]}/{got[kind][1]}' for kind in KINDS))
    for w in (0.25, 0.5, 0.75, 0.9):
        got = found_by(decaying(w), seed, 3, words)
        print(f'  all, each times {w:4}: all {sum(v[0] for v in got.values()):4d} |', '; '.join(f'{got[kind][0]}/{got[kind][1]}' for kind in KINDS))
