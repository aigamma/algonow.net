import sys, time
sys.path.insert(0, 'repo/scenarios/score-seen-and-unseen-test-questions-apart/python/src')
sys.path.insert(0, 'repo/scenarios/score-seen-and-unseen-test-questions-apart/python/tests')
from lesson_support import *
from seen_unseen.solution import TRAINING, TEST, key, keys_of, split, count_right, told
from seen_unseen import practice_answer as pa
t = time.time()
for q in TRAINING + [x[0] for x in TEST]:
    assert key(q) == key_another_way(q), q
assert split(TEST, TRAINING) == tuple(split_another_way(TEST, TRAINING))
print('wilson 4/7', [round(x, 3) for x in wilson(4, 7)], 'wilson 9/12', [round(x, 3) for x in wilson(9, 12)])
exact = set(TRAINING)
ex_seen = [x for x in TEST if x[0] in exact]; ex_un = [x for x in TEST if x[0] not in exact]
print('exact match:', told(ex_seen), '|', told(ex_un))
for leaked in (0.0, 0.1, 0.3, 0.5):
    tr, te, made = sets(leaked=leaked)
    kinds = {k: made.count(k) for k in ('new', 'word for word', 'other capitals', 'one word changed')}
    new = [x for x, k in zip(te, made) if k == 'new']
    copies = [x for x, k in zip(te, made) if k != 'new']
    seen, unseen = split(te, tr)
    ex = set(tr)
    ex_un = [x for x in te if x[0] not in ex]
    line = f"leaked {leaked}: {kinds} | one score {told(te)} | truly new {told(new)} | copies {told(copies)} | exact text: not seen {told(ex_un)} | key: seen {len(seen)}, not seen {told(unseen)}"
    if leaked == 0.3:
        bags = [set(key(q).split()) for q in tr]
        alike = [most_alike(x[0], bags) for x in te]
        for limit in (0.7, 0.8):
            ov_un = [x for x, a in zip(te, alike) if a < limit]
            new_flagged = sum(1 for a, k in zip(alike, made) if k == 'new' and a >= limit)
            missed = {kk: sum(1 for a, k in zip(alike, made) if k == kk and a < limit) for kk in ('word for word', 'other capitals', 'one word changed')}
            line += f" | overlap {limit}: seen {len(te) - len(ov_un)}, not seen {told(ov_un)}; new questions counted as seen {new_flagged}; copies missed {missed}"
        s2, u2 = pa.split(te[:60], tr)
        assert [x for x, a in zip(te[:60], alike[:60]) if a >= 0.7] == s2
    print(line)
print('seconds', round(time.time() - t, 1))
