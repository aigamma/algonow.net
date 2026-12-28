import sys, time
sys.path.insert(0, 'repo/scenarios/review-the-highest-loss-examples-first/python/src')
sys.path.insert(0, 'repo/scenarios/review-the-highest-loss-examples-first/python/tests')
from lesson_support import *
from loss_review.solution import EXAMPLES, WRONG, loss, ranked, first_in_file, highest_loss, found
assert [n for s, n in ranked(EXAMPLES)] == ranked_another_way(EXAMPLES)
t = time.time()
where, truth, labels = points()
wrong = {i + 1 for i in range(len(labels)) if labels[i] != truth[i]}
print('examples', len(labels), 'wrong', len(wrong), {c: truth.count(c) for c in CLASSES})
ex = held_out(where, labels)
agree = sum(1 for (label, p), true in zip(ex, truth) if max(p, key=p.get) == true)
print('held-out model right for the true class:', agree, 'of', len(ex))
dis = [i + 1 for i, (label, p) in enumerate(ex) if max(p, key=p.get) != label]
print('disagreements with the label:', len(dis), 'of which wrong labels', len(set(dis) & wrong))
for budget in (25, 50, 100, 150, 200):
    hl = highest_loss(ex, budget)
    print(f'budget {budget}: file order {found(first_in_file(ex, budget), wrong)}, highest loss {found(hl, wrong)}, first disagreements {found(dis[:budget], wrong)}')
# how deep to find all
order = [n for s, n in ranked(ex)]
pos = sorted(order.index(n) + 1 for n in wrong)
print('positions of wrong labels in the ranking: median', pos[len(pos)//2], 'last', pos[-1], 'in top 100:', sum(1 for p in pos if p <= 100))
# in-sample centers
ins = [(labels[i], by_centers(where[i], centers_of(where, labels))) for i in range(len(where))]
print('in-sample centers, budget 50:', found(highest_loss(ins, 50), wrong))
print('seconds', round(time.time() - t, 2))
for k, itself in ((1, True), (1, False), (7, True), (7, False), (15, False)):
    nn = by_neighbors(where, labels, k, itself)
    losses = sorted({round(loss(l, p), 6) for l, p in nn})
    print(f'k={k} itself={itself}: budget 50 finds {found(highest_loss(nn, 50), wrong)}, 100 finds {found(highest_loss(nn, 100), wrong)}; distinct losses {len(losses)}', 'seconds', round(time.time() - t, 2))
second = second_annotator(truth, 8702)
differ = [i + 1 for i in range(len(labels)) if labels[i] != second[i]]
print('second annotator: disagreements', len(differ), 'hold wrong labels', len(set(differ) & wrong), 'her own mistakes', sum(1 for a, b in zip(second, truth) if a != b))
