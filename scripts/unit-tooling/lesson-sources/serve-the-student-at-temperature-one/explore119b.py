from world119 import *
teacher, student, held = world()
print("student", [[round(v, 3) for v in row] for row in student])
rows = []
for place, (features, gold) in enumerate(held[:400]):
    scores = [round(v, 1) + 0.0 for v in scores_of(student, features)]
    plain, soft = shares_of(scores), shares_of(scores, 4.0)
    best = plain.index(max(plain))
    rows.append((place, scores, best, gold, max(plain), max(soft)))
def edge(v):
    return abs(v * 100 - round(v * 100)) > 0.42
picked = []
want = [(0.97, 1.0), (0.93, 0.97), (0.905, 0.93), (0.80, 0.895), (0.55, 0.75), (0.40, 0.55)]
used_labels = []
for low, high in want:
    for place, scores, best, gold, plain, soft in rows:
        if low <= plain < high and not edge(plain) and not edge(soft) and place not in [p[0] for p in picked] and abs(plain - 0.9) > 0.008 and len(set(scores)) == 3:
            if used_labels.count(best) >= 2: continue
            picked.append((place, scores, best, gold, plain, soft)); used_labels.append(best); break
for p in picked: print(p[0], p[1], "label", p[2], "gold", p[3], "plain", round(p[4], 4), "soft", round(p[5], 4), [round(v, 3) for v in shares_of(p[1])], [round(v, 3) for v in shares_of(p[1], 4.0)])
