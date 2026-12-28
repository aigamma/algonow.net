import sys, time, statistics
sys.path.insert(0, 'repo/scenarios/fill-the-context-budget-with-whole-chunks/python/src')
sys.path.insert(0, 'repo/scenarios/fill-the-context-budget-with-whole-chunks/python/tests')
from lesson_support import RUN, queries, pack_another_way, pack_skipping_another_way, left_of_another_way
from context_budget.solution import CHUNKS, INSTRUCTIONS, QUESTION, LIMIT, size, prompt_shipped, left_of, pack, build
from context_budget import practice_answer
t = time.time()
room = LIMIT - size(INSTRUCTIONS) - size(QUESTION)
assert pack(CHUNKS, room) == pack_another_way(CHUNKS, room) and practice_answer.pack(CHUNKS, room) == pack_skipping_another_way(CHUNKS, room)
qs = queries(); L = RUN["limit"]
stats = {k: 0 for k in ['q_whole', 'cut_chunk', 'ans_whole', 'both']}
rule = {'ans': 0, 'kept': [], 'unused': []}; skip = {'ans': 0, 'kept': [], 'unused': [], 'inversion': 0, 'differs': 0}; small = {'ans': 0, 'top_out': 0, 'kept': []}
bad = 0
for q in qs:
    sizes = [size(q["instructions"])] + [size(c) for c in q["chunks"]] + [size(q["question"])]
    stay = left_of(sizes, L)
    bad += stay != left_of_another_way(sizes, L)
    qw = stay[-1] == sizes[-1]; aw = stay[1 + q["answer"]] == sizes[1 + q["answer"]]
    stats['q_whole'] += qw; stats['ans_whole'] += aw; stats['both'] += qw and aw
    stats['cut_chunk'] += any(0 < s < n for s, n in zip(stay[1:-1], sizes[1:-1]))
    room = L - sizes[0] - sizes[-1]
    kept = pack(q["chunks"], room); bad += kept != pack_another_way(q["chunks"], room)
    rule['ans'] += q["chunks"][q["answer"]] in kept; rule['kept'].append(len(kept)); rule['unused'].append(room - sum(size(c) for c in kept))
    k2 = practice_answer.pack(q["chunks"], room); bad += k2 != pack_skipping_another_way(q["chunks"], room)
    skip['ans'] += q["chunks"][q["answer"]] in k2; skip['kept'].append(len(k2)); skip['unused'].append(room - sum(size(c) for c in k2)); skip['differs'] += k2 != kept
    k3 = []; left = room
    for c in sorted(q["chunks"], key=size):
        if size(c) <= left: k3.append(c); left -= size(c)
    small['ans'] += q["chunks"][q["answer"]] in k3; small['top_out'] += q["chunks"][0] not in k3; small['kept'].append(len(k3))
print('oracle disagreements', bad)
print('as shipped:', stats)
print('rule: answer chunk whole', rule['ans'], 'mean chunks', round(statistics.mean(rule['kept']), 2), 'mean room unused', round(statistics.mean(rule['unused']), 1))
print('skip: answer chunk whole', skip['ans'], 'mean chunks', round(statistics.mean(skip['kept']), 2), 'mean room unused', round(statistics.mean(skip['unused']), 1), 'differs from the rule in', skip['differs'])
print('smallest first: answer chunk', small['ans'], 'best chunk left out', small['top_out'], 'mean chunks', round(statistics.mean(small['kept']), 2))
print('seconds', round(time.time() - t, 1))
